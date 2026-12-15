import React, { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { fieldErrors, newPasswordSchema } from '../authValidation';
import { useAuth } from '../contexts/AuthContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { authErrorMessage } from '@/services/authMessages';

const ResetPasswordPage: React.FC = () => {
  const { user, loading, updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = newPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) { setErrors(fieldErrors(parsed.error)); return; }
    setErrors({});
    setFormError('');
    setIsSubmitting(true);
    try {
      const { error } = await updatePassword(parsed.data.password);
      if (error) setFormError(authErrorMessage(error, 'updatePassword'));
      else {
        toast.success('Your password has been updated.');
        navigate({ to: '/dashboard', replace: true });
      }
    } catch {
      setFormError(authErrorMessage(null, 'updatePassword'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ui-page study-main flex items-center justify-center p-4 sm:p-8">
      <Card className="w-full max-w-lg space-y-5 rounded-2xl p-6 sm:p-8">
        <div><h1 className="text-[30px] font-semibold leading-tight tracking-[-.03em]">Set a new password</h1><p className="mt-2 text-[16px] leading-6 text-[#60718B]">Choose a password you can remember and keep private.</p></div>
        {loading ? <p>Checking your reset link…</p> : !user ? (
          <div className="space-y-4">
            <p>This reset link is invalid or has expired. Request a new link from the sign-in page.</p>
            <Button type="button" onClick={() => navigate({ to: '/auth' })}>Go to sign in</Button>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="space-y-5">
            {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-base text-red-700">{formError}</p>}
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-base font-semibold text-slate-700">New password</label>
              <div className="relative">
                <input id="new-password" type={visible ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={event => { setPassword(event.target.value); setErrors(previous => ({ ...previous, password: '' })); }} disabled={isSubmitting} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'new-password-error' : undefined} className="w-full rounded-xl border border-[#E2EAF5] bg-white px-3 py-2.5 pr-16 focus:border-[#2E69BF] focus:outline-none focus:ring-2 focus:ring-[#EAF2FC]" />
                <button type="button" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} className="absolute inset-y-0 right-3 text-base font-medium text-[#172947]">{visible ? 'Hide' : 'Show'}</button>
              </div>
              {errors.password && <p id="new-password-error" role="alert" className="mt-1 text-base text-red-600">{errors.password}</p>}
              <p className="mt-1 text-base text-slate-500">Use at least 8 characters.</p>
            </div>
            <div>
              <label htmlFor="confirm-new-password" className="mb-1.5 block text-base font-semibold text-slate-700">Confirm new password</label>
              <input id="confirm-new-password" type={visible ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={event => { setConfirmPassword(event.target.value); setErrors(previous => ({ ...previous, confirmPassword: '' })); }} disabled={isSubmitting} aria-invalid={Boolean(errors.confirmPassword)} aria-describedby={errors.confirmPassword ? 'confirm-new-password-error' : undefined} className="w-full rounded-xl border border-[#E2EAF5] bg-white px-3 py-2.5 focus:border-[#2E69BF] focus:outline-none focus:ring-2 focus:ring-[#EAF2FC]" />
              {errors.confirmPassword && <p id="confirm-new-password-error" role="alert" className="mt-1 text-base text-red-600">{errors.confirmPassword}</p>}
            </div>
            <Button type="submit" className="w-full" isLoading={isSubmitting}>Update password</Button>
          </form>
        )}
      </Card>
    </div>
  );
};

export default ResetPasswordPage;
