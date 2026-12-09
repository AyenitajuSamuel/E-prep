import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import QuizRoundedIcon from '@mui/icons-material/QuizRounded';
import SettingsIcon from '@mui/icons-material/Settings';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import { useAuth } from '@/contexts/AuthContext';
import BrandLogo from '@/components/BrandLogo';

type AdminScreen = 'dashboard' | 'upload' | 'questions' | 'chatbot';

const AdminSidebar = ({ screen = 'dashboard' }: { screen?: AdminScreen }) => {
  const { signOut } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const links = [
    { to: '/uzorisadmin' as const, label: 'Dashboard', icon: <HomeRoundedIcon fontSize="small" />, key: 'dashboard' },
    { to: '/quiz' as const, label: 'Quizzes', icon: <QuizRoundedIcon fontSize="small" />, key: 'upload' },
    { to: '/settings' as const, label: 'Settings', icon: <SettingsIcon fontSize="small" />, key: 'questions' },
    { to: '/ai-tutor' as const, label: 'AI tutor', icon: <AutoAwesomeIcon fontSize="small" />, key: 'chatbot' },
  ];

  const content = (
    <div className="admin-sidebar-content flex min-h-full flex-col px-3 pb-3">
      <Link to="/uzorisadmin" onClick={() => setIsOpen(false)} className="mx-2 mb-8 mt-5 flex h-11 items-center">
        <BrandLogo className="h-11 w-[190px]" />
      </Link>
      <p className="mb-2 px-3 text-[12px] font-bold uppercase tracking-[.16em] text-[#718199]">Workspace</p>
      <nav aria-label="Admin navigation" className="space-y-1">
        {links.map(item => {
          const active = screen === item.key;
          const className = `admin-nav-link flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition ${active ? 'bg-[#EAF2FC] text-[#1E4E90]' : 'text-[#5F7088] hover:bg-[#EEF4FC] hover:text-[#172947]'}`;
          return <Link key={item.key} to={item.to} onClick={() => setIsOpen(false)} aria-current={active ? 'page' : undefined} className={className}><span className="admin-nav-icon flex h-7 w-7 items-center justify-center rounded-lg">{item.icon}</span>{item.label}</Link>;
        })}
      </nav>
      <div className="mt-auto border-t border-[#E2EAF5] pt-4">
        <div className="px-2 text-[14px] font-semibold text-[#344967]">Admin workspace</div>
        <div className="px-2 pt-0.5 text-[12px] text-[#73839A]">Manage study content</div>
        <button onClick={() => void signOut()} className="mt-2 flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-semibold text-[#5F7088] transition hover:bg-[#EEF4FC] hover:text-[#172947]"><LogoutIcon sx={{ fontSize: 17 }} />Log out</button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="admin-sidebar fixed inset-y-0 left-0 z-40 hidden w-[220px] border-r lg:block">{content}</aside>
      <header className="admin-mobile-bar fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between px-4 lg:hidden">
        <Link to="/uzorisadmin" className="flex h-12 items-center px-1.5" aria-label="iWanPass administration"><BrandLogo className="h-11 w-[164px]" /></Link>
        <button type="button" aria-label={isOpen ? 'Close menu' : 'Open menu'} aria-expanded={isOpen} onClick={() => setIsOpen(value => !value)} className="rounded-xl p-2 text-[#405571] transition hover:bg-[#EEF4FC]">{isOpen ? <CloseIcon /> : <MenuIcon />}</button>
      </header>
      {isOpen && <div className="fixed inset-0 z-50 overflow-y-auto bg-[#172947]/35 pt-1 backdrop-blur-[2px] lg:hidden"><aside className="admin-sidebar-mobile min-h-full w-[290px] max-w-[86vw] bg-white shadow-[20px_0_60px_rgba(20,25,40,.18)]">{content}</aside><button type="button" aria-label="Close menu" onClick={() => setIsOpen(false)} className="absolute right-3 top-2 rounded-xl bg-white p-2 text-[#405571] shadow-sm"><CloseIcon /></button></div>}
    </>
  );
};

export default AdminSidebar;
