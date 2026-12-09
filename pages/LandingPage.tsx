import { Link } from '@tanstack/react-router';
import { motion, MotionConfig } from 'framer-motion';
import SiteHeader from '@/components/SiteHeader';
import BrandLogo from '@/components/BrandLogo';
import FunctionsOutlinedIcon from '@mui/icons-material/FunctionsOutlined';
import TranslateOutlinedIcon from '@mui/icons-material/TranslateOutlined';
import BiotechOutlinedIcon from '@mui/icons-material/BiotechOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import CalculateOutlinedIcon from '@mui/icons-material/CalculateOutlined';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';

// Storyset Pana illustrations downloaded and stored locally for reliable rendering.
const entryPoints = [
  { art: '/study-exams-storyset.svg', label: 'Past questions', detail: 'Choose an exam, subject, and year.', tone: 'questions' },
  { art: '/study-online-test-storyset.svg', label: 'Build a practice quiz', detail: 'Make questions from a topic or PDF.', tone: 'quiz' },
  { art: '/study-online-learning-storyset.svg', label: 'Study with a tutor', detail: 'Ask about a topic you are working on.', tone: 'tutor' },
];

const steps = [
  ['Choose your exam', 'Pick the exam and subject you are preparing for.'],
  ['Practise at your pace', 'Work through questions one at a time.'],
  ['See what to do next', 'Review your answers and choose a useful next step.'],
];

// Official examination marks, shown in the muted treatment from the supplied reference.
const featuredExams = [
  { label: 'WAEC', logo: 'https://waecinternational.org/timetable/images/logo.png' },
  { label: 'NECO', logo: 'https://ssceexternal.neco.gov.ng/assets/neco-logo.df6f9256.png' },
  { label: 'JAMB', logo: 'https://centres.jamb.gov.ng/assets/images/icon/jamblogo.png' },
  { label: 'NABTEB', logo: 'https://nabteb.gov.ng/wp-content/uploads/2021/09/logonew.png' },
  { label: 'IELTS', logo: 'https://upload.wikimedia.org/wikipedia/commons/7/7f/IELTS_logo.svg' },
  { label: 'TOEFL', logo: 'https://indoeuropean.in/assets/images/coaching/tests/3.png' },
];

const landingPhotos = {
  examRoom: 'https://images.pexels.com/photos/16334494/pexels-photo-16334494.jpeg?auto=compress&cs=tinysrgb&w=1600',
  studentWriting: 'https://images.pexels.com/photos/8423103/pexels-photo-8423103.jpeg?auto=compress&cs=tinysrgb&w=1200',
};

const revealList = {
  hidden: {},
  visible: { transition: { delayChildren: 0.04, staggerChildren: 0.055 } },
};

const revealItem = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1] } },
};

const subjects = [
  { label: 'Mathematics', Icon: FunctionsOutlinedIcon },
  { label: 'English', Icon: TranslateOutlinedIcon },
  { label: 'Biology', Icon: BiotechOutlinedIcon },
  { label: 'Chemistry', Icon: ScienceOutlinedIcon },
  { label: 'Physics', Icon: BoltOutlinedIcon },
  { label: 'Government', Icon: AccountBalanceOutlinedIcon },
  { label: 'Literature', Icon: AutoStoriesOutlinedIcon },
  { label: 'Commerce', Icon: ShoppingBagOutlinedIcon },
  { label: 'Accounting', Icon: CalculateOutlinedIcon },
  { label: 'and more...', Icon: AddOutlinedIcon },
];

const ArrowUpRight = () => <svg className="learning-arrow-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 15 15 5M6 5h9v9" /></svg>;
const CheckMark = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.4 3.4 7.6-8" /></svg>;

