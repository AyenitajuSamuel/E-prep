import { applyVerifiedPayment, adminClient, json, readBodyLimited } from "../_shared/billing.ts";

async function hmacSha512(key: string, data: Uint8Array) {
  const cryptoKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, data));
}

function equalBytes(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function fromHex(value: string) {
  if (!/^[a-f0-9]{128}$/i.test(value)) return null;
  return new Uint8Array(value.match(/.{2}/g)!.map((byte) => parseInt(byte, 16)));
}

async function validSignature(request: Request, rawBody: Uint8Array) {
  const signingSecret = Deno.env.get("PAYSTACK_WEBHOOK_SECRET");
  const signatureHeader = request.headers.get("Paystack-Signature");
  if (signingSecret && signatureHeader) {
    const fields = Object.fromEntries(signatureHeader.split(",").map((part) => part.trim().split("=", 2)));
    const timestamp = fields.t;
    if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
    const signed = new Uint8Array([...new TextEncoder().encode(`${timestamp}.`), ...rawBody]);
    const expected = await hmacSha512(signingSecret, signed);
    const signatures = signatureHeader.split(",").map((part) => part.trim()).filter((part) => part.startsWith("v1="));
    return signatures.some((part) => {
      const provided = fromHex(part.slice(3).split(":").at(-1) ?? "");
      return provided ? equalBytes(expected, provided) : false;
    });
  }

  const legacySecret = Deno.env.get("PAYSTACK_SECRET_KEY");
  const legacySignature = request.headers.get("x-paystack-signature");
  if (!legacySecret || !legacySignature) return false;
  return equalBytes(await hmacSha512(legacySecret, rawBody), fromHex(legacySignature) ?? new Uint8Array());
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const rawBody = await readBodyLimited(request, 65_536);
  if (!rawBody) return json({ error: "Payload too large." }, 413);
  if (!await validSignature(request, rawBody)) return json({ error: "Invalid signature." }, 401);

  let event: any;
  try { event = JSON.parse(new TextDecoder().decode(rawBody)); } catch { return json({ error: "Invalid JSON." }, 400); }
  if (event?.event !== "charge.success") return json({ received: true });

  const transaction = event.data;
  if (!transaction?.reference || transaction.status !== "success") return json({ received: true });
  const db = adminClient();
  const { data: payment, error } = await db.from("payments")
    .select("reference,amount_kobo,currency,status")
    .eq("reference", transaction.reference)
    .maybeSingle();
  if (error) return json({ error: "Could not load payment." }, 500);
  if (!payment) return json({ received: true });
  if (payment.status === "paid") return json({ received: true, alreadyApplied: true });
  if (transaction.amount !== payment.amount_kobo || transaction.currency !== payment.currency) {
    console.error("Paystack webhook amount mismatch", transaction.reference);
    return json({ error: "Payment amount mismatch." }, 400);
  }

  try {
    await applyVerifiedPayment(payment.reference, String(transaction.id), transaction.paid_at ?? new Date().toISOString());
    return json({ received: true });
  } catch (error) {
    console.error("Could not apply Paystack webhook", error);
    return json({ error: "Could not apply payment." }, 500);
  }
});
