import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { accessFromDates, legacyStudentProAmount, paymentMatchesOrder, pricedPlan, validReference } from './core.mjs';
import { verifyGatewayPayment } from './gateways.mjs';

export function supabaseAdmin() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Server-side Supabase settings are missing');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function authenticatedUser(request) {
  const match = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') || '');
  if (!match) return null;
  const { data, error } = await supabaseAdmin().auth.getUser(match[1]);
  if (error || !data.user?.email) return null;
  return data.user;
}

export async function currentMembership(userOrId) {
  const user = typeof userOrId === 'string'
    ? (await supabaseAdmin().auth.admin.getUserById(userOrId)).data.user
    : userOrId;
  if (!user) throw new Error('User not found');
  const { data: entitlements, error } = await supabaseAdmin()
    .from('exam_entitlements').select('exam_type, expires_at').eq('user_id', user.id).gt('expires_at', new Date().toISOString());
  if (error) throw error;
  const { data: trialChoice, error: trialError } = await supabaseAdmin()
    .from('trial_choices').select('trial_eligible').eq('user_id', user.id).maybeSingle();
  if (trialError) throw trialError;
  const trialEligible = trialChoice?.trial_eligible ?? false;
  const activeExams = Object.fromEntries((entitlements || []).map((item) => [item.exam_type, item.expires_at]));
  const paidUntil = Object.values(activeExams).sort().at(-1) || null;
  const paidActive = Boolean(paidUntil);
  const trialAccess = accessFromDates(user.created_at, null, Date.now(), trialEligible);
  return {
    plan: paidActive ? 'exam-access' : trialAccess.trialActive ? 'trial' : 'expired',
    paidUntil,
    primaryExam: null,
    billingPeriod: null,
    trialEligible,
    activeExams,
    active: paidActive || trialAccess.trialActive,
    paidActive,
    trialActive: trialAccess.trialActive,
    trialEndsAt: trialAccess.trialEndsAt,
  };
}

export async function createOrder(user, provider, plan) {
  const order = {
    reference: `iwp_${randomUUID().replaceAll('-', '')}`,
    user_id: user.id,
    email: user.email,
    provider,
    plan: plan.id,
    exam_type: plan.examType,
    billing_period: plan.billingPeriod,
    amount_minor: plan.amountMinor,
    currency: plan.currency,
    status: 'pending',
  };
  const { error } = await supabaseAdmin().from('payment_orders').insert(order);
  if (error) throw error;
  return order;
}

export async function markOrderFailed(reference) {
  await supabaseAdmin().from('payment_orders').update({ status: 'failed' }).eq('reference', reference).eq('status', 'pending');
}

export async function confirmOrder(reference, userId = null, expectedProvider = null) {
  if (!validReference(reference)) return { status: 'invalid' };
  const admin = supabaseAdmin();
  const { data: order, error } = await admin.from('payment_orders').select('*').eq('reference', reference).maybeSingle();
  if (error) throw error;
  if (!order) return { status: 'invalid' };
  if (userId && order.user_id !== userId) return { status: 'forbidden' };
  if (expectedProvider && order.provider !== expectedProvider) return { status: 'invalid' };
  if (order.status === 'paid') return { status: 'paid', membership: await currentMembership(order.user_id) };
  if (order.status === 'failed') return { status: 'failed' };
  const plan = pricedPlan(order.exam_type, order.billing_period);
  const expectedAmount = order.plan === 'student-pro' ? legacyStudentProAmount(order.exam_type, order.billing_period) : plan?.amountMinor;
  if (!plan || order.amount_minor !== expectedAmount || !['student-pro', order.exam_type].includes(order.plan)) return { status: 'mismatch' };

  const payment = await verifyGatewayPayment(order);
  if (payment.status !== 'paid') return { status: 'pending' };
  if (!paymentMatchesOrder(order, payment) || !payment.transactionId) {
    console.error('Payment details did not match order', { reference });
    return { status: 'mismatch' };
  }

  const { error: activationError } = await admin.rpc('activate_exam_payment', {
    p_reference: reference,
    p_transaction_id: payment.transactionId,
    p_amount_minor: payment.amountMinor,
    p_currency: payment.currency,
  });
  if (activationError) throw activationError;
  return { status: 'paid', membership: await currentMembership(order.user_id) };
}
