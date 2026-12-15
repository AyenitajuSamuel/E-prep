import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import QuizRoundedIcon from '@mui/icons-material/QuizRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import { useAuth } from '@/contexts/AuthContext';
import BrandLogo from '@/components/BrandLogo';
import ThemeToggle from '@/components/ThemeToggle';

type AppNavigationProps = { pathname: string };

const learnerLinks = [
  { to: '/dashboard' as const, label: 'Dashboard', icon: <HomeRoundedIcon fontSize="small" /> },
  { to: '/quiz' as const, label: 'Quizzes', icon: <QuizRoundedIcon fontSize="small" /> },
  { to: '/ai-tutor' as const, label: 'AI tutor', icon: <AutoAwesomeRoundedIcon fontSize="small" /> },
  { to: '/settings' as const, label: 'Settings', icon: <SettingsRoundedIcon fontSize="small" /> },
];

const AppNavigation = ({ pathname }: AppNavigationProps) => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const links = user
    ? learnerLinks
    : [
        { to: '/' as const, label: 'Home', icon: <HomeRoundedIcon fontSize="small" /> },
        { to: '/subscription' as const, label: 'Exam access', icon: <SchoolRoundedIcon fontSize="small" /> },
        { to: '/auth' as const, label: 'Sign in', icon: <QuizRoundedIcon fontSize="small" /> },
      ];

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen]);

  useEffect(() => setIsOpen(false), [pathname]);

  useEffect(() => {
    if (!user || pathname === '/') return;
    const closeOnDesktop = () => {
      if (window.matchMedia('(min-width: 960px)').matches) setIsOpen(false);
    };
    closeOnDesktop();
    window.addEventListener('resize', closeOnDesktop);
    return () => window.removeEventListener('resize', closeOnDesktop);
  }, [pathname, user]);

  return (
    <>
      <header className={`learning-header app-navigation-header${user && pathname !== '/' ? ' app-navigation-header--signed-in' : ''}`}>
        <div className="learning-header-inner app-navigation-inner">
          <Link to={user ? '/dashboard' : '/'} aria-label={user ? 'iWanPass dashboard' : 'iWanPass home'} className="learning-brand">
            <BrandLogo className="h-11 w-[150px] sm:w-[190px]" />
          </Link>
          <div className="learning-nav app-navigation-actions">
            {user && pathname !== '/' && (
              <nav className="app-navigation-desktop-links" aria-label="Study pages">
                {learnerLinks.map(item => {
                  const active = pathname === item.to;
                  return (
                    <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className="app-navigation-desktop-link">
                      <span className="app-navigation-desktop-link-icon">{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            )}
            {pathname !== '/' && <ThemeToggle />}
            <button
              type="button"
              aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-controls="app-navigation-menu"
              aria-expanded={isOpen}
              onClick={() => setIsOpen(value => !value)}
              className="app-navigation-menu-button"
            >
              {isOpen ? <CloseRoundedIcon /> : <MenuRoundedIcon />}
            </button>
          </div>
        </div>
      </header>

      {isOpen && (
        <div className="app-navigation-backdrop" onClick={() => setIsOpen(false)}>
          <aside
            id="app-navigation-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            className="app-navigation-drawer"
            onClick={event => event.stopPropagation()}
          >
            <div className="app-navigation-drawer-heading">
              <div><p>Navigate</p><h2>{user ? 'Your study space' : 'iWanPass'}</h2></div>
              <button type="button" aria-label="Close navigation menu" onClick={() => setIsOpen(false)}><CloseRoundedIcon /></button>
            </div>
            <nav className="app-navigation-links" aria-label="Pages">
              {links.map(item => {
                const active = pathname === item.to;
                return (
                  <Link key={item.to} to={item.to} onClick={() => setIsOpen(false)} aria-current={active ? 'page' : undefined} className="app-navigation-link">
                    <span className="app-navigation-link-icon">{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            {!user && <p className="app-navigation-note">Your exam preparation, all in one place.</p>}
          </aside>
        </div>
      )}
    </>
  );
};

export default AppNavigation;
