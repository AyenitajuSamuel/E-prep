import { Link } from '@tanstack/react-router';
import BrandLogo from '@/components/BrandLogo';

type SiteHeaderProps = { actionTo: '/auth' | '/quiz' };

const ArrowUpRight = () => (
  <svg className="learning-arrow-icon" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M5 15 15 5M6 5h9v9" />
  </svg>
);

const SiteHeader = ({ actionTo }: SiteHeaderProps) => (
  <header className="learning-header">
    <div className="learning-header-inner">
      <Link to="/" aria-label="iWanPass home" className="learning-brand">
        <BrandLogo className="h-11 w-[150px] sm:w-[190px]" />
      </Link>
      <nav className="learning-nav" aria-label="Main navigation">
        <Link to={actionTo} className="learning-button learning-nav-button">
          Start practising <ArrowUpRight />
        </Link>
      </nav>
    </div>
  </header>
);

export default SiteHeader;
