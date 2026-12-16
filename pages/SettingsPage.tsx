import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import LockOutlineIcon from '@mui/icons-material/LockOutline';
import LogoutIcon from '@mui/icons-material/Logout';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { authErrorMessage } from '@/services/authMessages';

const SettingsPage = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [draftName, setDraftName] = useState('');
  const [editedName, setEditedName] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate({ to: '/auth' });
      return;
    }

  }, [user, navigate]);

  const openEditor = () => {
    setDraftName(editedName || user?.user_metadata?.full_name || '');
    setFormError('');
    setIsEditing(true);
  };

  const saveDetails = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || isSaving) return;

    const fullName = draftName.trim();
    if (!fullName) {
      setFormError('Enter your name to continue.');
      return;
    }

    setFormError('');
    setIsSaving(true);
    try {
      const { error: authError } = await supabase.auth.updateUser({
        data: { full_name: fullName },
      });
      if (authError) {
        setFormError(authErrorMessage(authError, 'updateProfile'));
        return;
      }

      setEditedName(fullName);
      setIsEditing(false);
      toast.success('Your name has been updated.');
    } catch {
      setFormError(authErrorMessage(null, 'updateProfile'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="ui-page settings-page flex flex-col">
      <main className="study-main flex flex-1 flex-col px-4 pb-8 pt-6 sm:px-7 lg:px-8 lg:pt-8">
        <div className="mx-auto w-full max-w-[1120px]">
          <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-.035em] sm:text-[36px]">Settings</h1>
          <p className="mt-1 text-[16px] text-[#60718B]">Manage your profile and study preferences.</p>

          <section className="ui-panel settings-account-card mt-6 p-5 sm:px-7 sm:py-6" aria-labelledby="account-details-title">
            <div className="flex items-center gap-4">
              <div className="settings-account-avatar flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2FC] text-[#2E69BF]"><SchoolOutlinedIcon fontSize="small" /></div>
              <div className="min-w-0 flex-1"><h2 id="account-details-title" className="text-[16px] font-semibold">{editedName || user?.user_metadata?.full_name || 'Learner'}</h2><p className="mt-1 truncate text-[14px] text-[#60718B]">{user?.email}</p></div>
              {!isEditing && <button type="button" onClick={openEditor} className="shrink-0 rounded-xl border border-[#D7E2F1] px-4 py-2 text-[14px] font-semibold text-[#1E4E90] transition hover:bg-[#F7FAFF] focus:outline-none focus:ring-2 focus:ring-[#2E69BF]">Edit name</button>}
            </div>
            {isEditing && (
              <form onSubmit={saveDetails} className="mt-6 grid gap-4 border-t border-[#E2EAF5] pt-5 sm:max-w-2xl" aria-label="Edit account name">
                <div>
                  <label htmlFor="settings-full-name" className="mb-1.5 block text-[14px] font-semibold text-[#172947]">Full name</label>
                  <input id="settings-full-name" name="fullName" type="text" autoComplete="name" required maxLength={120} value={draftName} onChange={event => setDraftName(event.target.value)} disabled={isSaving} className="w-full rounded-xl border border-[#D7E2F1] bg-white px-3.5 py-2.5 text-[15px] text-[#172947] focus:border-[#2E69BF] focus:outline-none focus:ring-2 focus:ring-[#EAF2FC] disabled:opacity-60" />
                </div>
                {formError && <p role="alert" className="text-[14px] text-[#B64235]">{formError}</p>}
                <div className="flex flex-wrap gap-3">
                  <button type="submit" disabled={isSaving} className="rounded-xl bg-[#245EB2] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#1E4E90] focus:outline-none focus:ring-2 focus:ring-[#2E69BF] focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60">{isSaving ? 'Saving…' : 'Save name'}</button>
                  <button type="button" onClick={() => { setIsEditing(false); setFormError(''); }} disabled={isSaving} className="rounded-xl px-4 py-2.5 text-[14px] font-semibold text-[#52647D] transition hover:bg-[#F3F6FA] focus:outline-none focus:ring-2 focus:ring-[#2E69BF] disabled:opacity-60">Cancel</button>
                </div>
              </form>
            )}
          </section>

          <p className="settings-section-label mb-2 mt-6 text-[12px] font-bold uppercase tracking-[.08em] text-[#60718B]">Account &amp; access</p>
          <section className="ui-panel settings-access-list overflow-hidden">
            <Link to="/subscription" className="settings-access-link settings-access-link--exam flex min-h-[76px] items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-[#F7FAFF] sm:px-6">
              <span className="flex items-center gap-3"><span className="settings-access-icon settings-access-icon--exam flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#2E69BF]"><SchoolOutlinedIcon sx={{ fontSize: 15 }} /></span><span><span className="block text-[15px] font-semibold">Exam access</span><span className="mt-0.5 block text-[13px] text-[#60718B]">Manage your plans and access</span></span></span><ChevronRightIcon sx={{ fontSize: 17 }} className="settings-access-chevron settings-access-chevron--exam text-[#2E69BF]" />
            </Link>
            <div className="mx-4 border-t border-[#E2EAF5] sm:mx-6" />
            <Link to="/reset-password" className="settings-access-link settings-access-link--security flex min-h-[76px] items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-[#F7FAFF] sm:px-6">
              <span className="flex items-center gap-3"><span className="settings-access-icon settings-access-icon--security flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#2E69BF]"><LockOutlineIcon sx={{ fontSize: 15 }} /></span><span><span className="block text-[15px] font-semibold">Password and security</span><span className="mt-0.5 block text-[13px] text-[#60718B]">Update your account password</span></span></span><ChevronRightIcon sx={{ fontSize: 17 }} className="settings-access-chevron settings-access-chevron--security text-[#2E69BF]" />
            </Link>
          </section>

          <button onClick={() => void signOut()} className="settings-logout mt-3 flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border border-[#F1DEDA] bg-[#FFF8F7] px-4 py-3.5 text-left transition hover:bg-[#FDF1EF] sm:px-6">
            <span className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center text-[#B64235]"><LogoutIcon sx={{ fontSize: 16 }} /></span><span><span className="block text-[15px] font-semibold text-[#B64235]">Log out</span><span className="mt-0.5 block text-[13px] text-[#60718B]">Sign out of this account</span></span></span><ChevronRightIcon sx={{ fontSize: 17 }} className="text-[#B64235]" />
          </button>
        </div>
        <footer className="mx-auto mt-auto flex w-full max-w-[1120px] items-center justify-between border-t border-[#E2EAF5] pt-5 text-[13px] text-[#60718B]">
          <span>Study with purpose.</span><span className="hidden sm:inline">iWanPass · Your study space</span>
        </footer>
      </main>
    </div>
  );
};

export default SettingsPage;
