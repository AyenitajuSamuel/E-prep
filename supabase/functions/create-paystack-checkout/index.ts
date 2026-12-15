import {
  adminClient,
  authenticateAppSession,
  claimPaymentAction,
  isBillingPeriod,
  json,
  normalizePlanType,
  paymentAuthError,
  PRICE_KOBO,
  readBodyLimited,
} from "../_shared/billing.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = await authenticateAppSession(request);
  if (!auth.user) {
    const status = auth.failure === "session_check_unavailable" ? 503 : 401;
    return json({ error: paymentAuthError(auth.failure, "checkout") }, status);
  }
  const user = auth.user;
  if (!user.email) return json({ error: "Add an email address to your account before starting checkout." }, 400);
  if (Deno.env.get("PAYMENTS_ENABLED") !== "true") {
    return json({ error: "Checkout is temporarily unavailable. Please try again later." }, 503);
  }

  let body: { examType?: unknown; billingPeriod?: unknown };
  const rawBody = await readBodyLimited(request, 16_384);
  if (!rawBody) return json({ error: "Request is too large." }, 413);
  try { body = JSON.parse(new TextDecoder().decode(rawBody)); } catch { return json({ error: "Invalid request." }, 400); }

  const examType = normalizePlanType(body.examType);
  const billingPeriod = body.billingPeriod;
  if (!examType || !isBillingPeriod(billingPeriod)) {
    return json({ error: "Choose a supported plan and billing period." }, 400);
  }

  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  const appUrl = Deno.env.get("APP_URL");
  if (!secretKey || !appUrl) return json({ error: "Checkout is temporarily unavailable. Please try again later." }, 503);

  try {
    if (!await claimPaymentAction(user.id, "checkout", 5, 600)) {
      return json({ error: "Too many checkout attempts. Please wait a few minutes and try again." }, 429);
    }
  } catch {
    return json({ error: "Checkout is temporarily unavailable. Please try again shortly." }, 503);
  }

  const reference = `iwp_${crypto.randomUUID().replaceAll("-", "")}`;
  const amount = PRICE_KOBO[examType][billingPeriod];
  const db = adminClient();
  const { error: insertError } = await db.from("payments").insert({
    user_id: user.id,
    provider: "paystack",
    reference,
    exam_type: examType,
    billing_period: billingPeriod,
    amount_kobo: amount,
    currency: "NGN",
    status: "pending",
  });
  if (insertError) return json({ error: "Could not create a payment record." }, 500);

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: user.email,
      amount,
      currency: "NGN",
      reference,
      callback_url: `${appUrl.replace(/\/$/, "")}/payment/callback`,
      metadata: { user_id: user.id, exam_type: examType, billing_period: billingPeriod },
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.status || !result?.data?.authorization_url) {
    await db.from("payments").update({ status: "failed" }).eq("reference", reference);
    console.error("Paystack checkout initialization failed", result?.message ?? response.status);
    return json({ error: "Paystack could not start checkout. Please try again." }, 502);
  }

  return json({ authorizationUrl: result.data.authorization_url, reference });
});
