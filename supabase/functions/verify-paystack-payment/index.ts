import { applyVerifiedPayment, authenticatedUser, adminClient, json } from "../_shared/billing.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const user = await authenticatedUser(request);
  if (!user) return json({ error: "Sign in to verify this payment." }, 401);

  let reference: string;
  try { reference = String((await request.json()).reference ?? ""); } catch { return json({ error: "Invalid request." }, 400); }
  if (!/^iwp_[a-f0-9]{32}$/.test(reference)) return json({ error: "Invalid payment reference." }, 400);

  const db = adminClient();
  const { data: payment, error: paymentError } = await db.from("payments")
    .select("reference,user_id,amount_kobo,currency,status")
    .eq("reference", reference)
    .eq("user_id", user.id)
    .maybeSingle();
  if (paymentError || !payment) return json({ error: "Payment not found." }, 404);
  if (payment.status === "paid") return json({ success: true, alreadyApplied: true });

  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secretKey) return json({ error: "Payment verification is not configured." }, 503);
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  const result = await response.json().catch(() => null);
  const transaction = result?.data;
  if (!response.ok || !result?.status || transaction?.status !== "success") {
    return json({ success: false, status: transaction?.status ?? "pending" });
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
