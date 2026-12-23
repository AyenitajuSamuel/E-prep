import {
  adminClient,
  applyVerifiedPayment,
  authenticateAppSession,
  claimPaymentAction,
  json,
  paymentAuthError,
  readBodyLimited,
} from "../_shared/billing.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = await authenticateAppSession(request);
  if (!auth.user) {
    const status = auth.failure === "session_check_unavailable" ? 503 : 401;
    return json({ error: paymentAuthError(auth.failure, "verify") }, status);
  }
  const user = auth.user;

  let reference: string;
  const rawBody = await readBodyLimited(request, 16_384);
  if (!rawBody) return json({ error: "Request is too large." }, 413);
  try { reference = String(JSON.parse(new TextDecoder().decode(rawBody)).reference ?? ""); } catch { return json({ error: "Invalid request." }, 400); }
  if (!/^iwp[-_][a-f0-9]{32}$/.test(reference)) return json({ error: "Invalid payment reference." }, 400);

  try {
    if (!await claimPaymentAction(user.id, "verify", 20, 600)) {
      return json({ error: "Too many payment verification attempts. Please wait and try again." }, 429);
    }
  } catch {
    return json({ error: "Payment verification is temporarily unavailable." }, 503);
  }

  const db = adminClient();
  const { data: payment, error: paymentError } = await db.from("payments")
    .select("reference,user_id,amount_kobo,currency,status")
    .eq("reference", reference)
    .eq("user_id", user.id)
    .maybeSingle();
  if (paymentError || !payment) return json({ error: "Payment not found." }, 404);
  if (payment.status === "paid") return json({ success: true, alreadyApplied: true });

  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secretKey) return json({ error: "We could not verify the payment right now. Please try again shortly." }, 503);
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  const result = await response.json().catch(() => null);
  const transaction = result?.data;
  if (!response.ok || !result?.status || !transaction?.status) {
    return json({ error: "Payment verification is unavailable. Check again before paying again." }, 502);
  }
  if (transaction.status !== "success") {
    return json({ success: false, status: transaction.status });
  }
  if (transaction.reference !== reference || transaction.amount !== payment.amount_kobo || transaction.currency !== payment.currency) {
    console.error("Paystack verification mismatch", reference);
    return json({ error: "Payment details did not match the expected order." }, 409);
  }

  try {
    const access = await applyVerifiedPayment(reference, String(transaction.id), transaction.paid_at ?? new Date().toISOString());
    return json({ success: true, access });
  } catch (error) {
    console.error("Could not apply verified Paystack payment", error);
    return json({ error: "Payment was verified but access could not be updated. Please contact support." }, 500);
  }
});
