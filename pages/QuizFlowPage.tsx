import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { v4 as uuidv4 } from 'uuid';
import QuizSetup from '../components/quiz/QuizSetup';
import QuizPlayer from '../components/quiz/QuizPlayer';
import QuizResults from '../components/quiz/QuizResults';
import { Quiz, QuizSettings, UserAnswer, QuizResult, QuizMode, Question, QuizProgress } from '../types';
import { transformQuestions } from '@/helper/transformQuestions';
import { generateQuizQuestionsFromPdf, generateQuizQuestionsFromTopic } from '../services/geminiService'; // Assuming you put both functions here
import { fetchAlocQuestions } from '../services/alocApiService';
import LoaderIcon from '../components/icons/LoaderIcon';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '../integrations/supabase/client';
import { normalizeExamType } from '@/services/billingService';

type QuizFlowState = 'restoring' | 'setup' | 'loading' | 'playing' | 'results';

type StoredQuizSession = {
  version: 1;
  quiz: Quiz;
  progress: QuizProgress;
};

const isQuiz = (value: unknown): value is Quiz => {
  if (!value || typeof value !== 'object') return false;
  const quiz = value as Quiz;
  return typeof quiz.id === 'string'
    && !!quiz.settings && typeof quiz.settings === 'object'
    && Array.isArray(quiz.questions) && quiz.questions.length > 0
    && quiz.questions.every(question => question && typeof question.id === 'string' && typeof question.prompt === 'string' && Array.isArray(question.choices));
};

const saveQuizSession = (key: string, quiz: Quiz, progress: QuizProgress) => {
  try {
    const quizForStorage = { ...quiz, settings: { ...quiz.settings, pdfExtractedText: undefined } };
    localStorage.setItem(key, JSON.stringify({ version: 1, quiz: quizForStorage, progress } satisfies StoredQuizSession));
    return true;
  } catch {
    return false;
  }
};

const readQuizSession = (key: string): StoredQuizSession | null => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<StoredQuizSession>;
    if (saved.version !== 1 || !isQuiz(saved.quiz) || !saved.progress || !Number.isFinite(saved.progress.expiresAt)) {
      localStorage.removeItem(key);
      return null;
    }

    const currentQuestionIndex = Number.isInteger(saved.progress.currentQuestionIndex)
      ? Math.max(0, Math.min(saved.progress.currentQuestionIndex, saved.quiz.questions.length - 1))
      : 0;
    const answerMap = saved.progress.answers && typeof saved.progress.answers === 'object' ? saved.progress.answers : {};
    const answers = Object.fromEntries(Object.entries(answerMap).filter(([questionId, answer]) => {
      const question = saved.quiz!.questions.find(item => item.id === questionId);
      return question && Number.isInteger(answer) && Number(answer) >= 0 && Number(answer) < question.choices.length;
    })) as Record<string, number>;

    return {
      version: 1,
      quiz: saved.quiz,
      progress: { currentQuestionIndex, answers, expiresAt: saved.progress.expiresAt },
    };
  } catch {
    try { localStorage.removeItem(key); } catch { /* Ignore unavailable storage. */ }
    return null;
  }
};

interface QuizFlowPageProps {
  onBackToDashboard: () => void;
}

const QuizFlowPage: React.FC<QuizFlowPageProps> = ({ onBackToDashboard }) => {
  const [flowState, setFlowState] = useState<QuizFlowState>('restoring');
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null);
  const [quizProgress, setQuizProgress] = useState<QuizProgress | null>(null);
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();
 const { quizId } = useSearch({ strict: false }) as { quizId?: string };
 const activeSessionKey = user ? `iw-active-quiz-v1:${user.id}` : null;
