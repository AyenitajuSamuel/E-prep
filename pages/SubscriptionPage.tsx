import React from 'react';
import { Link } from '@tanstack/react-router';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ExamLogo, { examOptions } from '@/components/ExamLogo';
import { useAuth } from '@/contexts/AuthContext';
import { BillingAccess, EXAMS, getBillingAccess } from '@/services/billingService';

type Period = 'monthly' | 'yearly';
type Membership = BillingAccess;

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
  const [period, setPeriod] = React.useState<Period>('monthly');
  const [membership, setMembership] = React.useState<Membership | null>(null);
  const [message, setMessage] = React.useState('');
  const reference = new URLSearchParams(window.location.search).get('payment_ref');

  React.useEffect(() => {
    if (loading || !user) return;
    let active = true;
    if (reference && session?.access_token) {
      fetch(`/api/payments/status?reference=${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${session.access_token}` } })
        .then(paymentResponse)
        .then(result => {
          if (!active) return;
          if (result.membership) setMembership({ ...result.membership, hasPaidAccess: result.membership.paidActive });
          setMessage(result.status === 'paid'
            ? 'Payment confirmed. Your exam access is ready.'
            : result.status === 'pending'
              ? 'Your payment is still being confirmed. Check again shortly.'
              : 'Payment was not completed. You can try again.');
        })
        .catch(error => { if (active) setMessage(error.message); });
    } else {
      getBillingAccess(user.id, user.created_at)
        .then(result => { if (active) setMembership(result); })
        .catch(error => { if (active) setMessage(error.message || 'Could not load your exam access.'); });
    }
    return () => { active = false; };
  }, [loading, session?.access_token, user?.id, reference]);

  return (
    <main className="ui-page study-main w-full px-4 py-8 sm:px-7 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1080px]">
        <header className="mb-7 max-w-2xl">
          <p className="mb-2 text-[14px] font-bold uppercase tracking-[.12em] text-[#2E69BF]">Exam plans</p>
          <h1 className="mb-3 text-[34px] font-semibold leading-tight tracking-[-.035em] text-[#172947] sm:text-[42px]">Choose your exam access</h1>
          <p className="text-[16px] leading-6 text-slate-600">Each plan unlocks past questions for one exam body. Choose another exam whenever you need it.</p>
        </header>

        {membership?.trialActive && membership.trialEndsAt && <p className="mb-5 rounded-xl border border-[#D9E5F2] bg-[#F4F8FD] p-4 text-[15px] leading-6 text-[#405775]">Your three-day trial ends {new Date(membership.trialEndsAt).toLocaleString('en-NG')}. AI and PDF quizzes are available during the trial; past questions need an active plan for that exam.</p>}
        {membership?.paidActive && <section className="mb-5 rounded-xl border border-[#D6E9DC] bg-[#F0F7F2] p-4 text-[15px] text-[#285D48]">
          <h2 className="font-semibold">Your active exam access</h2>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5">
            {Object.entries(membership.activeExams || {}).map(([id, expiry]) => {
              const exam = EXAMS.find(item => item.id === id);
              return exam && expiry && <li key={id}>{exam.name} · until {new Date(expiry).toLocaleDateString('en-NG')}</li>;
            })}
          </ul>
        </section>}
        {membership && !membership.active && <p className="mb-5 rounded-xl border border-[#E2EAF5] bg-[#F4F7FC] p-4 text-[15px] text-[#405775]">{membership.trialEligible ? 'Your trial has ended.' : 'Choose an exam plan to unlock past questions.'} Select an exam below to continue.</p>}
        {message && <p role="status" className="mb-5 rounded-xl border border-[#D9E5F2] bg-[#F4F8FD] p-4 text-[15px] text-[#405775]">{message}</p>}
        {reference && <button type="button" onClick={() => window.location.reload()} className="mb-5 text-[14px] font-semibold text-[#2E69BF] underline">Check payment again</button>}

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[15px] font-semibold text-[#172947]">Select access period</p>
          <div className="inline-flex rounded-xl border border-[#E2EAF5] bg-white p-1" role="group" aria-label="Access period">
            {(['monthly', 'yearly'] as const).map(option => <button key={option} type="button" aria-pressed={period === option} onClick={() => setPeriod(option)} className={`min-h-10 rounded-lg px-4 text-[14px] font-bold transition ${period === option ? 'bg-[#2E69BF] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{option === 'monthly' ? 'Monthly' : 'Yearly'}</button>)}
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Individual exam plans">
          {EXAMS.map(exam => {
            const examLogo = examOptions.find(item => item.id === exam.id);
            const expiresAt = membership?.activeExams?.[exam.id];
            const isActive = Boolean(expiresAt && new Date(expiresAt).getTime() > Date.now());
            return <article key={exam.id} className="ui-panel flex min-h-[300px] flex-col p-5 transition duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(31,61,104,.08)] sm:p-6">
              <div className="flex items-center gap-3">
                {examLogo && <ExamLogo exam={examLogo} className="exam-logo--compact rounded-xl bg-[#F4F7FC]" />}
                <div>
                  <h2 className="text-[21px] font-semibold leading-tight text-[#172947]">{exam.name}</h2>
                  <p className="mt-1 text-[13px] font-semibold text-[#60718B]">{isActive ? `Active until ${new Date(expiresAt!).toLocaleDateString('en-NG')}` : 'Individual exam access'}</p>
                </div>
              </div>
              <p className="mt-5 text-[16px] leading-6 text-slate-600">Past questions and practice for {exam.name}.</p>
              <p className="mt-4 text-[28px] font-bold text-[#172947]">{money(exam[period])}<span className="text-[15px] font-normal text-slate-500">/{period === 'monthly' ? 'month' : 'year'}</span></p>
              {period === 'yearly' && <p className="mt-1 text-[13px] text-slate-500">Yearly access · no automatic renewal</p>}
              <ul className="my-5 flex-1 space-y-2 text-[14px] text-slate-700">
                <li className="flex gap-2"><CheckCircleIcon className="shrink-0 text-[#278064]" fontSize="small" />Exam-specific past questions</li>
                <li className="flex gap-2"><CheckCircleIcon className="shrink-0 text-[#278064]" fontSize="small" />Extend access whenever you need</li>
              </ul>
              <Link to="/payment" search={{ plan: exam.id, period }} className="mt-auto inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#2E69BF] px-4 text-[15px] font-bold text-white transition hover:bg-[#1E4E90] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7CCE8]">
                {isActive ? `Extend ${exam.name} access` : `Choose ${exam.name}`}
              </Link>
            </article>;
          })}
        </section>

        <p className="mt-5 text-[14px] leading-5 text-slate-500">A three-day Starter trial includes AI and PDF quizzes. An active plan for any exam also includes those study tools. Payments renew manually.</p>
        {!user && <p className="mt-3 text-[14px] text-slate-600"><Link to="/auth" className="font-semibold text-[#2E69BF] underline">Sign in</Link> or create an account to complete checkout.</p>}
      </div>
    </main>
  );
};

export default SubscriptionPage;
