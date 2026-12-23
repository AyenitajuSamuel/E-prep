import { useState } from 'react';

export const examOptions = [
  { id: 'common-entrance', label: 'Common Entrance', logo: 'neco', logoAlt: 'NECO emblem' },
  { id: 'jamb', label: 'JAMB', logo: 'jamb', logoAlt: 'JAMB emblem' },
  { id: 'waec', label: 'WAEC', logo: 'waec', logoAlt: 'WAEC emblem' },
  { id: 'neco', label: 'NECO', logo: 'neco', logoAlt: 'NECO emblem' },
  { id: 'junior-waec', label: 'Junior WAEC', logo: 'neco', logoAlt: 'NECO emblem' },
  { id: 'post-utme', label: 'Post-UTME', logo: null, logoAlt: null },
] as const;

export type ExamOption = typeof examOptions[number];

type ExamLogoProps = {
  exam: ExamOption;
  className?: string;
};

// Local copies keep exam marks available even if their source sites change.
const officialExamMarks = {
  jamb: '/exam-logos/jamb.webp',
  waec: '/exam-logos/waec.webp',
  neco: '/exam-logos/neco.webp',
} as const;

type ExamMarkProps = {
  alt: string;
  label: string;
  src: string;
  className?: string;
};

export const ExamMark = ({ alt, label, src, className = '' }: ExamMarkProps) => {
  const [imageFailed, setImageFailed] = useState(false);

  return imageFailed
    ? <span className={`exam-mark-fallback ${className}`} role="img" aria-label={alt}>{label}</span>
    : <img className={className} src={src} alt={alt} loading="lazy" decoding="async" onError={() => setImageFailed(true)} />;
};

const ExamLogo = ({ exam, className = '' }: ExamLogoProps) => {
  if (!exam.logo) return null;

  return (
    <span className={`exam-logo ${className}`}>
      <ExamMark
        src={officialExamMarks[exam.logo]}
        alt={exam.logoAlt ?? `${exam.label} logo`}
        label={exam.logo.toUpperCase()}
      />
    </span>
  );
};

export default ExamLogo;