// const quizId = searchParams.get("quizId");

  useEffect(() => {
    if (!activeSessionKey) {
      setFlowState('setup');
      return;
    }
    if (quizId) {
      setFlowState('restoring');
      return;
    }

    const saved = readQuizSession(activeSessionKey);
    if (saved) {
      setCurrentQuiz(saved.quiz);
      setQuizProgress(saved.progress);
      setError(null);
      setFlowState('playing');
    } else {
      setCurrentQuiz(null);
      setQuizProgress(null);
      setFlowState('setup');
    }
  }, [activeSessionKey, quizId]);

  const handleProgressChange = useCallback((progress: QuizProgress) => {
    setQuizProgress(progress);
    if (!activeSessionKey || !currentQuiz) return;
    if (!saveQuizSession(activeSessionKey, currentQuiz, progress)) {
      setError('Your exam is in progress, but this browser could not save it. Keep this tab open until you finish.');
    }
  }, [activeSessionKey, currentQuiz]);

const handleLoadHistory = async (quizAttemptId: string) => {
  try {
    // Get user once
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData?.user) throw new Error("User not authenticated");

    const userId = userData.user.id;

    // 1. Fetch attempt data
    const { data: attempt, error: attemptError } = await supabase
      .from<any, any>("quiz_attempts")
      .select("*")
      .eq("quiz_id", quizAttemptId)
      .eq("user_id", userId)
      .single();

    if (attemptError) throw attemptError;

    // 2. Fetch result data
    const { data: resultData, error: resultError } = await supabase
      .from<any, any>("quiz_results")
      .select("*")
      .eq("quiz_id", quizAttemptId)   // <-- FIXED (results table should reference attempt_id)
      .eq("user_id", userId)
      .single();

    if (resultError) throw resultError;

    // 3. Rehydrate result
    const rehydratedResult: QuizResult = {
      score: resultData.score,
      answers: resultData.answers,
      topicPerformance: resultData.topic_performance
    };

    // 4. Rehydrate quiz
    const rehydratedQuiz = {
      questions: attempt.questions,
      settings: {
        mode: attempt.mode,
        selectedSubject: attempt.subject,
        examType: attempt.exam,
        numQuestions: attempt.total_questions
      }
    };

    // 5. Update context
    setCurrentQuiz(rehydratedQuiz);
    setQuizResult(rehydratedResult);

    // 6. Navigate
    setFlowState("results");

  } catch (error) {
    console.error('Could not load quiz history:', error);
    setError('We could not load this quiz. Please try again.');
    setFlowState('setup');
  }
};


  const handleStartQuiz = useCallback(async (settings: QuizSettings) => {
    setFlowState('loading');
    setError(null);
    try {
      let questions: Question[] = [];

      if (settings.mode === QuizMode.PAST_QUESTIONS) {
        // questions = await fetchPastQuestions(settings.topic.id, settings.numQuestions);
        const fetchedQuestions = await fetchAlocQuestions({
          subject: settings.selectedSubject!,
          year: Number(settings.selectedYear),
          type: settings.selectedExamType!,
        });
  const transformed = transformQuestions(fetchedQuestions);
  questions = transformed.questions.map(q => ({
    ...q,
    topicId: settings.id
  }));

      } else if (settings.mode === QuizMode.AI_GENERATED) {
        if (!settings.topic) {
          throw new Error("Topic not provided for AI generated quiz.");
        }
        const generatedQuestions = await generateQuizQuestionsFromTopic(settings.topic, settings.numQuestions);
        questions = generatedQuestions?.map(q => ({
          ...q,
          id: uuidv4(),
          topicId: settings.topic!.id // Use non-null assertion as we checked for !settings.topic
        } as Question));

      } else if (settings.mode === QuizMode.PDF_UPLOAD) {
        if (!settings.pdfContentId) {
          throw new Error("PDF content ID not provided for PDF upload quiz.");
        }
        // Here, generateQuizQuestionsFromPdf should internally fetch the PDF content
        // based on the pdfContentId from your backend, or the backend might
        // have already returned the full text in the initial upload response
        // which could then be passed here. For simplicity, assume generateQuizQuestionsFromPdf
        // takes the ID and handles fetching.
        const generatedQuestions = await generateQuizQuestionsFromPdf(settings.pdfExtractedText, settings.numQuestions);
        questions = generatedQuestions?.map(q => ({
          ...q,
          id: uuidv4(),
          topicId: settings.pdfContentId // Using PDF content ID as topicId for consistency
        } as Question));
      }

      if (questions.length === 0) {
        throw new Error(`No questions could be generated for the selected criteria.`);
      }

      if (questions.length < settings.numQuestions) {
        console.warn(`Requested ${settings.numQuestions} questions but only found/generated ${questions.length}.`);
      }

      const newQuiz: Quiz = {
        id: uuidv4(),
        settings,
        questions,
      };
      const progress: QuizProgress = {
        currentQuestionIndex: 0,
        answers: {},
        expiresAt: Date.now() + questions.length * 60_000,
      };
      setQuizProgress(progress);
      if (activeSessionKey && !saveQuizSession(activeSessionKey, newQuiz, progress)) {
        setError('Your exam is in progress, but this browser could not save it. Keep this tab open until you finish.');
      }
      setCurrentQuiz(newQuiz);
      setFlowState('playing');
    } catch (err: any) {
      console.error('Could not start quiz:', err);
      setError('We could not start your quiz. Check your selections and try again.');
      setFlowState('setup');
    }
  }, [activeSessionKey]);

  const handleSubmitQuiz = useCallback(async (answers: UserAnswer[]) => {
    if (!currentQuiz) return;
    if (activeSessionKey) {
      try { localStorage.removeItem(activeSessionKey); } catch { /* Results can still be shown without storage access. */ }
    }
    const correctAnswers = answers.filter(a => a.isCorrect).length;
    const score = Math.round((correctAnswers / currentQuiz.questions.length) * 100);

    const result: QuizResult = {
      score,
      answers,
      topicPerformance: [{
        // Adjust topicName based on quiz mode for better reporting
        topicName: currentQuiz.settings.mode === QuizMode.PAST_QUESTIONS
          ? currentQuiz.settings.selectedSubject!
          : currentQuiz.settings.mode === QuizMode.AI_GENERATED
            ? currentQuiz.settings.topic!.name
            : 'PDF Uploaded Content', // Default for PDF_UPLOAD
        correct: correctAnswers,
        total: currentQuiz.questions.length
      }]
    };

    setQuizResult(result);
    let subjectNameForDB: string;
    let examTypeForDB: string = "ai"; // Default for AI/PDF generated
    let modeForDB: string = 'ai_generated'; // Default for AI/PDF generated

    if (currentQuiz.settings.mode === QuizMode.PAST_QUESTIONS) {
      subjectNameForDB = currentQuiz.settings.selectedSubject!;
      examTypeForDB = normalizeExamType(currentQuiz.settings.selectedExamType!) ?? currentQuiz.settings.selectedExamType!.toLowerCase();
      modeForDB = 'past';
    } else if (currentQuiz.settings.mode === QuizMode.AI_GENERATED) {
      subjectNameForDB = currentQuiz.settings.topic!.name;
      examTypeForDB = 'ai';
    } else { // QuizMode.PDF_UPLOAD
      subjectNameForDB = `PDF-${currentQuiz.settings.pdfContentId?.substring(0, 8)}`; // Use a truncated ID
      modeForDB = 'pdf_upload';
    }

    try {
      const user = (await supabase.auth.getUser()).data.user;

if (!user) {
  throw new Error("User not authenticated");
}

// 1. Insert into quizzes table
const { data: quizData, error: quizError } = await supabase
  .from('quizzes')
  .insert({
    user_id: user.id,
    mode: modeForDB,
    subject: subjectNameForDB,
    exam: examTypeForDB,
    score: score,
    question_ids: [],
    total_questions: currentQuiz.questions.length,
    completed: true,
    time_limit_seconds: currentQuiz.settings.numQuestions * 60,
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString()
  })
  .select()
  .single(); // Use .single() to get one object instead of an array

if (quizError) throw quizError;

// Capturing the ID from the first insert
const newQuizId = quizData.id;

// 2. Insert into quiz_attempts table (Linking via quiz_id)
const { error: attemptError } = await supabase
  .from('quiz_attempts')
  .insert({
    quiz_id: newQuizId, // <--- Linked here
    user_id: user.id,
    mode: modeForDB,
    subject: subjectNameForDB,
    exam: examTypeForDB,
    score: score,
    questions: currentQuiz.questions,
    total_questions: currentQuiz.questions.length,
    completed: true,
    time_limit_seconds: currentQuiz.settings.numQuestions * 60,
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString()
  });

if (attemptError) throw attemptError;

// 3. Insert into quiz_results table (Linking via quiz_id)
const { error: resultError } = await supabase
  .from('quiz_results')
  .insert({
    quiz_id: newQuizId, // <--- Linked here
    user_id: user.id,
    score: result?.score,
    answers: result?.answers,
    topic_performance: result?.topicPerformance
  });

if (resultError) throw resultError;

setFlowState("results");
    }
    catch (err) {
      console.error('Could not save quiz results:', err);
      setError('Your results are shown, but could not be saved to your account.');
      setFlowState('results'); // Still show results, but indicate save failure
    }
  }, [activeSessionKey, currentQuiz]);

  const handleRestart = useCallback(() => {
    if (currentQuiz) {
      const progress: QuizProgress = {
        currentQuestionIndex: 0,
        answers: {},
        expiresAt: Date.now() + currentQuiz.questions.length * 60_000,
      };
      setQuizProgress(progress);
      if (activeSessionKey && !saveQuizSession(activeSessionKey, currentQuiz, progress)) {
        setError('Your exam is in progress, but this browser could not save it. Keep this tab open until you finish.');
      }
      setFlowState('playing');
    }
  }, [activeSessionKey, currentQuiz]);

  const handleNewQuiz = useCallback(() => {
    if (activeSessionKey) {
      try { localStorage.removeItem(activeSessionKey); } catch { /* Ignore unavailable storage. */ }
    }
    setCurrentQuiz(null);
    setQuizProgress(null);
    setQuizResult(null);
    setFlowState('setup');
  }, [activeSessionKey]);

  const handleBackToDashboard = () => {
    navigate({to: '/dashboard'});
  }

  const renderContent = () => {
    switch (flowState) {
      case 'restoring':
        return (
          <div className="flex flex-col items-center justify-center h-96">
            <LoaderIcon className="w-16 h-16 animate-spin text-[#172947]" />
            <p className="mt-4 text-xl text-gray-700">Restoring your quiz…</p>
          </div>
        );
      case 'setup':
        return <QuizSetup onStartQuiz={handleStartQuiz} />;
      case 'loading':
        return (
          <div className="flex flex-col items-center justify-center h-96">
            <LoaderIcon className="w-16 h-16 animate-spin text-[#172947]" />
            <p className="mt-4 text-xl text-gray-700">Preparing your questions…</p>
          </div>
        );
      case 'playing':
        return currentQuiz && quizProgress && <QuizPlayer quiz={currentQuiz} initialProgress={quizProgress} onProgressChange={handleProgressChange} onSubmit={handleSubmitQuiz} />;
      case 'results':
        return currentQuiz && quizResult && <QuizResults quiz={currentQuiz} result={quizResult} onRestart={handleRestart} onNewQuiz={handleNewQuiz} />;
      default:
        return <QuizSetup onStartQuiz={handleStartQuiz} />;
    }
  };

  useEffect(() => {
  if (quizId) {
    handleLoadHistory(quizId);
  }
}, [quizId]);
  return (
    <div className="ui-page quiz-flow-page min-h-screen">
      <div className={`study-main ${flowState === 'setup' ? '' : 'min-h-screen px-4 pb-12 pt-6 sm:px-7 lg:px-8 lg:pt-8'}`}>
      {flowState !== 'setup' && (
        <button onClick={handleBackToDashboard} className="mb-6 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-base font-semibold text-[#172947] hover:bg-[#EAF2FC] transition-colors">
          &larr; Back to Dashboard
        </button>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg relative mb-6" role="alert">
          <span className="block sm:inline">{error}</span>
        </div>
      )}
      {renderContent()}
      </div>
    </div>
  );
};

export default QuizFlowPage;
