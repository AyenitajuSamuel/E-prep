import React from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useAuth } from '@/contexts/AuthContext';
import {
  BillingPeriod,
  createPaystackCheckout,
  PLAN_FEATURES,
  PLAN_LABELS,
  PLAN_PRICES,
  PlanType,
  normalizePlanType,
} from '@/services/billingService';

type PaymentSearch = { plan?: string; period?: string };

const PaymentDetailsPage = () => {
  const search = useSearch({ strict: false }) as PaymentSearch;
  const plan = normalizePlanType(search.plan ?? '');
  const period: BillingPeriod = search.period === 'yearly' ? 'yearly' : 'monthly';
  const { user } = useAuth();
  const navigate = useNavigate();
  const [method, setMethod] = React.useState<'paystack' | 'opay'>('paystack');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!plan) navigate({ to: '/subscription' });
  }, [navigate, plan]);

  if (!plan) return null;
  const amount = PLAN_PRICES[period];
  const durationLabel = period === 'monthly' ? '1 month' : '1 year';
  const coveredExams = plan === 'jamb_waec'
    ? ['JAMB', 'WAEC']
    : [PLAN_LABELS[plan]];
  const includedItems = [
    ...coveredExams.map(exam => `${exam} past questions`),
    ...PLAN_FEATURES.slice(1),
  ];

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
    <main className="ui-page study-main px-4 py-10 md:px-8">
      <div className="mx-auto max-w-[720px]">
        <Link to="/subscription" className="mb-6 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-[16px] font-semibold text-[#172947] hover:bg-[#EAF2FC] hover:text-[#1E4E90]"><ArrowBackIcon sx={{ fontSize: 14 }} />Back to plans</Link>
        <header className="mb-6">
          <h1 className="text-[34px] font-semibold leading-tight tracking-[-.035em] sm:text-[40px]">Review your order</h1>
          <p className="mt-2 text-[16px] text-slate-500">Check what’s included, then choose how you’d like to pay.</p>
        </header>

        <section className="ui-panel p-5 md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2EAF5] pb-5">
            <div>
              <h2 className="text-[21px] font-semibold tracking-[-.02em]">{PLAN_LABELS[plan]}</h2>
              <p className="mt-1 text-[16px] text-slate-500">{durationLabel} of exam access</p>
            </div>
            <p className="text-[26px] font-bold">₦{amount.toLocaleString()}</p>
          </div>
          <h3 className="mt-5 text-[16px] font-semibold">What’s included</h3>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 text-[16px] text-slate-700">
            {includedItems.map(feature => <li key={feature} className="flex items-start gap-2"><CheckCircleIcon className="text-[#278064]" fontSize="small" />{feature}</li>)}
          </ul>
          <div className="mt-6 border-t border-[#E2EAF5] pt-5">
            <h3 className="text-[16px] font-semibold">Choose a payment method</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button type="button" aria-pressed={method === 'paystack'} onClick={() => { setMethod('paystack'); setError(null); }} className={`ui-choice min-h-[76px] rounded-2xl border p-4 text-left transition ${method === 'paystack' ? 'border-[#278064] bg-[#EAF2FC]' : 'border-[#E2EAF5] bg-white hover:bg-slate-50'}`}>
                <span className="block text-[16px] font-semibold">Paystack</span><span className="mt-1 block text-[16px] text-slate-500">Pay securely with Paystack.</span>
              </button>
              <button type="button" aria-pressed={method === 'opay'} onClick={() => { setMethod('opay'); setError(null); }} className={`ui-choice min-h-[76px] rounded-2xl border p-4 text-left transition ${method === 'opay' ? 'border-[#278064] bg-[#EAF2FC]' : 'border-[#E2EAF5] bg-white hover:bg-slate-50'}`}>
                <span className="block text-[16px] font-semibold">OPay <span className="ml-1 text-[16px] font-normal text-[#172947]">Coming soon</span></span><span className="mt-1 block text-[16px] text-slate-500">OPay checkout will be available soon.</span>
              </button>
            </div>
          </div>
          {error && <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-base text-amber-900">{error}</p>}
          <button type="button" onClick={continueToPayment} disabled={isLoading || method === 'opay'} className="mt-5 min-h-12 w-full rounded-xl bg-[#2E69BF] px-5 py-3 text-[16px] font-semibold text-white transition hover:bg-[#1E4E90] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7CCE8] disabled:cursor-not-allowed disabled:opacity-60">
            {isLoading ? 'Starting secure checkout…' : method === 'opay' ? 'OPay checkout coming soon' : user ? `Continue to Paystack · ₦${amount.toLocaleString()}` : 'Sign in to continue'}
          </button>
          <p className="mt-3 text-center text-[16px] text-slate-500">Access is activated after payment verification.</p>
        </section>
      </div>
    </main>
  );
};

export default PaymentDetailsPage;
