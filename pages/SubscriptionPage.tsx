import React from 'react';
import { useNavigate } from '@tanstack/react-router';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useAuth } from '@/contexts/AuthContext';
import {
  BillingPeriod,
  EXAM_LABELS,
  getBillingAccess,
  PaidExamType,
  PLAN_FEATURES,
  PLAN_LABELS,
  PLAN_PRICES,
  PlanType,
} from '@/services/billingService';
import ExamLogo, { examOptions } from '@/components/ExamLogo';

const PLANS: PlanType[] = ['jamb', 'waec', 'jamb_waec', 'neco', 'post_utme'];

const SubscriptionPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [billingPeriod, setBillingPeriod] = React.useState<BillingPeriod>('monthly');
  const [access, setAccess] = React.useState<Awaited<ReturnType<typeof getBillingAccess>> | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const amount = PLAN_PRICES[billingPeriod];

  React.useEffect(() => {
    if (!user) return;
    getBillingAccess(user.id, user.created_at)
      .then(setAccess)
      .catch(() => setError('Could not load your current exam access.'));
  }, [user]);

  const choosePlan = (plan: PlanType) => {
    navigate({ to: '/payment', search: { plan, period: billingPeriod } });
  };

  return (
    <main className="ui-page study-main w-full px-4 py-10 md:px-8">
      <div className="mx-auto max-w-[1080px]">
        <header className="mb-8 max-w-2xl">
          <h1 className="mb-3 text-[34px] font-semibold leading-tight tracking-[-.035em] sm:text-[42px]">Choose your plan</h1>
          <p className="text-[16px] leading-5 text-slate-500">
            Pick the exam access that fits your preparation. Every plan includes AI quizzes, PDF quizzes, and study analytics.
          </p>
        </header>

        <div className="mb-7 flex flex-col items-start">
          <p className="mb-2 text-[16px] text-slate-500">Choose your access period</p>
          <div className="inline-flex rounded-2xl border border-[#E2EAF5] bg-white p-1.5 shadow-sm" role="group" aria-label="Access period">
            {(['monthly', 'yearly'] as BillingPeriod[]).map(period => (
              <button
                key={period}
                type="button"
                aria-pressed={billingPeriod === period}
                onClick={() => setBillingPeriod(period)}
                className={`min-h-10 rounded-xl px-4 text-[15px] font-bold transition ${billingPeriod === period ? 'bg-[#2E69BF] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {period === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            ))}
          </div>
        </div>

        {access?.hasPaidAccess && (
          <section className="mb-7 rounded-2xl border border-[#D8E5F5] bg-[#EAF2FC] p-4 sm:p-5">
            <h2 className="mb-3 text-[16px]">Your active exam access</h2>
            <ul className="space-y-2">
              {Object.entries(access.activeExams).map(([exam, expiry]) => (
                <li key={exam} className="flex justify-between gap-4 text-base text-slate-700">
                  <span>{EXAM_LABELS[exam as PaidExamType]}</span>
                  <span>Until {new Date(expiry!).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {error && <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-base text-red-700">{error}</p>}

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Available exam plans">
          {PLANS.map(plan => {
            const combo = plan === 'jamb_waec';
            const planExams = combo
              ? examOptions.filter(exam => exam.id === 'jamb' || exam.id === 'waec')
              : examOptions.filter(exam => exam.label.toLowerCase() === PLAN_LABELS[plan].toLowerCase());
            return (
              <article key={plan} className={`relative flex min-h-[360px] flex-col rounded-2xl border p-5 transition duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(31,61,104,.08)] sm:p-6 ${combo ? 'border-[#B7CCE8] bg-[#EAF2FC]' : 'border-[#E2EAF5] bg-white'}`}>
                {combo && <span className="absolute right-5 top-5 rounded-full bg-[#EAF2FC] px-2.5 py-1 text-[12px] font-extrabold tracking-[.08em] text-[#1E4E90]">COMBO</span>}
                <div className="flex items-center gap-2.5">
                  <span className="flex shrink-0 -space-x-2" aria-hidden="true">{planExams.map(exam => <ExamLogo key={exam.id} exam={exam} className="exam-logo--compact rounded-full bg-white ring-2 ring-white" />)}</span>
                  <h2 className="pr-14 text-[22px] font-semibold leading-tight tracking-[-.02em]">{PLAN_LABELS[plan]}</h2>
                </div>
                <p className="mt-2 text-[16px] leading-5 text-slate-500">{combo ? 'Prepare for both exams with one plan.' : `Past question access for ${PLAN_LABELS[plan]}.`}</p>
                <p className="mt-5 text-[26px] font-bold">₦{amount.toLocaleString()}<span className="text-[16px] font-normal text-slate-500">/{billingPeriod === 'monthly' ? 'month' : 'year'}</span></p>
                <ul className="my-5 flex-1 space-y-2.5 text-[16px] text-slate-700">
                  {PLAN_FEATURES.map(feature => (
                    <li key={feature} className="flex items-start gap-2"><CheckCircleIcon className="text-[#278064]" fontSize="small" />{feature}</li>
                  ))}
                </ul>
                <button type="button" onClick={() => choosePlan(plan)} className="mt-2 min-h-11 w-full rounded-xl bg-[#2E69BF] px-4 text-[16px] font-bold text-white transition hover:bg-[#1E4E90] focus:outline-none focus:ring-2 focus:ring-[#B7CCE8]">
                  View plan details
                </button>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
};

export default SubscriptionPage;
