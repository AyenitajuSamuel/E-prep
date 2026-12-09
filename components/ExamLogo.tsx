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

// Official marks hosted on the respective examination bodies' portals.
const officialExamMarks = {
  jamb: 'https://centres.jamb.gov.ng/assets/images/icon/jamblogo.png',
  waec: 'https://waecinternational.org/timetable/images/logo.png',
  neco: 'https://ssceexternal.neco.gov.ng/assets/neco-logo.df6f9256.png',
} as const;

const ExamLogo = ({ exam, className = '' }: ExamLogoProps) => (
  exam.logo && <span className={`exam-logo ${className}`}><img src={officialExamMarks[exam.logo]} alt={exam.logoAlt ?? ''} loading="lazy" decoding="async" /></span>
);

export default ExamLogo;
