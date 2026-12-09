import type { CSSProperties } from 'react';

type BrandLogoProps = {
  className?: string;
  style?: CSSProperties;
};

const BrandLogo = ({ className = '', style }: BrandLogoProps) => (
  <span
    className={`inline-flex shrink-0 items-center whitespace-nowrap ${className}`}
    style={style}
    role="img"
    aria-label="iWanPass"
  >
    <span className="font-extrabold italic leading-none tracking-[-.045em] text-[#0400FF]" style={{ fontSize: 'clamp(25px, 2.2vw, 32px)' }}>iWanPass</span>
  </span>
);

export default BrandLogo;
