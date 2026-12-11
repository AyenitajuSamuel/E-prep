import { createHmac } from 'node:crypto';
import { safeCheckoutUrl, pricedPlan } from './core.mjs';

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

async function gatewayJson(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
  const json = await response.json();
  if (!response.ok) throw new Error(`Gateway request failed (${response.status})`);
  return json;
}

function opayBase() {
  return process.env.OPAY_ENV === 'live'
    ? 'https://liveapi.opaycheckout.com'
    : 'https://testapi.opaycheckout.com';
}

export async function createGatewayCheckout(order, returnOrigin) {
  const plan = pricedPlan(order.exam_type, order.billing_period);
  if (!plan || plan.amountMinor !== order.amount_minor) throw new Error('Invalid checkout price');
  const returnUrl = `${returnOrigin}/subscription?payment_ref=${encodeURIComponent(order.reference)}`;
  let url;

  if (order.provider === 'paystack') {
    const result = await gatewayJson('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${required('PAYSTACK_SECRET_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: order.email, amount: order.amount_minor, currency: order.currency, reference: order.reference, callback_url: returnUrl }),
    });
    if (result.status !== true || result.data?.reference !== order.reference) throw new Error('Paystack checkout was not created');
    url = result.data.authorization_url;
  } else if (order.provider === 'flutterwave') {
    const result = await gatewayJson('https://api.flutterwave.com/v3/payments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${required('FLUTTERWAVE_SECRET_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tx_ref: order.reference, amount: plan.amountNaira, currency: order.currency,
        redirect_url: returnUrl,
        customer: { email: order.email },
        customizations: { title: `iWanPass ${plan.examName} ${plan.billingPeriod}` },
      }),
    });
    if (result.status !== 'success') throw new Error('Flutterwave checkout was not created');
    url = result.data?.link;
  } else if (order.provider === 'opay') {
    const result = await gatewayJson(`${opayBase()}/api/v1/international/cashier/create`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${required('OPAY_PUBLIC_KEY')}`, MerchantId: required('OPAY_MERCHANT_ID'), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        country: 'NG', reference: order.reference,
        amount: { total: order.amount_minor, currency: order.currency },
        returnUrl, cancelUrl: `${returnUrl}&cancelled=1`,
        callbackUrl: `${returnOrigin}/api/webhooks/opay`,
        displayName: 'iWanPass', customerVisitSource: 'BROWSER',
        userInfo: { userEmail: order.email, userId: order.user_id },
        product: { name: `${plan.examName} ${plan.billingPeriod}`, description: `iWanPass ${plan.examName} access, ${plan.billingPeriod}` },
      }),
    });
    if (result.code !== '00000' || result.data?.reference !== order.reference) throw new Error('OPay checkout was not created');
    url = result.data.cashierUrl;
  } else {
    throw new Error('Unsupported gateway');
  }

  const safeUrl = safeCheckoutUrl(url, order.provider);
  if (!safeUrl) throw new Error('Gateway returned an unexpected checkout URL');
  return safeUrl;
}

export async function verifyGatewayPayment(order) {
  if (order.provider === 'paystack') {
    const result = await gatewayJson(`https://api.paystack.co/transaction/verify/${encodeURIComponent(order.reference)}`, {
      headers: { Authorization: `Bearer ${required('PAYSTACK_SECRET_KEY')}` },
    });
    const data = result.data;
    return {
      status: data?.status === 'success' ? 'paid' : 'pending',
      reference: data?.reference, currency: data?.currency,
      amountMinor: Number(data?.amount), transactionId: String(data?.id ?? ''),
      email: data?.customer?.email,
    };
  }

  if (order.provider === 'flutterwave') {
    const result = await gatewayJson(`https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(order.reference)}`, {
      headers: { Authorization: `Bearer ${required('FLUTTERWAVE_SECRET_KEY')}` },
    });
    const data = result.data;
    return {
      status: data?.status === 'successful' ? 'paid' : 'pending',
      reference: data?.tx_ref, currency: data?.currency,
      amountMinor: Number.isFinite(Number(data?.amount)) ? Math.round(Number(data.amount) * 100) : NaN,
      transactionId: String(data?.id ?? ''), email: data?.customer?.email,
    };
  }

  if (order.provider === 'opay') {
    const body = JSON.stringify({ country: 'NG', reference: order.reference });
    const signature = createHmac('sha512', required('OPAY_SECRET_KEY')).update(body).digest('hex');
    const result = await gatewayJson(`${opayBase()}/api/v1/international/cashier/status`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${signature}`, MerchantId: required('OPAY_MERCHANT_ID'), 'Content-Type': 'application/json' },
      body,
    });
    if (result.code !== '00000') throw new Error('OPay status could not be checked');
    const data = result.data;
    return {
      status: data?.status === 'SUCCESS' && !data?.isVoided ? 'paid' : 'pending',
      reference: data?.reference, currency: data?.amount?.currency,
      amountMinor: Number(data?.amount?.total), transactionId: String(data?.orderNo ?? ''),
    };
  }

  throw new Error('Unsupported gateway');
}
