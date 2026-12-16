import { createHmac, timingSafeEqual } from 'node:crypto';
import { validReference } from './core.mjs';
import { json, readLimitedText, RequestBodyTooLargeError, serverError } from './http.mjs';
import { confirmOrder } from './store.mjs';

function equalHex(expected, received) {
  return typeof received === 'string'
    && /^[a-f0-9]{128}$/i.test(received)
    && timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(received, 'hex'));
}

function equalText(expected, received) {
  if (typeof received !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function validPaystackSignature(raw, headers, nowSeconds = Math.floor(Date.now() / 1000)) {
  const signed = headers.get('paystack-signature');
  if (signed) {
    const secret = process.env.PAYSTACK_WEBHOOK_SECRET;
    if (!secret) return false;
    const fields = signed.split(',').map((item) => item.trim());
    const timestamp = fields.find((item) => item.startsWith('t='))?.slice(2);
    if (!/^\d+$/.test(timestamp || '') || Math.abs(nowSeconds - Number(timestamp)) > 300) return false;
    const expected = createHmac('sha512', secret).update(`${timestamp}.`).update(raw).digest('hex');
    return fields.some((item) => item.startsWith('v1=') && equalHex(expected, item.slice(item.indexOf(':') + 1)));
  }
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) return false;
  const expected = createHmac('sha512', key).update(raw).digest('hex');
  return equalHex(expected, headers.get('x-paystack-signature'));
}

export function validFlutterwaveSignature(headers) {
  const secret = process.env.FLUTTERWAVE_WEBHOOK_HASH;
  return !!secret && equalText(secret, headers.get('verif-hash'));
}

export function validOpaySignature(body) {
  const key = process.env.OPAY_SECRET_KEY;
  const p = body?.payload;
  if (!key || body?.type !== 'transaction-status' || !p || typeof p !== 'object') return false;
  if (!validReference(p.reference) || typeof p.amount !== 'string' || typeof p.currency !== 'string'
    || typeof p.status !== 'string' || typeof p.timestamp !== 'string'
    || typeof p.transactionId !== 'string') return false;
  const canonical = `{Amount:"${p.amount}",Currency:"${p.currency}",Reference:"${p.reference}",Refunded:${p.refunded ? 't' : 'f'},Status:"${p.status}",Timestamp:"${p.timestamp}",Token:"${p.token ?? ''}",TransactionID:"${p.transactionId}"}`;
  const expected = createHmac('sha3-512', key).update(canonical).digest('hex');
  return equalHex(expected, body.sha512);
}

export async function processWebhook(provider, request) {
  try {
    const raw = await readLimitedText(request, 65_536);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ error: 'Invalid payload' }, 400); }

    const valid = provider === 'paystack' ? validPaystackSignature(raw, request.headers)
      : provider === 'flutterwave' ? validFlutterwaveSignature(request.headers)
      : validOpaySignature(body);
    if (!valid) return json({ error: 'Invalid webhook signature' }, 401);

    const reference = provider === 'paystack'
      ? (body.event === 'charge.success' ? body.data?.reference : null)
      : provider === 'flutterwave'
        ? (body.event === 'charge.completed' ? body.data?.tx_ref : null)
        : (body.payload?.status === 'SUCCESS' ? body.payload?.reference : null);
    if (!validReference(reference)) return json({ received: true });
    const result = await confirmOrder(reference, null, provider);
    if (result.status === 'mismatch') return json({ error: 'Payment did not match order' }, 409);
    return json({ received: true });
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) return json({ error: 'Payload too large' }, 413);
    return serverError(error);
  }
}
