import { authenticatedUser, adminClient, BillingPeriod, isBillingPeriod, json, normalizePlanType, PRICE_KOBO } from "../_shared/billing.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const user = await authenticatedUser(request);
  if (!user?.email) return json({ error: "Sign in to continue to checkout." }, 401);

  let body: { examType?: unknown; billingPeriod?: unknown };
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }

  const examType = normalizePlanType(body.examType);
  const billingPeriod = body.billingPeriod;
  if (!examType || !isBillingPeriod(billingPeriod)) {
    return json({ error: "Choose a supported plan and billing period." }, 400);
  }

  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  const appUrl = Deno.env.get("APP_URL");
  if (!secretKey || !appUrl) return json({ error: "Payment checkout is not configured yet." }, 503);

  const reference = `iwp_${crypto.randomUUID().replaceAll("-", "")}`;
  const amount = PRICE_KOBO[billingPeriod as BillingPeriod];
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
