import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { motion, AnimatePresence } from 'framer-motion';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { authApi } from '@/services/authApi';
import ExamLogo, { examOptions } from '@/components/ExamLogo';

type QuizRow = { id: string; score: number | null; created_at: string; subject: string | null; exam?: string | null };
type Membership = { active: boolean; paidActive: boolean; trialActive: boolean; trialEligible: boolean; trialEndsAt: string | null; paidUntil: string | null };
const EXAMS = ['Common Entrance', 'JAMB', 'WAEC', 'NECO', 'Junior WAEC', 'Post-UTME'];
const SUBJECTS = ['Mathematics', 'English', 'Biology', 'Chemistry', 'Physics', 'Economics', 'Government', 'Literature', 'Further Maths', 'Geography'];

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [quizzes, setQuizzes] = useState<QuizRow[]>([]);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [exam, setExam] = useState('');
  const [subjects, setSubjects] = useState<string[]>([]);
  const [targetScore, setTargetScore] = useState(80);
  const [saving, setSaving] = useState(false);
  const [onboardingError, setOnboardingError] = useState('');

  useEffect(() => {
    if (!user) {
      navigate({ to: '/auth' });
      return;
    }
    setOnboardingOpen(user.user_metadata?.onboarding_completed === false);
    setExam(user.user_metadata?.preferred_exam ?? '');
    setSubjects(Array.isArray(user.user_metadata?.preferred_subjects) ? user.user_metadata.preferred_subjects : []);
    const savedTargetScore = Number(user.user_metadata?.target_score ?? 80);
    setTargetScore(Number.isFinite(savedTargetScore) ? Math.min(100, Math.max(60, savedTargetScore)) : 80);

    let active = true;
    const load = async () => {
      const [profileResult, quizResult] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('quizzes').select('id, score, created_at, subject, exam').eq('user_id', user.id).eq('completed', true).order('created_at', { ascending: false }).limit(8),
      ]);
      if (!active) return;
      setProfile(profileResult.data ?? null);
      setQuizzes((quizResult.data ?? []) as QuizRow[]);
    };
    void load();
    authApi<{ membership: Membership }>('/api/quiz/access')
      .then(result => { if (active) setMembership(result.membership); })
      .catch(() => { if (active) setMembership(null); });
    return () => { active = false; };
  }, [user, navigate]);

  const scoredQuizzes = useMemo(() => quizzes.filter((quiz): quiz is QuizRow & { score: number } => quiz.score !== null), [quizzes]);
  const average = scoredQuizzes.length
    ? Math.round(scoredQuizzes.reduce((sum, quiz) => sum + quiz.score, 0) / scoredQuizzes.length)
    : 0;
  const goalProgress = Math.min(100, Math.max(0, (average / targetScore) * 100));
  const latestScore = scoredQuizzes[0]?.score ?? 0;
  const firstName = (profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Learner').split(' ')[0];
  const selectedExamKey = exam.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const selectedExamLogo = examOptions.find(option => option.label.toLowerCase() === exam.trim().toLowerCase())
    ?? examOptions.find(option => option.id.replace(/-/g, '_') === selectedExamKey || (option.id === 'jamb' && selectedExamKey === 'utme'));
  const sortedScores = useMemo(() => [...scoredQuizzes].reverse().map(quiz => quiz.score), [scoredQuizzes]);
  const scoreChartY = (score: number) => 92 - score * 0.84;
  const chartPoints = sortedScores.length > 1
    ? sortedScores.map((score, index) => `${4 + (index / (sortedScores.length - 1)) * 92},${scoreChartY(score)}`).join(' ')
    : '';

  const completeOnboarding = async (skip = false) => {
    if (!user || saving) return;
    setSaving(true);
    setOnboardingError('');
    const { error } = await supabase.auth.updateUser({ data: {
      onboarding_completed: true,
      preferred_exam: exam,
      preferred_subjects: subjects,
      target_score: targetScore,
      onboarding_completed_at: new Date().toISOString(),
    } });
    setSaving(false);
    if (error) {
      setOnboardingError('We could not save your study preferences. Please try again.');
      return;
    }
    setOnboardingOpen(false);
    if (!skip) navigate({ to: '/quiz' });
  };

  const toggleSubject = (subject: string) => setSubjects(current => current.includes(subject) ? current.filter(item => item !== subject) : [...current, subject]);
  const openOnboarding = () => {
    setOnboardingError('');
    setStep(0);
    setOnboardingOpen(true);
  };

  return (
    <div className="ui-page">
      <main className="study-main dashboard-main min-h-screen px-4 pb-10 pt-6 sm:px-7 lg:px-8 lg:pt-8">
        <div className="dashboard-layout">
          <header className="dashboard-page-heading">
            <div>
              <h1>Welcome back, {firstName}</h1>
            </div>
            <time>{new Intl.DateTimeFormat('en-NG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</time>
          </header>

          <section className="dashboard-practice" aria-labelledby="dashboard-practice-title">
            <div className="dashboard-practice-copy">
              <h2 id="dashboard-practice-title">Ready for your next practice?</h2>
              <p>{exam ? `Continue preparing for ${exam} with a focused practice session.` : 'Choose an exam, subject, and year to open a set of past questions.'}</p>
              {membership?.trialActive && <p className="mt-2 text-sm">Starter access ends {new Date(membership.trialEndsAt!).toLocaleDateString('en-NG')}. <Link to="/subscription" className="font-semibold underline">View Student Pro plans</Link></p>}
              {membership && !membership.active && <p className="mt-2 text-sm">Your Starter access has ended. <Link to="/subscription" className="font-semibold underline">Choose a plan to continue</Link>.</p>}
              <div className="dashboard-actions">
                <Link to={membership && !membership.active ? '/subscription' : '/quiz'} className="dashboard-primary-action">{membership && !membership.active ? 'View plans' : 'Start practising'} <ArrowForwardRoundedIcon sx={{ fontSize: 17 }} /></Link>
                <button type="button" onClick={openOnboarding} className="dashboard-secondary-action">Edit study plan</button>
              </div>
            </div>
            <aside className="dashboard-plan-summary" aria-label="Your study plan">
              <h3>Your study plan</h3>
              <div className="dashboard-plan-exam">
                {selectedExamLogo && <ExamLogo exam={selectedExamLogo} className="exam-logo--compact" />}
                <span>{exam || 'Choose an exam'}</span>
              </div>
              <p>Focus subjects</p>
              {subjects.length ? (
                <ul className="dashboard-subject-tags">{subjects.slice(0, 4).map(subject => <li key={subject}>{subject}</li>)}</ul>
              ) : <span className="dashboard-plan-empty">Add subjects to personalize your practice.</span>}
            </aside>
          </section>

          <div className="dashboard-overview-grid">
            <section className="ui-panel dashboard-panel dashboard-performance" aria-labelledby="dashboard-progress-title">
              <header className="dashboard-panel-heading">
                <div><h2 id="dashboard-progress-title">Score progress</h2><p>Scores from your recent completed quizzes</p></div>
                {scoredQuizzes.length > 0 && <span className="dashboard-latest-score">Latest <strong>{latestScore}%</strong></span>}
              </header>
              {membership?.paidActive && scoredQuizzes.length ? <>
                <div className="dashboard-goal-progress">
                  <div><span>Recent average</span><strong>{average}%</strong><span className="dashboard-goal-label">Goal: {targetScore}%</span></div>
                  <div className="dashboard-score-meter" role="progressbar" aria-label="Recent average toward score goal" aria-valuemin={0} aria-valuemax={targetScore} aria-valuenow={Math.min(average, targetScore)}>
                    <span className="dashboard-score-meter-fill" style={{ transform: `scaleX(${goalProgress / 100})` }} />
                  </div>
                </div>
                <div className="dashboard-chart-wrap">
                  <div className="dashboard-chart-axis" aria-hidden="true"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="dashboard-score-chart" role="img" aria-label={`Recent quiz scores: ${sortedScores.join(', ')} percent`}>
                    {[8, 29, 50, 71, 92].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="#DCE5F1" strokeWidth=".7" />)}
                    {chartPoints && <polyline points={chartPoints} fill="none" stroke="#2E69BF" strokeWidth="2.4" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />}
                    {sortedScores.map((score, index) => <circle key={`${score}-${index}`} cx={sortedScores.length === 1 ? 50 : 4 + (index / (sortedScores.length - 1)) * 92} cy={scoreChartY(score)} r={index === sortedScores.length - 1 ? 2.2 : 1.55} fill="#fff" stroke="#2E69BF" strokeWidth="1.35" vectorEffect="non-scaling-stroke" />)}
                  </svg>
                </div>
                <div className="dashboard-chart-labels"><span>Earlier</span><span>Recent</span></div>
              </> : membership?.paidActive ? <div className="dashboard-empty dashboard-progress-empty"><h3>Your score history starts with a quiz.</h3><p>Complete a practice session to see your recent results here.</p></div> : <div className="dashboard-empty dashboard-progress-empty"><h3>Progress analytics are part of Student Pro.</h3><p>Upgrade to track your recent scores and progress toward your goal.</p><Link to="/subscription" className="dashboard-text-action">View plans <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} /></Link></div>}
            </section>

            <section className="ui-panel dashboard-panel dashboard-priorities" aria-labelledby="dashboard-priorities-title">
              <header className="dashboard-panel-heading">
                <div><h2 id="dashboard-priorities-title">Focus subjects</h2><p>Your study priorities</p></div>
                <button type="button" onClick={openOnboarding} className="dashboard-text-action">Edit</button>
              </header>
              {subjects.length ? <ul className="dashboard-subject-progress">{subjects.slice(0, 4).map(subject => {
                const result = quizzes.find(quiz => quiz.subject?.toLowerCase() === subject.toLowerCase() && quiz.score !== null);
                const score = result?.score ?? 0;
                return <li key={subject}>
                  <div className="dashboard-subject-progress-heading"><span>{subject}</span><span>{result ? `${score}% latest` : 'Not practised yet'}</span></div>
                  <div className="dashboard-progress-track" aria-hidden="true"><span style={{ width: `${result ? score : 0}%` }} /></div>
                </li>;
              })}</ul> : <div className="dashboard-empty dashboard-subject-empty"><h3>Choose your focus subjects</h3><p>We’ll show your latest results for each subject here.</p><button type="button" onClick={openOnboarding} className="dashboard-text-action">Set study priorities <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} /></button></div>}
            </section>
          </div>

          <section className="ui-panel dashboard-panel dashboard-recent" aria-labelledby="dashboard-recent-title">
            <header className="dashboard-panel-heading dashboard-recent-heading">
              <div><h2 id="dashboard-recent-title">Recent quizzes</h2><p>Your latest completed practice sessions</p></div>
              <Link to="/quiz" className="dashboard-text-action dashboard-recent-new-quiz">Start a new quiz <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} /></Link>
            </header>
            {quizzes.length ? <table className="dashboard-quiz-table">
              <thead><tr><th scope="col">Practice set</th><th scope="col">Completed</th><th scope="col">Score</th></tr></thead>
              <tbody>{quizzes.slice(0, 5).map(quiz => <tr key={quiz.id}>
                <td><div className="dashboard-quiz-name"><strong>{quiz.subject || 'Practice quiz'}</strong><span>{quiz.exam || 'Practice'}</span></div></td>
                <td><time>{new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(quiz.created_at))}</time></td>
                <td className="dashboard-quiz-score">{quiz.score === null ? '—' : `${quiz.score}%`}</td>
              </tr>)}</tbody>
            </table> : <div className="dashboard-empty dashboard-recent-empty"><h3>No completed quizzes yet</h3><p>Your finished practice sessions will appear here.</p><Link to="/quiz" className="dashboard-text-action">Choose a practice set <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} /></Link></div>}
          </section>
        </div>
      </main>

      <AnimatePresence>
        {onboardingOpen && <motion.div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#172947]/55 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.section role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className="relative w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-[0_24px_80px_rgba(25,31,46,.25)]" initial={{ opacity: 0, y: 18, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }}>
            <div className="h-1.5 bg-slate-100"><div className="h-full bg-[#2E69BF] transition-all" style={{ width: `${((step + 1) / 3) * 100}%` }} /></div>
            <button type="button" aria-label="Skip onboarding" onClick={() => void completeOnboarding(true)} className="absolute right-4 top-4 rounded-full p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"><CloseRoundedIcon fontSize="small" /></button>
            <div className="p-6 sm:p-8">
              <div className="mb-6 flex items-center gap-2 text-base font-bold uppercase tracking-[.16em] text-[#172947]"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FC]"><AutoAwesomeRoundedIcon fontSize="small" /></span>Personalize your practice <span className="ml-auto text-slate-600">{step + 1} of 3</span></div>
              {step === 0 && <div><h2 id="onboarding-title" className="text-2xl font-bold tracking-tight">What are you preparing for?</h2><p className="mt-2 text-base leading-6 text-slate-500">We’ll shape your practice around the exam that matters to you.</p><div className="mt-6 grid grid-cols-2 gap-3">{EXAMS.map(item => <button key={item} type="button" onClick={() => setExam(item)} aria-pressed={exam === item} className={`flex min-h-16 items-center justify-between rounded-xl border px-4 text-left text-base font-semibold transition ${exam === item ? 'border-[#2E69BF] bg-[#EAF2FC] text-[#172947]' : 'border-slate-200 text-slate-700 hover:border-[#B7CCE8]'}`}>{item}{exam === item && <CheckRoundedIcon fontSize="small" />}</button>)}</div></div>}
              {step === 1 && <div><h2 id="onboarding-title" className="text-2xl font-bold tracking-tight">Which subjects should we focus on?</h2><p className="mt-2 text-base leading-6 text-slate-500">Choose a few to tune your study plan. You can change them any time.</p><div className="mt-6 flex flex-wrap gap-2">{SUBJECTS.map(item => <button key={item} type="button" onClick={() => toggleSubject(item)} aria-pressed={subjects.includes(item)} className={`rounded-full border px-3.5 py-2 text-base font-medium transition ${subjects.includes(item) ? 'border-[#2E69BF] bg-[#2E69BF] text-white' : 'border-slate-200 text-slate-700 hover:border-[#B7CCE8] hover:bg-[#EAF2FC]'}`}>{subjects.includes(item) ? '✓ ' : '+ '}{item}</button>)}</div><p className="mt-4 text-base text-slate-600">{subjects.length} selected</p></div>}
              {step === 2 && <div><h2 id="onboarding-title" className="text-2xl font-bold tracking-tight">Set a score to aim for</h2><p className="mt-2 text-base leading-6 text-slate-500">A clear goal turns practice into progress. Pick a target that feels motivating.</p><div className="mt-8 rounded-xl bg-[#EAF2FC] px-5 py-6 text-center"><div className="text-5xl font-bold tracking-tight text-[#172947]">{targetScore}%</div><p className="mt-1 text-base text-slate-500">Your target score</p><input aria-label="Target score" type="range" min="60" max="100" step="5" value={targetScore} onChange={event => setTargetScore(Number(event.target.value))} className="mt-6 w-full accent-[#2E69BF]" /><div className="mt-1 flex justify-between text-base text-slate-600"><span>60%</span><span>100%</span></div></div><p className="mt-4 flex items-center gap-2 text-base text-slate-600"><CheckRoundedIcon className="text-emerald-600" fontSize="small" />Your plan is ready when you are.</p></div>}
              {onboardingError && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-base text-red-700">{onboardingError}</p>}
              <div className="mt-8 flex items-center justify-between gap-3"><button type="button" onClick={() => step ? setStep(value => value - 1) : void completeOnboarding(true)} className="rounded-lg px-4 py-2.5 text-base font-semibold text-slate-500 hover:bg-slate-100">{step ? 'Back' : 'Skip for now'}</button><button type="button" disabled={saving || (step === 0 && !exam) || (step === 1 && !subjects.length)} onClick={() => step < 2 ? setStep(value => value + 1) : void completeOnboarding()} className="inline-flex items-center gap-2 rounded-lg bg-[#2E69BF] px-5 py-2.5 text-base font-semibold text-white transition hover:bg-[#1E4E90] disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving…' : step === 2 ? 'Build my study plan' : 'Continue'}{!saving && <ArrowForwardRoundedIcon fontSize="small" />}</button></div>
            </div>
          </motion.section>
        </motion.div>}
      </AnimatePresence>
    </div>
  );
};

export default DashboardPage;
