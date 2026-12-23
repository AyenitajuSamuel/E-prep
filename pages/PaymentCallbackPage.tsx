import React from 'react';
import { Link } from '@tanstack/react-router';
import { verifyPaystackPayment } from '@/services/billingService';

const PaymentCallbackPage = () => {
  const [status, setStatus] = React.useState<'checking' | 'success' | 'pending' | 'error'>('checking');
  const [message, setMessage] = React.useState('Confirming your payment with Paystack…');

  React.useEffect(() => {
    let active = true;
    const reference = new URLSearchParams(window.location.search).get('reference');
    if (!reference) {
      setStatus('error');
      setMessage('No payment reference was returned. Check your payment status from your account.');
      return;
    }

    verifyPaystackPayment(reference)
      .then(result => {
        if (!active) return;
        if (result.success) {
          setStatus('success');
          setMessage('Payment confirmed. Your exam access is ready.');
        } else if (result.status === 'pending' || result.status === 'ongoing' || result.status === 'processing') {
          setStatus('pending');
          setMessage('Paystack is still processing this payment. Your access will appear after confirmation.');
        } else {
          setStatus('error');
          setMessage(result.error ?? 'Payment was not completed. You can try again from the plans page.');
        }
      })
      .catch((error) => {
        if (!active) return;
        setStatus('error');
        setMessage(error instanceof Error ? error.message : 'We could not confirm payment. Check your access before paying again.');
      });

    return () => { active = false; };
  }, []);

  const color = status === 'success' ? 'text-emerald-700' : status === 'error' ? 'text-red-700' : 'text-[#172947]';
  return (
    <main className="ui-page study-main flex items-center justify-center px-4 py-10">
      <section className="ui-panel w-full max-w-lg p-6 text-center sm:p-8">
        <h1 className="mb-3 text-[30px] font-semibold leading-tight tracking-[-.03em]">{status === 'checking' ? 'Checking payment' : status === 'success' ? 'Payment confirmed' : status === 'pending' ? 'Payment processing' : 'Payment not confirmed'}</h1>
        <p className={`mb-7 text-[16px] leading-5 ${color}`} role="status">{message}</p>
        <div className="flex flex-col sm:flex-row justify-center gap-3">
          <Link to="/subscription" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2E69BF] px-4 py-2.5 text-[16px] font-semibold text-white hover:bg-[#1E4E90]">View exam plans</Link>
          <Link to="/dashboard" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#E2EAF5] px-4 py-2.5 text-[16px] text-[#172947] hover:bg-slate-50">Go to dashboard</Link>
        </div>
      </section>
    </main>
  );
};

export default PaymentCallbackPage;
