import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { fieldErrors, resetRequestSchema, signInSchema, signUpSchema } from '../authValidation';
import { safeAuthRedirect } from '../authRedirect';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import ThemeToggle from '@/components/ThemeToggle';
import { authErrorMessage } from '@/services/authMessages';

type AuthView = 'signin' | 'signup' | 'forgot' | 'check-email' | 'reset-sent';
type TextFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: 'text' | 'email' | 'password';
  autoComplete?: string;
  disabled?: boolean;
};

function TextField({ id, label, value, onChange, error, type = 'text', autoComplete, disabled }: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-base font-semibold text-slate-700">{label}</label>
      <div className="relative">
        <input
          id={id} name={id} type={isPassword && visible ? 'text' : type} value={value}
          onChange={event => onChange(event.target.value)} autoComplete={autoComplete}
          disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
      className="block w-full rounded-lg border border-[#E2EAF5] bg-white px-3 py-2.5 pr-16 text-slate-900 placeholder-slate-500 focus:border-[#2E69BF] focus:outline-none focus:ring-2 focus:ring-[#EAF2FC] disabled:opacity-60"
        />
        {isPassword && <button type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={visible} className="absolute inset-y-0 right-3 text-base font-medium text-[#172947] hover:text-[#1E4E90]">{visible ? 'Hide' : 'Show'}</button>}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-base text-red-600">{error}</p>}
    </div>
  );
}

