import { isProvider, pricedPlan } from '../../server/payments/core.mjs';
import { createGatewayCheckout } from '../../server/payments/gateways.mjs';
import { json, readJson, returnOrigin, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser, claimPaymentAction, createOrder, markOrderFailed } from '../../server/payments/store.mjs';

export async function POST(request) {
  try {
    const user = await authenticatedUser(request);
    if (!user) return json({ error: 'Sign in before choosing a payment method.' }, 401);
    if (process.env.PAYMENTS_ENABLED !== 'true') return json({ error: 'Checkout is temporarily unavailable. Please try again later.' }, 503);
    let body;
    try { body = await readJson(request); }
    catch { return json({ error: 'Invalid checkout request.' }, 400); }
    if (!isProvider(body?.provider)) return json({ error: 'Choose OPay, Paystack, or Flutterwave.' }, 400);
    const plan = pricedPlan(body?.examType, body?.billingPeriod);
    if (!plan) return json({ error: 'Choose an exam and monthly or yearly billing.' }, 400);

    try {
      if (!await claimPaymentAction(user.id, 'checkout', 5, 600)) {
        return json({ error: 'Too many checkout attempts. Please wait a few minutes and try again.' }, 429);
      }
    } catch {
      return json({ error: 'Checkout is temporarily unavailable. Please try again shortly.' }, 503);
    }

    const origin = returnOrigin();
    const order = await createOrder(user, body.provider, plan);
    try {
      const checkoutUrl = await createGatewayCheckout(order, origin);
      return json({ reference: order.reference, checkoutUrl });
    } catch (error) {
      await markOrderFailed(order.reference);
      throw error;
    }
  } catch (error) {
    return serverError(error);
  }
}