const LandingPage = () => (
  <MotionConfig reducedMotion="user">
  <main className="learning-canvas">
    <div className="learning-document">
      <SiteHeader actionTo="/auth" />

      <section className="learning-hero">
        <div className="learning-hero-inner">
          <div className="learning-hero-copy">
            <h1 className="learning-display learning-title">Exam prep,<br />made <span className="accent">clearer.</span></h1>
            <p className="learning-lead">Choose an exam, practise at your pace, and use each result to plan what comes next.</p>
            <div className="learning-actions">
              <Link to="/auth" className="learning-button">Start practising <ArrowUpRight /></Link>
            </div>
          </div>

          <figure className="learning-hero-art">
            <span className="learning-hero-photo">
              <img src={landingPhotos.examRoom} alt="A Black schoolgirl in uniform writes at her desk beside a stack of schoolbooks." fetchPriority="high" decoding="async" referrerPolicy="no-referrer" />
            </span>
            <span className="learning-photo-spark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z" /></svg></span>
          </figure>
        </div>
      </section>

      <section id="exams" className="learning-exams-band" aria-labelledby="exam-options-title">
        <div className="learning-section-inner learning-exams-inner">
          <h2 id="exam-options-title" className="learning-display learning-exams-heading">Top Examinations</h2>
          <p className="learning-exams-subtitle">Prepare confidently for top examinations including</p>
          <motion.div
            className="learning-exam-grid"
            variants={revealList}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
          >
            {featuredExams.map(exam => (
              <motion.div className="learning-exam-item" variants={revealItem} key={exam.label}>
                <img src={exam.logo} alt={`${exam.label} logo`} loading="lazy" decoding="async" />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section id="study-options" className="learning-options" aria-labelledby="study-options-title">
        <div className="learning-section-inner">
          <div className="learning-section-heading">
            <h2 id="study-options-title" className="learning-display learning-section-title">A few good ways to learn.</h2>
          </div>
          <div className="learning-card-grid">
            {entryPoints.map(item => (
              <Link to="/auth" key={item.label} className="learning-card">
                <span className={`learning-card-art learning-card-art--${item.tone}`}>
                  <img src={item.art} alt="" aria-hidden="true" loading="lazy" />
                </span>
                <span className="learning-card-body">
                  <span className="learning-card-text">
                    <span className="learning-card-title">{item.label}</span>
                    <span className="learning-card-detail">{item.detail}</span>
                  </span>
                  <span className="learning-card-arrow"><ArrowUpRight /></span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="subjects" className="learning-subjects" aria-labelledby="subjects-title">
        <div className="learning-section-inner">
          <h2 id="subjects-title" className="learning-display learning-subjects-title">Subject Collection</h2>
          <p className="learning-subjects-subtitle">Find focused practice across the subjects you are studying.</p>
          <motion.div
            className="learning-subject-grid"
            variants={revealList}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            {subjects.map(({ label, Icon }) => (
              <motion.div className="learning-subject-item" variants={revealItem} key={label}>
                <Icon aria-hidden="true" className="learning-subject-icon" />
                <span>{label}</span>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <section id="how-it-works" className="learning-steps" aria-labelledby="learning-steps-title">
        <div className="learning-section-inner">
          <div className="learning-steps-layout">
            <div className="learning-steps-copy">
              <h2 id="learning-steps-title" className="learning-display learning-section-title">A little practice adds up.</h2>
              <p>iWanPass brings your practice, results, and next steps together so you can keep moving with confidence.</p>
              <Link to="/auth" className="learning-text-link">Make a study plan <ArrowUpRight /></Link>
            </div>
            <div className="learning-step-list">
              {steps.map(([title, copy], index) => (
                <article key={title} className="learning-step">
                  <span className="learning-step-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <span><h3>{title}</h3><p>{copy}</p></span>
                  <span className="learning-step-tick"><CheckMark /></span>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="learning-together" aria-labelledby="together-title">
        <div className="learning-section-inner learning-together-inner">
          <div className="learning-together-art"><img src={landingPhotos.studentWriting} alt="A student in a mustard sweater writes in a notebook in a bright classroom." loading="lazy" decoding="async" referrerPolicy="no-referrer" /></div>
          <div className="learning-together-copy">
            <h2 id="together-title" className="learning-display learning-section-title">Make room for steady progress.</h2>
            <p>Review your scores, revisit a tricky topic, or ask the AI tutor to explain it another way. Small steps are still progress.</p>
            <ul>
              <li><span><CheckMark /></span> Keep past questions close by</li>
              <li><span><CheckMark /></span> Practise with your own focus topics</li>
              <li><span><CheckMark /></span> See what you have worked on</li>
            </ul>
            <Link to="/dashboard" className="learning-button">Open your dashboard <ArrowUpRight /></Link>
          </div>
        </div>
      </section>

      <section className="learning-faq" aria-labelledby="faq-title">
        <div className="learning-section-inner learning-faq-inner">
          <div><h2 id="faq-title" className="learning-display learning-section-title">Ready when you are.</h2><p>A few things to know before you begin.</p></div>
          <div className="learning-faq-list">
            <details><summary>Which exams can I prepare for?<span className="learning-faq-toggle" aria-hidden="true" /></summary><p>Prepare for Common Entrance, JAMB, WAEC, NECO, Junior WAEC, and Post-UTME. More exam paths are coming soon.</p></details>
            <details><summary>Do I need to know how to use AI tools?<span className="learning-faq-toggle" aria-hidden="true" /></summary><p>No. Choose a topic and ask the tutor a question in everyday language, or use past questions to practise.</p></details>
            <details><summary>Can I use my own study material?<span className="learning-faq-toggle" aria-hidden="true" /></summary><p>Yes. You can create a quiz from a topic or an uploaded PDF in your study space.</p></details>
          </div>
        </div>
      </section>

      <section className="learning-closing" aria-labelledby="closing-title">
        <div className="learning-closing-card">
          <div><h2 id="closing-title" className="learning-display">What will you practise next?</h2><p>Start with one subject, one topic, or one question.</p></div>
          <Link to="/auth" className="learning-button learning-button-warm">Start practising <ArrowUpRight /></Link>
        </div>
      </section>

      <footer className="learning-footer">
        <BrandLogo className="h-10 w-[170px]" />
        <span>Made for your next step. © {new Date().getFullYear()} iWanPass <span aria-hidden="true">·</span> Illustrations by <a className="learning-illustration-credit" href="https://storyset.com/" target="_blank" rel="noreferrer">Storyset</a> <span aria-hidden="true">·</span> Photos: <a className="learning-illustration-credit" href="https://www.pexels.com/photo/photo-of-a-schoolgirl-writing-in-a-classroom-16334494/" target="_blank" rel="noreferrer">DIALO Photography</a> and <a className="learning-illustration-credit" href="https://www.pexels.com/photo/girl-in-knitted-sweater-writing-on-her-notebook-8423103/" target="_blank" rel="noreferrer">Pavel Danilyuk</a> via Pexels</span>
        <Link to="/auth">Sign in</Link>
      </footer>
    </div>
  </main>
  </MotionConfig>
);

export default LandingPage;