const AuthPage: React.FC = () => {
  const [view, setView] = useState<AuthView>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [category, setCategory] = useState('');
  const [signupChoice, setSignupChoice] = useState<'trial' | 'paid'>(new URLSearchParams(window.location.search).get('redirect')?.startsWith('/subscription') ? 'paid' : 'trial');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const isRedirecting = useRef(false);
  const { signUp, signIn, sendPasswordReset, user, loading } = useAuth();

  const goToDestination = useCallback(() => {
    if (isRedirecting.current) return;
    isRedirecting.current = true;
    const requested = new URLSearchParams(window.location.search).get('redirect');
    window.location.replace(safeAuthRedirect(requested, window.location.origin));
  }, []);

  useEffect(() => {
    if (!loading && user) goToDestination();
  }, [loading, user, goToDestination]);

  const switchView = (next: AuthView) => {
    setView(next);
    setErrors({});
    setFormError('');
    setPassword('');
    setConfirmPassword('');
  };

  const updateField = (field: string, value: string, setter: (value: string) => void) => {
    setter(value);
    setErrors(previous => ({ ...previous, [field]: '' }));
    setFormError('');
  };

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) { setErrors(fieldErrors(parsed.error)); return; }
    setIsLoading(true);
    setErrors({});
    setFormError('');
    try {
      const { error } = rememberMe
        ? await signIn(parsed.data.email, parsed.data.password, true)
        : await signIn(parsed.data.email, parsed.data.password);
      if (error) setFormError(authErrorMessage(error, 'signIn'));
    } catch {
      setFormError(authErrorMessage(null, 'signIn'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = signUpSchema.safeParse({ fullName, email, password, confirmPassword, category });
    if (!parsed.success) { setErrors(fieldErrors(parsed.error)); return; }
    setIsLoading(true);
    setErrors({});
    setFormError('');
    try {
      const destination = signupChoice === 'paid' ? '/subscription' : '/dashboard';
      const { error, session } = await signUp(parsed.data.email, parsed.data.password, parsed.data.fullName, parsed.data.category, destination);
      if (error) setFormError(authErrorMessage(error, 'signUp'));
      else if (session) goToDestination();
      else {
        setPassword('');
        setConfirmPassword('');
        setView('check-email');
      }
    } catch {
      setFormError(authErrorMessage(null, 'signUp'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = resetRequestSchema.safeParse({ email });
    if (!parsed.success) { setErrors(fieldErrors(parsed.error)); return; }
    setIsLoading(true);
    setErrors({});
    setFormError('');
    try {
      const { error } = await sendPasswordReset(parsed.data.email);
      if (error) setFormError(authErrorMessage(error, 'resetPassword'));
      else setView('reset-sent');
    } catch {
      setFormError(authErrorMessage(null, 'resetPassword'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="learning-auth relative flex w-full items-center justify-center">
      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6"><ThemeToggle /></div>
      <div className="learning-auth-card relative z-10 w-full max-w-[520px] overflow-hidden rounded-2xl border bg-white">
      <Card className="w-full max-w-none space-y-6 rounded-none border-0 p-7 shadow-none sm:p-9 lg:p-12">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-[-.025em]">
            {view === 'signin' && 'Sign in'}
            {view === 'signup' && 'Create your account'}
            {view === 'forgot' && 'Reset your password'}
            {view === 'check-email' && 'Confirm your email'}
            {view === 'reset-sent' && 'Check your email'}
          </h1>
          <p className="mt-2 text-base text-slate-500">
            {view === 'signin' && 'Sign in to continue studying'}
            {view === 'signup' && 'Create your student account'}
            {view === 'forgot' && 'Reset your password'}
            {view === 'check-email' && 'One step left to finish creating your account.'}
            {view === 'reset-sent' && 'Password reset instructions'}
          </p>
        </div>

        {(view === 'signin' || view === 'signup') && <div className="mx-auto flex w-fit rounded-xl bg-[#F4F7FC] p-1" role="group" aria-label="Account access">
          <button type="button" aria-pressed={view === 'signin'} onClick={() => switchView('signin')} disabled={isLoading} className={`rounded-lg px-5 py-2 text-[15px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4E90] focus-visible:ring-offset-2 ${view === 'signin' ? 'bg-[#2E69BF] text-white shadow-sm' : 'text-[#60718B] hover:bg-white/70 hover:text-[#172947]'}`}>Sign in</button>
          <button type="button" aria-pressed={view === 'signup'} onClick={() => switchView('signup')} disabled={isLoading} className={`rounded-lg px-5 py-2 text-[15px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E4E90] focus-visible:ring-offset-2 ${view === 'signup' ? 'bg-[#2E69BF] text-white shadow-sm' : 'text-[#60718B] hover:bg-white/70 hover:text-[#172947]'}`}>Sign up</button>
        </div>}

        {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-base text-red-700">{formError}</p>}

        {view === 'signin' && <form noValidate onSubmit={handleSignIn} className="space-y-5">
          <TextField id="signin-email" label="Email" type="email" autoComplete="email" value={email} onChange={value => updateField('email', value, setEmail)} error={errors.email} disabled={isLoading} />
          <TextField id="signin-password" label="Password" type="password" autoComplete="current-password" value={password} onChange={value => updateField('password', value, setPassword)} error={errors.password} disabled={isLoading} />
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="remember-me" className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                id="remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={event => setRememberMe(event.target.checked)}
                disabled={isLoading}
                className="h-4 w-4 rounded border-slate-300 accent-[#2E69BF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E69BF] focus-visible:ring-offset-2"
              />
              Remember me
            </label>
            <button type="button" onClick={() => switchView('forgot')} className="text-base font-medium text-[#172947] hover:underline">Forgot password?</button>
          </div>
          <Button type="submit" className="learning-auth-primary w-full" isLoading={isLoading}>Sign in</Button>
        </form>}

        {view === 'signup' && <form noValidate onSubmit={handleSignUp} className="space-y-5">
          <TextField id="signup-name" label="Full name" autoComplete="name" value={fullName} onChange={value => updateField('fullName', value, setFullName)} error={errors.fullName} disabled={isLoading} />
          <TextField id="signup-email" label="Email" type="email" autoComplete="email" value={email} onChange={value => updateField('email', value, setEmail)} error={errors.email} disabled={isLoading} />
          <TextField id="signup-password" label="Password" type="password" autoComplete="new-password" value={password} onChange={value => updateField('password', value, setPassword)} error={errors.password} disabled={isLoading} />
          <p className="-mt-4 text-base text-slate-500">Use at least 8 characters.</p>
          <TextField id="signup-confirm-password" label="Confirm password" type="password" autoComplete="new-password" value={confirmPassword} onChange={value => updateField('confirmPassword', value, setConfirmPassword)} error={errors.confirmPassword} disabled={isLoading} />
          <div>
            <label htmlFor="signup-category" className="mb-1.5 block text-base font-semibold text-slate-700">Category</label>
            <select id="signup-category" name="category" value={category} onChange={event => updateField('category', event.target.value, setCategory)} disabled={isLoading} aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? 'category-error' : undefined} className="block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-slate-900 focus:border-[#2E69BF] focus:outline-none focus:ring-2 focus:ring-[#EAF2FC]">
              <option value="">Select your category</option>
              <option value="Junior_Secondary_School">Junior Secondary School</option>
              <option value="Senior_Secondary_School">Senior Secondary School</option>
              <option value="University">University</option>
            </select>
            {errors.category && <p id="category-error" role="alert" className="mt-1 text-base text-red-600">{errors.category}</p>}
          </div>
          <fieldset className="space-y-2 rounded-xl border border-[#E2EAF5] bg-[#F8FAFD] p-3 text-[14px] text-[#52627A]">
            <legend className="px-1 text-[15px] font-semibold text-[#172947]">Choose how to start</legend>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg p-2 hover:bg-white">
              <input type="radio" name="signup-choice" checked={signupChoice === 'trial'} onChange={() => setSignupChoice('trial')} disabled={isLoading} className="mt-1 accent-[#2E69BF]" />
              <span><strong className="block text-[#172947]">Start a three-day trial</strong>Try AI-generated and PDF quizzes. AI Tutor and past questions require a paid exam plan.</span>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg p-2 hover:bg-white">
              <input type="radio" name="signup-choice" checked={signupChoice === 'paid'} onChange={() => setSignupChoice('paid')} disabled={isLoading} className="mt-1 accent-[#2E69BF]" />
              <span><strong className="block text-[#172947]">Go straight to a paid plan</strong>Choose a plan after confirming your email.</span>
            </label>
          </fieldset>
          <Button type="submit" className="learning-auth-primary w-full" isLoading={isLoading}>Create account</Button>
        </form>}

        {view === 'forgot' && <form noValidate onSubmit={handleResetRequest} className="space-y-5">
          <p className="text-base text-slate-600">Enter your email and we will send you a password reset link.</p>
          <TextField id="reset-email" label="Email" type="email" autoComplete="email" value={email} onChange={value => updateField('email', value, setEmail)} error={errors.email} disabled={isLoading} />
          <Button type="submit" className="learning-auth-primary w-full" isLoading={isLoading}>Send reset link</Button>
          <button type="button" onClick={() => switchView('signin')} className="w-full text-base font-medium text-[#172947] hover:underline">Back to sign in</button>
        </form>}

        {(view === 'check-email' || view === 'reset-sent') && <div className="space-y-5 text-center text-slate-600">
          <p>{view === 'check-email' ? 'Open the confirmation link sent to' : 'If an account exists, a password reset link was sent to'} <strong className="break-all text-slate-900">{email}</strong>.</p>
          <p className="text-base">{view === 'check-email' ? 'After confirming your email, return here to sign in.' : 'Open the link to choose a new password.'} Check your spam folder if you do not see it.</p>
          <Button type="button" onClick={() => switchView('signin')} className="w-full">Back to sign in</Button>
        </div>}
      </Card>
      </div>
    </div>
  );
};

export default AuthPage;
