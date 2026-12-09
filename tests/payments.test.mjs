import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { accessFromDates, EXAMS, isProvider, paymentMatchesOrder, pricedPlan, safeCheckoutUrl } from '../server/payments/core.mjs';
import { createGatewayCheckout, verifyGatewayPayment } from '../server/payments/gateways.mjs';
import { validFlutterwaveSignature, validOpaySignature, validPaystackSignature } from '../server/payments/webhooks.mjs';
import { POST as checkout } from '../api/payments/checkout.mjs';
import { GET as status } from '../api/payments/status.mjs';

const order = {
  reference: `iwp_${'a'.repeat(32)}`,
  user_id: 'user-1', email: 'student@example.com', provider: 'paystack',
  exam_type: 'waec', billing_period: 'yearly',
  amount_minor: pricedPlan('waec', 'yearly').amountMinor, currency: 'NGN',
};

test('exam prices and the three-day trial have the agreed boundaries', () => {
  assert.deepEqual(EXAMS.map(exam => [exam.name, exam.monthly, exam.yearly, exam.originalYearly]), [
    ['Common Entrance', 500, 5000, 10000], ['Junior WAEC', 500, 5000, 10000],
    ['WAEC', 600, 6200, 14400], ['NECO', 600, 6200, 14400], ['JAMB', 600, 6200, 14400],
  ]);
  assert.equal(pricedPlan('waec', 'yearly').amountMinor, 620_000);
  assert.equal(pricedPlan('junior-waec', 'monthly').amountMinor, 50_000);
  assert.equal(pricedPlan('unknown', 'monthly'), null);
  assert.equal(pricedPlan('waec', 'weekly'), null);
  const createdAt = '2026-11-20T12:00:00.000Z';
  assert.equal(accessFromDates(createdAt, null, Date.parse('2026-11-23T11:59:59.999Z')).trialActive, true);
  assert.equal(accessFromDates(createdAt, null, Date.parse('2026-11-23T12:00:00.000Z')).active, false);
  assert.equal(accessFromDates(createdAt, '2027-01-01T00:00:00.000Z', Date.parse('2026-11-23T12:00:00.000Z')).paidActive, true);
  assert.equal(accessFromDates(createdAt, null, Date.parse('2026-11-21T12:00:00.000Z'), false).active, false);
});

test('only verified matching amounts, currencies and references can activate access', () => {
  const payment = { status: 'paid', reference: order.reference, amountMinor: 620_000, currency: 'NGN', email: order.email };
  assert.equal(paymentMatchesOrder(order, payment), true);
  assert.equal(paymentMatchesOrder(order, { ...payment, amountMinor: 100 }), false);
  assert.equal(paymentMatchesOrder(order, { ...payment, currency: 'USD' }), false);
  assert.equal(paymentMatchesOrder(order, { ...payment, reference: 'other' }), false);
  assert.equal(paymentMatchesOrder(order, { ...payment, status: 'pending' }), false);
  assert.equal(paymentMatchesOrder(order, { ...payment, email: 'other@example.com' }), false);
  assert.equal(isProvider('opay'), true);
  assert.equal(isProvider('unknown'), false);
  assert.equal(safeCheckoutUrl('https://checkout.paystack.com/pay/abc', 'paystack') !== null, true);
  assert.equal(safeCheckoutUrl('https://checkout.paystack.com.evil.test/pay', 'paystack'), null);
});

test('payment endpoints require an authenticated user before reading or creating orders', async () => {
  const start = await checkout(new Request('https://app.iwanpass.com/api/payments/checkout', {
    method: 'POST', body: JSON.stringify({ provider: 'paystack' }),
  }));
  assert.equal(start.status, 401);
  const check = await status(new Request('https://app.iwanpass.com/api/payments/status'));
  assert.equal(check.status, 401);
});

