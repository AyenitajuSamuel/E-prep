export const EXAMS = Object.freeze([
  { id: 'common-entrance', name: 'Common Entrance', monthly: 500, yearly: 5_000, originalYearly: 10_000 },
  { id: 'junior-waec', name: 'Junior WAEC', monthly: 500, yearly: 5_000, originalYearly: 10_000 },
  { id: 'waec', name: 'WAEC', monthly: 600, yearly: 6_200, originalYearly: 14_400 },
  { id: 'neco', name: 'NECO', monthly: 600, yearly: 6_200, originalYearly: 14_400 },
  { id: 'jamb', name: 'JAMB', monthly: 600, yearly: 6_200, originalYearly: 14_400 },
]);

export const PROVIDERS = Object.freeze(['opay', 'paystack', 'flutterwave']);

export function isProvider(value) { return PROVIDERS.includes(value); }

export function pricedPlan(examType, billingPeriod) {
  const exam = EXAMS.find((item) => item.id === examType);
  if (!exam || !['monthly', 'yearly'].includes(billingPeriod)) return null;
  const amountNaira = exam[billingPeriod];
  return { id: 'student-pro', examType, examName: exam.name, billingPeriod, amountNaira, amountMinor: amountNaira * 100, currency: 'NGN' };
}

export function trialEndsAt(createdAt) {
  const started = new Date(createdAt).getTime();
  return Number.isFinite(started) ? new Date(started + 3 * 24 * 60 * 60 * 1000).toISOString() : null;
}

export function accessFromDates(createdAt, paidUntil, now = Date.now(), trialEligible = true) {
  const trialEnd = trialEligible ? trialEndsAt(createdAt) : null;
  const paidActive = !!paidUntil && new Date(paidUntil).getTime() > now;
  const trialActive = !!trialEnd && new Date(trialEnd).getTime() > now;
  return { active: paidActive || trialActive, paidActive, trialActive, trialEndsAt: trialEnd };
}

export function validReference(value) {
  return typeof value === 'string' && /^iwp_[a-f0-9]{32}$/.test(value);
}

export function paymentMatchesOrder(order, payment) {
  return payment.status === 'paid'
    && payment.reference === order.reference
    && payment.currency === order.currency
    && payment.amountMinor === order.amount_minor
    && (!payment.email || payment.email.toLowerCase() === order.email.toLowerCase());
}

export function safeCheckoutUrl(value, provider) {
  try {
    const url = new URL(value);
    const suffix = { opay: '.opaycheckout.com', paystack: '.paystack.com', flutterwave: '.flutterwave.com' }[provider];
    if (url.protocol !== 'https:' || !suffix || !url.hostname.endsWith(suffix)) return null;
    return url.toString();
  } catch { return null; }
}
