import React from 'react';
import { Link } from '@tanstack/react-router';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useAuth } from '@/contexts/AuthContext';
import { authApi } from '@/services/authApi';
import { EXAMS, pricedPlan } from '@/server/payments/core.mjs';

type Provider = 'opay' | 'paystack' | 'flutterwave';
type Period = 'monthly' | 'yearly';
type Membership = {
  plan: string;
  paidUntil: string | null;
  trialEndsAt: string | null;
  paidActive: boolean;
  trialActive: boolean;
  trialEligible: boolean;
  active: boolean;
  primaryExam: string | null;
  billingPeriod: Period | null;
};

const money = (amount: number) => `₦${amount.toLocaleString('en-NG')}`;

async function paymentResponse(response: Response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Payment service is unavailable. Run the full app with npm run dev:full.');
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Payment service is unavailable.');
  return result;
}

const SubscriptionPage: React.FC = () => {
  const { user, session, loading } = useAuth();
  const [examType, setExamType] = React.useState('common-entrance');
  const [period, setPeriod] = React.useState<Period>('monthly');
  const [provider, setProvider] = React.useState<Provider>('paystack');
  const [membership, setMembership] = React.useState<Membership | null>(null);
  const [message, setMessage] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const reference = new URLSearchParams(window.location.search).get('payment_ref');
  const plan = pricedPlan(examType, period)!;
  const exam = EXAMS.find(item => item.id === examType)!;

  React.useEffect(() => {
    if (loading || !user) return;
    let active = true;
    const url = reference ? `/api/payments/status?reference=${encodeURIComponent(reference)}` : '/api/payments/status';
    fetch(url, { headers: { Authorization: `Bearer ${session?.access_token}` } })
      .then(paymentResponse)
      .then(result => {
        if (!active) return;
        if (result.membership) setMembership(result.membership);
        if (reference) setMessage(result.status === 'paid'
          ? 'Payment confirmed. Your Student Pro access is ready.'
          : result.status === 'pending'
            ? 'Your payment is still being confirmed. Check again shortly.'
            : 'Payment was not completed. You can try again.');
      })
      .catch(error => { if (active) setMessage(error.message); });
    return () => { active = false; };
  }, [loading, session?.access_token, user?.id, reference]);

  const startCheckout = async () => {
    if (!session?.access_token) {
      window.location.assign('/auth?redirect=%2Fsubscription');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, examType, billingPeriod: period }),
      });
      const result = await paymentResponse(response);
      window.location.assign(result.checkoutUrl);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not start checkout.');
      setBusy(false);
    }
  };

  return (
    <main className="ui-page study-main w-full px-4 py-8 sm:px-7 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1080px]">
        <header className="mb-8 max-w-2xl">
          <p className="mb-2 text-[14px] font-bold uppercase tracking-[.12em] text-[#2E69BF]">iWanPass plans</p>
          <h1 className="mb-3 text-[34px] font-semibold leading-tight tracking-[-.035em] text-[#172947] sm:text-[42px]">Choose how you study</h1>
          <p className="text-[16px] leading-6 text-slate-600">Start with a three-day trial or choose Student Pro for full access across our supported exams.</p>
        </header>

        {membership?.trialActive && !membership.paidActive && <p className="mb-5 rounded-xl border border-[#D9E5F2] bg-[#F4F8FD] p-4 text-[15px] text-[#405775]">Your Starter trial ends {new Date(membership.trialEndsAt!).toLocaleString('en-NG')}.</p>}
        {membership?.paidActive && <p className="mb-5 rounded-xl border border-[#D6E9DC] bg-[#F0F7F2] p-4 text-[15px] text-[#285D48]">Student Pro access is active until {new Date(membership.paidUntil!).toLocaleDateString('en-NG')}.</p>}
        {membership && !membership.active && <p className="mb-5 rounded-xl border border-[#E2EAF5] bg-[#F4F7FC] p-4 text-[15px] text-[#405775]">{membership.trialEligible ? 'Your Starter trial has ended.' : 'Your account is ready for a paid plan.'} Choose a plan to continue practising.</p>}
        {message && <p role="status" className="mb-5 rounded-xl border border-[#D9E5F2] bg-[#F4F8FD] p-4 text-[15px] text-[#405775]">{message}</p>}
        {reference && <button type="button" onClick={() => window.location.reload()} className="mb-5 text-[14px] font-semibold text-[#2E69BF] underline">Check payment again</button>}

        <div className="grid items-start gap-4 lg:grid-cols-[.9fr_1.25fr]">
          <section className="ui-panel p-5 sm:p-6">
            <p className="text-[14px] font-bold uppercase tracking-[.1em] text-[#2E69BF]">Starter access</p>
            <h2 className="mt-3 text-[24px] font-semibold text-[#172947]">Three days free</h2>
            <p className="mt-2 text-[15px] leading-6 text-slate-600">No payment details are needed. Choose one subject per exam body and practise it during your trial.</p>
            <ul className="mt-6 space-y-3 text-[15px] leading-5 text-slate-700">
              <li className="flex gap-2"><CheckCircleIcon className="shrink-0 text-[#278064]" fontSize="small" />Past question practice in your chosen subjects</li>
              <li className="flex gap-2"><CheckCircleIcon className="shrink-0 text-[#278064]" fontSize="small" />Common Entrance, Junior WAEC, WAEC, NECO, and JAMB</li>
            </ul>
            <p className="mt-5 text-[14px] leading-5 text-slate-500">Student Pro unlocks every subject, AI and PDF quizzes, and performance analytics.</p>
            <Link to={user ? '/dashboard' : '/auth?redirect=%2Fdashboard'} className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#D9E4F1] px-4 text-[15px] font-semibold text-[#172947] transition hover:bg-[#F4F7FC]">
              {membership?.trialActive ? 'Continue with Starter' : 'Create a free account'}
            </Link>
          </section>

          <section className="ui-panel p-5 sm:p-6">
            <p className="text-[14px] font-bold uppercase tracking-[.1em] text-[#2E69BF]">Student Pro</p>
            <h2 className="mt-3 text-[24px] font-semibold text-[#172947]">Study across all five exams</h2>
            <p className="mt-2 text-[15px] leading-6 text-slate-600">Choose a primary exam to set the rate. One payment unlocks every exam body and subject.</p>

            <label htmlFor="primary-exam" className="mt-6 block text-[15px] font-semibold text-[#172947]">Primary exam</label>
            <select id="primary-exam" value={examType} onChange={event => setExamType(event.target.value)} className="mt-2 w-full rounded-xl border border-[#E2EAF5] bg-white px-3 py-2.5 text-[16px] text-slate-800 outline-none focus:border-[#2E69BF] focus:ring-2 focus:ring-[#EAF2FC]">
              {EXAMS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>

            <fieldset className="mt-5">
              <legend className="text-[15px] font-semibold text-[#172947]">Billing period</legend>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {(['monthly', 'yearly'] as const).map(option => (
                  <label key={option} className={`cursor-pointer rounded-xl border p-3.5 transition ${period === option ? 'border-[#2E69BF] bg-[#EAF2FC]' : 'border-[#E2EAF5] hover:bg-[#F8FAFD]'}`}>
                    <input type="radio" name="billing-period" value={option} checked={period === option} onChange={() => setPeriod(option)} className="mr-2 accent-[#2E69BF]" />
                    <span className="font-semibold capitalize text-[#172947]">{option}</span>
                    <span className="mt-1 block text-[17px] font-bold text-[#172947]">{money(exam[option])}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-5">
              <legend className="text-[15px] font-semibold text-[#172947]">Payment method</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['opay', 'paystack', 'flutterwave'] as const).map(option => (
                  <label key={option} className={`cursor-pointer rounded-xl border px-2 py-3 text-center text-[14px] font-semibold transition ${provider === option ? 'border-[#2E69BF] bg-[#EAF2FC] text-[#172947]' : 'border-[#E2EAF5] text-slate-600 hover:bg-[#F8FAFD]'}`}>
                    <input type="radio" name="provider" checked={provider === option} onChange={() => setProvider(option)} className="sr-only" />
                    {option === 'opay' ? 'OPay' : option === 'paystack' ? 'Paystack' : 'Flutterwave'}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-5 rounded-xl bg-[#F4F7FC] p-4">
              <p className="text-[14px] text-slate-600">{exam.name} · {period === 'monthly' ? 'one month' : 'one year'}</p>
              <p className="mt-1 text-[28px] font-bold text-[#172947]">{money(plan.amountNaira)} <span className="text-[15px] font-normal text-slate-600">/{period === 'monthly' ? 'month' : 'year'}</span></p>
              {period === 'yearly' && <p className="mt-2 text-[14px] text-slate-600">Original yearly price <span className="line-through">{money(exam.originalYearly)}</span> · subsidized to <strong className="text-[#285D48]">{money(exam.yearly)}</strong></p>}
              <p className="mt-2 text-[13px] text-slate-500">Manual renewal. No automatic charges.</p>
            </div>
            <button type="button" onClick={startCheckout} disabled={busy} className="mt-5 min-h-11 w-full rounded-xl bg-[#2E69BF] px-4 text-[16px] font-bold text-white transition hover:bg-[#1E4E90] disabled:cursor-not-allowed disabled:opacity-60">
              {busy ? 'Opening checkout…' : membership?.paidActive ? `Extend access · ${money(plan.amountNaira)}` : `Subscribe · ${money(plan.amountNaira)}`}
            </button>
          </section>
        </div>
      </div>
    </main>
  );
};

export default SubscriptionPage;
