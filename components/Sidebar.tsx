import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import QuizRoundedIcon from '@mui/icons-material/QuizRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { useAuth } from '@/contexts/AuthContext';
import BrandLogo from '@/components/BrandLogo';

type SidebarProps = { screen?: 'dashboard' | 'quiz' | 'settings' | 'chatbot' };

const Sidebar = ({ screen = 'dashboard' }: SidebarProps) => {
  const { signOut, user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Learner';
  const initials = displayName.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen]);
  const links = [
    { to: '/dashboard' as const, label: 'Home', icon: <HomeRoundedIcon fontSize="small" />, key: 'dashboard' },
    { to: '/quiz' as const, label: 'Practice', icon: <QuizRoundedIcon fontSize="small" />, key: 'quiz' },
    { to: '/ai-tutor' as const, label: 'Study with tutor', icon: <AutoAwesomeRoundedIcon fontSize="small" />, key: 'chatbot' },
    { to: '/settings' as const, label: 'Settings', icon: <SettingsRoundedIcon fontSize="small" />, key: 'settings' },
  ];

  const navContent = (
    <div className="study-sidebar-content flex min-h-full flex-col px-3 pb-3">
      <Link to="/dashboard" onClick={() => setIsOpen(false)} className="mx-2 mb-8 mt-5 flex h-11 items-center" aria-label="iWanPass home">
        <BrandLogo className="h-11 w-[190px]" />
      </Link>
      <p className="mb-2 px-3 text-[12px] font-bold uppercase tracking-[.16em] text-[#8A8793]">Your learning</p>
      <nav aria-label="Main navigation" className="space-y-1">
        {links.map(item => {
          const active = screen === item.key;
          return (
            <Link
              key={item.key}
              to={item.to}
              onClick={() => setIsOpen(false)}
              aria-current={active ? 'page' : undefined}
              className={`study-nav-link group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors ${active ? 'bg-[#EAF0FF] text-[#244AA8] shadow-[inset_3px_0_0_#315FD0]' : 'text-[#5F5B67] hover:bg-[#F6F8FC] hover:text-[#25232B]'}`}
            >
              <span className={`study-nav-icon flex h-7 w-7 items-center justify-center rounded-lg ${active ? 'bg-white text-[#315FD0]' : 'text-[#77727F] group-hover:text-[#315FD0]'}`}>{item.icon}</span>
              {item.label}
              {item.key === 'chatbot' && <span className="ml-auto rounded-full bg-[#EAF0FF] px-2 py-0.5 text-[12px] font-bold text-[#315FD0]">AI</span>}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-[#ECE9EF] pt-4">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF0FF] text-[13px] font-bold text-[#315FD0]">{initials || 'L'}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold text-[#302C38]">{displayName}</span><span className="mt-0.5 block text-[12px] text-[#817D88]">Learner account</span></span>
        </div>
        <button onClick={() => void signOut()} className="mt-1 flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-semibold text-[#6F6A76] transition hover:bg-[#F6F8FC] hover:text-[#244AA8]">
          <LogoutRoundedIcon sx={{ fontSize: 18 }} /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="study-sidebar fixed inset-y-0 left-0 z-40 hidden w-[220px] border-r border-[#ECE9EF] bg-[#FDFDFC] lg:block">{navContent}</aside>
      <header className="study-mobile-bar fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-[#ECE9EF] bg-white/95 px-4 shadow-[0_3px_12px_rgba(35,42,56,.035)] backdrop-blur lg:hidden">
        <Link to="/dashboard" className="flex h-12 items-center" aria-label="iWanPass dashboard"><BrandLogo className="h-11 w-[164px]" /></Link>
        <button type="button" aria-label={isOpen ? 'Close menu' : 'Open menu'} aria-controls="mobile-navigation" aria-expanded={isOpen} onClick={() => setIsOpen(value => !value)} className="study-mobile-menu rounded-xl p-2 text-[#514B5D] transition hover:bg-[#F4F1F8]">
          {isOpen ? <CloseRoundedIcon /> : <MenuRoundedIcon />}
        </button>
      </header>
      {isOpen && <div className="fixed inset-0 z-50 bg-[#201B2C]/40 backdrop-blur-[2px] lg:hidden" onClick={() => setIsOpen(false)}>
        <aside id="mobile-navigation" role="dialog" aria-modal="true" aria-label="Main navigation" className="study-mobile-drawer nav-drawer h-full w-[290px] max-w-[86vw] bg-white shadow-[20px_0_60px_rgba(20,25,40,.18)]" onClick={event => event.stopPropagation()}>{navContent}</aside>
        <button type="button" aria-label="Close menu" onClick={() => setIsOpen(false)} className="absolute right-3 top-3 rounded-xl bg-white p-2 text-[#514B5D] shadow-sm"><CloseRoundedIcon /></button>
      </div>}
    </>
  );
};

export default Sidebar;
