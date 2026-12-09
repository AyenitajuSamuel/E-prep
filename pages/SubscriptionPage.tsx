import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/ui/Button';
import { EXAMS, pricedPlan } from '@/server/payments/core.mjs';

type Provider = 'opay' | 'paystack' | 'flutterwave';
type Period = 'monthly' | 'yearly';
type Membership = {
  plan: string; paidUntil: string | null; trialEndsAt: string | null;
  paidActive: boolean; trialActive: boolean; trialEligible: boolean; active: boolean;
  primaryExam: string | null; billingPeriod: Period | null;
};

const money = (amount: number) => `₦${amount.toLocaleString('en-NG')}`;

async function paymentResponse(response: Response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Payment API is unavailable. Run the full app with vercel dev.');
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
    if (loading || !session?.access_token || !user) return;
    let active = true;
    const url = reference ? `/api/payments/status?reference=${encodeURIComponent(reference)}` : '/api/payments/status';
    fetch(url, { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then(paymentResponse)
      .then(result => {
        if (!active) return;
        if (result.membership) setMembership(result.membership);
        if (reference) setMessage(result.status === 'paid'
          ? 'Payment confirmed. All five exams are now unlocked.'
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
    <main className="min-h-screen bg-[#02000D] px-4 py-16 text-white md:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 text-center">
          <span className="rounded-full border border-[#0055FF] bg-[#0055FF]/15 px-5 py-2 text-sm font-semibold text-[#8bb3ff]">iWanPass plans</span>
          <h1 className="mt-7 text-4xl font-bold md:text-5xl">Choose how you study</h1>
          <p className="mx-auto mt-4 max-w-2xl text-gray-300">Start with a three-day trial, or subscribe now. Pick your primary exam to set your price. A paid plan unlocks all five exams.</p>
          {membership?.trialActive && !membership.paidActive && <p className="mt-4 text-blue-200">Your trial ends {new Date(membership.trialEndsAt!).toLocaleString()}.</p>}
          {membership?.paidActive && <p className="mt-4 text-green-300">Paid access active until {new Date(membership.paidUntil!).toLocaleDateString()}.</p>}
          {membership && !membership.active && <p className="mt-4 text-amber-200">{membership.trialEligible ? 'Your trial has ended.' : 'You chose direct paid signup.'} Choose a paid plan to start practicing.</p>}
          {message && <p role="status" className="mt-4 rounded-lg border border-[#0055FF]/50 bg-[#0055FF]/10 p-3 text-blue-100">{message}</p>}
          {reference && <button type="button" onClick={() => window.location.reload()} className="mt-3 text-sm text-blue-300 underline">Check payment again</button>}
        </header>

        <div className="grid gap-6 md:grid-cols-[1fr_1.35fr]">
          <section className="rounded-2xl border border-gray-700 bg-[#11131e] p-7">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-300">Free trial</p>
            <h2 className="mt-3 text-2xl font-bold">Three days free</h2>
            <p className="mt-2 text-gray-300">Starts on the day you create your account. No payment details needed.</p>
            <ul className="mt-6 space-y-3 text-sm text-gray-200">
              <li>✓ One chosen subject per exam body</li>
              <li>✓ Unlimited past question practice in those subjects</li>
              <li>✓ Study recommendations</li>
              <li>✓ Common Entrance, Junior WAEC, WAEC, NECO and JAMB</li>
            </ul>
            <p className="mt-6 text-xs text-gray-400">Access ends three days after signup. AI and PDF quizzes and performance analytics are included in paid access.</p>
            <Button type="button" variant="secondary" className="mt-7 w-full" onClick={() => window.location.assign(user ? '/dashboard' : '/auth?redirect=%2Fdashboard')} disabled={Boolean(user && (!membership || !membership.active))}>
              {user ? !membership ? 'Checking access…' : membership.paidActive ? 'Go to dashboard' : membership.trialActive ? 'Continue trial' : membership.trialEligible ? 'Trial ended' : 'Paid signup selected' : 'Start free trial'}
            </Button>
          </section>

          <section className="rounded-2xl border border-[#0055FF] bg-gradient-to-b from-[#0b1c46] to-[#10121d] p-7 shadow-[0_0_35px_rgba(0,85,255,0.15)]">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-200">Paid access</p>
            <h2 className="mt-3 text-2xl font-bold">Study across all five exams</h2>
            <p className="mt-2 text-gray-300">Your primary exam sets the rate. One payment opens every exam body, all subjects, AI and PDF quizzes, and performance analytics.</p>

            <label htmlFor="primary-exam" className="mt-7 block text-sm font-semibold">Choose your primary exam</label>
            <select id="primary-exam" value={examType} onChange={event => setExamType(event.target.value)} className="mt-2 w-full rounded-lg border border-blue-400 bg-[#10182b] p-3 text-white focus:outline-none focus:ring-2 focus:ring-[#0055FF]">
              {EXAMS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>

            <fieldset className="mt-6">
              <legend className="text-sm font-semibold">Billing period</legend>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {(['monthly', 'yearly'] as const).map(option => (
                  <label key={option} className={`cursor-pointer rounded-lg border p-4 ${period === option ? 'border-[#5B91FF] bg-[#0055FF]/25' : 'border-gray-600'}`}>
                    <input type="radio" name="billing-period" value={option} checked={period === option} onChange={() => setPeriod(option)} className="mr-2" />
                    <span className="font-semibold capitalize">{option}</span>
                    <span className="mt-1 block text-lg font-bold">{money(exam[option])}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-6 rounded-lg border border-[#0055FF]/50 bg-[#02000D]/60 p-4">
              <p className="text-sm text-blue-200">{exam.name} · {period === 'monthly' ? 'one month' : 'one year'}</p>
              <p className="mt-1 text-3xl font-bold">{money(plan.amountNaira)} <span className="text-sm font-normal text-gray-300">/{period === 'monthly' ? 'month' : 'year'}</span></p>
              {period === 'yearly' && <p className="mt-2 text-sm text-gray-300">Original yearly price <span className="line-through">{money(exam.originalYearly)}</span> · Subsidized to <strong className="text-green-300">{money(exam.yearly)}</strong></p>}
              <p className="mt-2 text-xs text-gray-400">Pay manually when you want to renew. There is no automatic charge.</p>
            </div>

            <fieldset className="mt-6">
              <legend className="text-sm font-semibold">Payment gateway</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['opay', 'paystack', 'flutterwave'] as const).map(option => (
                  <label key={option} className={`cursor-pointer rounded-lg border px-2 py-3 text-center text-sm ${provider === option ? 'border-[#5B91FF] bg-[#0055FF]/25' : 'border-gray-600'}`}>
                    <input type="radio" name="provider" checked={provider === option} onChange={() => setProvider(option)} className="sr-only" />
                    {option === 'opay' ? 'OPay' : option === 'paystack' ? 'Paystack' : 'Flutterwave'}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="button" className="mt-7 w-full" disabled={busy} onClick={startCheckout}>
              {busy ? 'Opening checkout…' : membership?.paidActive ? `Extend access · ${money(plan.amountNaira)}` : `Subscribe · ${money(plan.amountNaira)}`}
            </Button>
          </section>
        </div>
      </div>
    </main>
  );
};

export default SubscriptionPage;
