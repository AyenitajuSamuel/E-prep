import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { authApi } from '@/services/authApi';
import { EXAMS, type BillingPeriod, type PaidExamType } from '@/services/billingService';

type AccessGrant = {
  email: string;
  fullName: string;
  examType: PaidExamType;
  billingPeriod: BillingPeriod;
  startsAt: string;
  expiresAt: string;
};

const AdminPage = () => {
  const { user, loading } = useAuth();
  const [accessStatus, setAccessStatus] = useState<'checking' | 'allowed' | 'denied' | 'error'>('checking');
  const [accessError, setAccessError] = useState('');
  const [email, setEmail] = useState('');
  const [examType, setExamType] = useState<PaidExamType>('jamb');
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [grant, setGrant] = useState<AccessGrant | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setAccessStatus('denied');
      return;
    }

    let active = true;
    setAccessStatus('checking');
    authApi<{ isAdmin: boolean }>('/api/admin/grant-access')
      .then(result => {
        if (active) setAccessStatus(result.isAdmin ? 'allowed' : 'denied');
      })
      .catch(() => {
        if (!active) return;
        setAccessError('We could not verify administrator access. Please try again later.');
        setAccessStatus('error');
      });

    return () => { active = false; };
  }, [loading, user?.id]);

  const submitGrant = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError('');
    setGrant(null);
    try {
      const result = await authApi<{ grant: AccessGrant }>('/api/admin/grant-access', {
        method: 'POST',
        body: JSON.stringify({ email, examType, billingPeriod }),
      });
      setGrant(result.grant);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not grant exam access. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || accessStatus === 'checking') {
    return <div className="ui-page grid min-h-screen place-items-center px-4 text-[15px] text-[#60718B]">Checking administrator access…</div>;
  }

  if (accessStatus === 'error') {
    return <div className="ui-page grid min-h-screen place-items-center px-4"><p className="max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-4 text-[15px] text-amber-900" role="alert">{accessError || 'Could not verify administrator access.'}</p></div>;
  }

  if (accessStatus === 'denied') {
    return <div className="ui-page grid min-h-screen place-items-center px-4"><p className="max-w-lg rounded-xl border border-[#E2EAF5] bg-white p-4 text-[15px] text-[#405775]" role="alert">This page is available to administrators only.</p></div>;
  }

  return (
    <div className="ui-page min-h-screen w-full">
      <main className="study-main min-h-screen px-4 pb-8 pt-6 sm:px-7 lg:px-8 lg:pt-8">
        <div className="mx-auto w-full max-w-[1080px]">
          <header className="mb-7">
            <h1 className="text-[32px] font-semibold leading-tight tracking-[-.03em]">Manage exam access</h1>
            <p className="mt-2 text-[16px] text-[#60718B]">Grant a learner access to a specific exam.</p>
          </header>

          <section className="ui-panel mb-5 p-5 sm:p-6" aria-labelledby="admin-grant-title">
            <header className="mb-5">
              <h2 id="admin-grant-title" className="text-[18px] font-semibold">Grant exam access</h2>
              <p className="mt-1 text-[14px] text-[#60718B]">Unlock past questions for one exam and the study tools included with an active plan. New access extends any active access for that exam.</p>
            </header>
            <form onSubmit={submitGrant} className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(180px,1fr)_minmax(150px,.8fr)_auto] md:items-end">
              <label className="block text-[14px] font-semibold text-[#344967]">
                Learner account email
                <input
                  required
                  type="email"
                  autoComplete="email"
                  maxLength={320}
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-[#D6E1EF] bg-white px-3 text-[15px] font-normal text-[#172947] outline-none transition placeholder:text-[#91A0B4] focus:border-[#2E69BF] focus:ring-2 focus:ring-[#E2EAF5]"
                />
              </label>
              <label className="block text-[14px] font-semibold text-[#344967]">
                Exam
                <select value={examType} onChange={event => setExamType(event.target.value as PaidExamType)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#D6E1EF] bg-white px-3 text-[15px] font-normal text-[#172947] outline-none focus:border-[#2E69BF] focus:ring-2 focus:ring-[#E2EAF5]">
                  {EXAMS.map(exam => <option key={exam.id} value={exam.id}>{exam.name}</option>)}
                </select>
              </label>
              <label className="block text-[14px] font-semibold text-[#344967]">
                Duration
                <select value={billingPeriod} onChange={event => setBillingPeriod(event.target.value as BillingPeriod)} className="mt-1.5 min-h-11 w-full rounded-lg border border-[#D6E1EF] bg-white px-3 text-[15px] font-normal text-[#172947] outline-none focus:border-[#2E69BF] focus:ring-2 focus:ring-[#E2EAF5]">
                  <option value="monthly">1 month</option>
                  <option value="yearly">1 year</option>
                </select>
              </label>
              <button type="submit" disabled={submitting || !email.trim()} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#2E69BF] px-5 text-[15px] font-semibold text-white transition hover:bg-[#1E4E90] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7CCE8] disabled:cursor-not-allowed disabled:opacity-55">
                {submitting ? 'Granting…' : 'Grant access'}
              </button>
            </form>
            {formError && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-[14px] text-red-700">{formError}</p>}
            {grant && <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[14px] leading-5 text-emerald-900">Access granted to <strong>{grant.fullName || grant.email}</strong> ({grant.email}) for {EXAMS.find(exam => exam.id === grant.examType)?.name ?? grant.examType}, through {new Date(grant.expiresAt).toLocaleDateString('en-NG', { dateStyle: 'long' })}.</p>}
          </section>

        </div>
      </main>
    </div>
  );
};

export default AdminPage;