test('creates checkout links for each provider with the server price', async () => {
  const previousFetch = globalThis.fetch;
  const previousEnv = { ...process.env };
  process.env.PAYSTACK_SECRET_KEY = 'test-paystack';
  process.env.FLUTTERWAVE_SECRET_KEY = 'test-flutterwave';
  process.env.OPAY_PUBLIC_KEY = 'test-opay-public';
  process.env.OPAY_MERCHANT_ID = 'test-merchant';
  process.env.OPAY_ENV = 'test';
  const calls = [];
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, body });
    if (url.includes('paystack')) return Response.json({ status: true, data: { reference: order.reference, authorization_url: 'https://checkout.paystack.com/pay/abc' } });
    if (url.includes('flutterwave')) return Response.json({ status: 'success', data: { link: 'https://checkout.flutterwave.com/pay/abc' } });
    return Response.json({ code: '00000', data: { reference: order.reference, cashierUrl: 'https://sandboxcashier.opaycheckout.com/pay/abc' } });
  };
  try {
    for (const provider of ['paystack', 'flutterwave', 'opay']) {
      const checkout = await createGatewayCheckout({ ...order, provider }, 'https://app.iwanpass.com');
      assert.ok(checkout.startsWith('https://'));
    }
    assert.equal(calls[0].body.amount, 620_000);
    assert.equal(calls[1].body.amount, 6_200);
    assert.equal(calls[2].body.amount.total, 620_000);
    assert.ok(calls.every((call) => JSON.stringify(call.body).includes(order.reference)));
  } finally {
    globalThis.fetch = previousFetch;
    process.env = previousEnv;
  }
});

test('normalizes verified provider payments and rejects altered amounts', async () => {
  const previousFetch = globalThis.fetch;
  const previousEnv = { ...process.env };
  process.env.PAYSTACK_SECRET_KEY = 'test-paystack';
  process.env.FLUTTERWAVE_SECRET_KEY = 'test-flutterwave';
  process.env.OPAY_SECRET_KEY = 'test-opay-secret';
  process.env.OPAY_MERCHANT_ID = 'test-merchant';
  globalThis.fetch = async (url) => {
    if (url.includes('paystack')) return Response.json({ data: { status: 'success', reference: order.reference, amount: 620_000, currency: 'NGN', id: 11 } });
    if (url.includes('flutterwave')) return Response.json({ data: { status: 'successful', tx_ref: order.reference, amount: 6_200, currency: 'NGN', id: 22 } });
    return Response.json({ code: '00000', data: { status: 'SUCCESS', reference: order.reference, amount: { total: 620_000, currency: 'NGN' }, orderNo: '33' } });
  };
  try {
    for (const provider of ['paystack', 'flutterwave', 'opay']) {
      const payment = await verifyGatewayPayment({ ...order, provider });
      assert.equal(paymentMatchesOrder(order, payment), true);
      assert.ok(payment.transactionId);
    }
  } finally {
    globalThis.fetch = previousFetch;
    process.env = previousEnv;
  }
});

test('webhook signatures reject tampering', () => {
  const previousEnv = { ...process.env };
  process.env.PAYSTACK_WEBHOOK_SECRET = 'whsec_test';
  process.env.FLUTTERWAVE_WEBHOOK_HASH = 'test-hash';
  process.env.OPAY_SECRET_KEY = 'test-opay-secret';
  try {
    const raw = '{"event":"charge.success"}';
    const timestamp = 1_800_000_000;
    const paystack = createHmac('sha512', process.env.PAYSTACK_WEBHOOK_SECRET).update(`${timestamp}.${raw}`).digest('hex');
    const headers = new Headers({ 'paystack-signature': `t=${timestamp},v1=whk_test:${paystack}` });
    assert.equal(validPaystackSignature(raw, headers, timestamp), true);
    assert.equal(validPaystackSignature(raw + ' ', headers, timestamp), false);
    assert.equal(validPaystackSignature(raw, headers, timestamp + 301), false);
    assert.equal(validFlutterwaveSignature(new Headers({ 'verif-hash': 'test-hash' })), true);
    assert.equal(validFlutterwaveSignature(new Headers({ 'verif-hash': 'wrong' })), false);

    const payload = { amount: '100000', currency: 'NGN', reference: order.reference, refunded: false, status: 'SUCCESS', timestamp: '2026-11-23T12:00:00Z', token: '', transactionId: '123' };
    const canonical = `{Amount:"100000",Currency:"NGN",Reference:"${order.reference}",Refunded:f,Status:"SUCCESS",Timestamp:"2026-11-23T12:00:00Z",Token:"",TransactionID:"123"}`;
    const sha512 = createHmac('sha3-512', process.env.OPAY_SECRET_KEY).update(canonical).digest('hex');
    assert.equal(validOpaySignature({ type: 'transaction-status', payload, sha512 }), true);
    assert.equal(validOpaySignature({ type: 'transaction-status', payload: { ...payload, amount: '100' }, sha512 }), false);
  } finally {
    process.env = previousEnv;
  }
});
