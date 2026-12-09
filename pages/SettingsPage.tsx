import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import LockOutlineIcon from '@mui/icons-material/LockOutline';
import LogoutIcon from '@mui/icons-material/Logout';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

const SettingsPage = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (!user) {
      navigate({ to: '/auth' });
      return;
    }
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle().then(({ data }) => setProfile(data ?? null));
  }, [user, navigate]);

  return (
    <div className="ui-page settings-page flex flex-col">
      <main className="study-main flex flex-1 flex-col px-4 pb-8 pt-6 sm:px-7 lg:px-8 lg:pt-8">
        <div className="mx-auto w-full max-w-[1120px]">
          <h1 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-.035em] sm:text-[36px]">Settings</h1>
          <p className="mt-1 text-[16px] text-[#60718B]">Manage your profile and study preferences.</p>

          <section className="ui-panel settings-account-card mt-6 flex items-center gap-4 p-5 sm:px-7 sm:py-6">
            <div className="settings-account-avatar flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2FC] text-[#2E69BF]"><SchoolOutlinedIcon fontSize="small" /></div>
            <div className="min-w-0"><h2 className="text-[16px] font-semibold">{profile?.full_name || user?.user_metadata?.full_name || 'Learner'}</h2><p className="mt-1 truncate text-[14px] text-[#60718B]">{user?.email}</p></div>
            <span className="settings-account-badge ml-auto hidden bg-[#EAF2FC] px-4 py-2 text-[13px] font-medium text-[#1E4E90] sm:inline-flex">Student account</span>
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
