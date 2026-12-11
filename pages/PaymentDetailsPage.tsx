import React from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ExamLogo, { examOptions } from '@/components/ExamLogo';
import { useAuth } from '@/contexts/AuthContext';
import { BillingPeriod, createPaystackCheckout, EXAMS, normalizePlanType, PLAN_FEATURES, PLAN_LABELS, PlanType } from '@/services/billingService';

type PaymentSearch = { plan?: string; period?: string };
type PaymentMethod = 'paystack' | 'opay';

const money = (amount: number) => `₦${amount.toLocaleString('en-NG')}`;

const PaymentDetailsPage = () => {
  const search = useSearch({ strict: false }) as PaymentSearch;
  const plan = normalizePlanType(search.plan ?? '');
  const exam = EXAMS.find(item => item.id === plan);
  const period: BillingPeriod = search.period === 'yearly' ? 'yearly' : 'monthly';
  const { user } = useAuth();
  const navigate = useNavigate();
  const [method, setMethod] = React.useState<PaymentMethod>('paystack');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!exam) navigate({ to: '/subscription' });
  }, [navigate, exam]);

  if (!exam) return null;
  const amount = exam[period];
  const examLogo = examOptions.find(item => item.id === exam.id);

  const continueToPayment = async () => {
    if (method === 'opay') {
      setError('OPay checkout is coming soon. Please choose Paystack to complete your payment.');
      return;
    }
    if (!user) {
      window.location.assign(`/auth?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const checkout = await createPaystackCheckout(plan as PlanType, period);
      window.location.assign(checkout.authorizationUrl);
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : 'Could not start checkout. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <main className="ui-page study-main px-4 py-8 md:px-8 md:py-10">
      <div className="mx-auto max-w-[720px]">
        <Link to="/subscription" className="mb-6 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-[15px] font-semibold text-[#172947] hover:bg-[#EAF2FC] hover:text-[#1E4E90]"><ArrowBackIcon sx={{ fontSize: 16 }} />Back to exam plans</Link>
        <header className="mb-6">
          <p className="mb-2 text-[14px] font-bold uppercase tracking-[.1em] text-[#2E69BF]">Review your order</p>
          <h1 className="text-[32px] font-semibold leading-tight tracking-[-.035em] text-[#172947] sm:text-[38px]">Confirm {exam.name} access</h1>
          <p className="mt-2 text-[16px] leading-6 text-slate-600">Check the access period and choose a secure payment method.</p>
        </header>

        <section className="ui-panel p-5 md:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2EAF5] pb-5">
            <div className="flex items-center gap-3">
              {examLogo && <ExamLogo exam={examLogo} className="exam-logo--compact rounded-xl bg-[#F4F7FC]" />}
              <div>
              <h2 className="text-[21px] font-semibold tracking-[-.02em] text-[#172947]">{PLAN_LABELS[plan!]} past questions</h2>
                <p className="mt-1 text-[15px] text-slate-500">{period === 'monthly' ? 'One month' : 'One year'} of access</p>
              </div>
            </div>
            <p className="text-[26px] font-bold text-[#172947]">{money(amount)}</p>
          </div>

          <h3 className="mt-5 text-[16px] font-semibold text-[#172947]">Included with an active exam plan</h3>
          <ul className="mt-3 grid gap-2.5 text-[15px] text-slate-700 sm:grid-cols-2">
            {[`${PLAN_LABELS[plan!]} past questions`, ...PLAN_FEATURES.slice(1)].map(feature => <li key={feature} className="flex items-start gap-2"><CheckCircleIcon className="shrink-0 text-[#278064]" fontSize="small" />{feature}</li>)}
          </ul>
          <p className="mt-3 text-[14px] leading-5 text-slate-500">Past question access is specific to this exam. AI and PDF quizzes are available during your three-day trial or while any exam plan is active.</p>

          <div className="mt-6 border-t border-[#E2EAF5] pt-5">
            <h3 className="text-[16px] font-semibold text-[#172947]">Choose a payment method</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button type="button" aria-pressed={method === 'paystack'} onClick={() => { setMethod('paystack'); setError(null); }} className={`ui-choice min-h-[76px] rounded-xl border p-4 text-left transition ${method === 'paystack' ? 'border-[#2E69BF] bg-[#EAF2FC]' : 'border-[#E2EAF5] bg-white hover:bg-slate-50'}`}>
                <span className="block text-[16px] font-semibold text-[#172947]">Paystack</span><span className="mt-1 block text-[15px] text-slate-500">Pay securely with Paystack.</span>
              </button>
              <button type="button" aria-pressed={method === 'opay'} onClick={() => { setMethod('opay'); setError(null); }} className={`ui-choice min-h-[76px] rounded-xl border p-4 text-left transition ${method === 'opay' ? 'border-[#2E69BF] bg-[#EAF2FC]' : 'border-[#E2EAF5] bg-white hover:bg-slate-50'}`}>
                <span className="block text-[16px] font-semibold text-[#172947]">OPay <span className="ml-1 text-[14px] font-normal text-slate-500">Coming soon</span></span><span className="mt-1 block text-[15px] text-slate-500">OPay checkout will be available soon.</span>
              </button>
            </div>
          </div>
          {error && <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[15px] text-amber-900">{error}</p>}
          <button type="button" onClick={continueToPayment} disabled={isLoading || method === 'opay'} className="mt-5 min-h-12 w-full rounded-xl bg-[#2E69BF] px-5 py-3 text-[16px] font-semibold text-white transition hover:bg-[#1E4E90] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7CCE8] disabled:cursor-not-allowed disabled:opacity-60">
            {isLoading ? 'Starting secure checkout…' : method === 'opay' ? 'OPay checkout coming soon' : user ? `Continue to Paystack · ${money(amount)}` : `Sign in to continue · ${money(amount)}`}
          </button>
          <p className="mt-3 text-center text-[14px] text-slate-500">Manual renewal. Access starts after the payment is verified.</p>
        </section>
      </div>
    </main>
  );
};

export default PaymentDetailsPage;
