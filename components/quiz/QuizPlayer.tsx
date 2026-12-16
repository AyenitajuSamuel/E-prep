import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Quiz, QuizProgress, UserAnswer } from '../../types';
import QuestionImage from './QuestionImage';

interface QuizPlayerProps {
  quiz: Quiz;
  initialProgress: QuizProgress;
  onSubmit: (answers: UserAnswer[]) => void;
  onProgressChange: (progress: QuizProgress) => void;
}

const QuizPlayer: React.FC<QuizPlayerProps> = ({ quiz, initialProgress, onSubmit, onProgressChange }) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(initialProgress.currentQuestionIndex);
  const [userAnswers, setUserAnswers] = useState<Map<string, number>>(() => new Map(Object.entries(initialProgress.answers)));
  const [timeLeft, setTimeLeft] = useState(() => Math.max(0, Math.ceil((initialProgress.expiresAt - Date.now()) / 1000)));
  const answerRef = useRef(userAnswers);
  const submittedRef = useRef(false);
  answerRef.current = userAnswers;

  const handleSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const finalAnswers: UserAnswer[] = quiz.questions
      .filter(question => Array.isArray(question.choices) && question.choices.length > 0)
      .map(question => {
        const answer = answerRef.current.get(question.id);
        return {
          questionId: question.id,
          question: question.prompt,
          answer: answer ?? -1,
          isCorrect: answer !== undefined && answer === question.answer,
        };
      });
    onSubmit(finalAnswers);
  }, [onSubmit, quiz.questions]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft(Math.max(0, Math.ceil((initialProgress.expiresAt - Date.now()) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [initialProgress.expiresAt]);

  useEffect(() => {
    onProgressChange({
      currentQuestionIndex,
      answers: Object.fromEntries(userAnswers),
      expiresAt: initialProgress.expiresAt,
    });
  }, [currentQuestionIndex, userAnswers, initialProgress.expiresAt, onProgressChange]);

  useEffect(() => {
    if (timeLeft === 0) handleSubmit();
  }, [timeLeft, handleSubmit]);

  const currentQuestion = quiz.questions[currentQuestionIndex];
  const sourceImage = currentQuestion.imageUrl ?? currentQuestion.image;
  const selectedAnswer = userAnswers.get(currentQuestion.id);
  const answeredCount = userAnswers.size;
  const progress = ((currentQuestionIndex + 1) / quiz.questions.length) * 100;
  const isLastQuestion = currentQuestionIndex === quiz.questions.length - 1;

  useEffect(() => {
    const nextImage = quiz.questions[currentQuestionIndex + 1]?.imageUrl ?? quiz.questions[currentQuestionIndex + 1]?.image;
    if (!nextImage) return;
    const preloadedImage = new Image();
    preloadedImage.decoding = 'async';
    preloadedImage.src = nextImage;
  }, [currentQuestionIndex, quiz.questions]);

  const handleAnswerSelect = (choiceIndex: number) => {
    setUserAnswers(previous => new Map(previous).set(currentQuestion.id, choiceIndex));
  };

  const goToQuestion = (index: number) => {
    setCurrentQuestionIndex(index);
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <section className="mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-[#E2EAF5] bg-white shadow-[0_12px_36px_rgba(35,42,56,0.06)]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2EAF5] px-5 py-4 sm:px-7">
        <div>
          <p className="text-[13px] font-bold uppercase tracking-[.13em] text-[#785214]">{quiz.settings.mode}</p>
          <h2 className="mt-1 text-[17px] font-semibold text-[#172947]">
            {quiz.settings.mode === 'Past Questions' ? quiz.settings.selectedSubject : 'Practice session'}
          </h2>
        </div>
        <div className={`rounded-xl px-3 py-2 text-right ${timeLeft < 60 ? 'bg-[#FFF0EE] text-[#B64235]' : 'bg-[#F4F7FC] text-[#172947]'}`} aria-live="polite">
          <div className="font-mono text-[18px] font-bold tabular-nums">{formatTime(timeLeft)}</div>
          <div className="text-[12px] font-semibold">Time left</div>
        </div>
      </header>

      <div className="h-1.5 bg-[#FFF0D1]" aria-hidden="true">
        <div className="h-full bg-[#E1A12D] transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_220px]">
        <main className="min-w-0 px-5 py-6 sm:px-7 sm:py-8">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold text-[#60718B]">Question {currentQuestionIndex + 1} of {quiz.questions.length}</p>
              <p className="mt-1 text-[13px] text-[#96929A]">Choose the best answer.</p>
            </div>
            <span className="rounded-lg bg-[#E8F4EE] px-3 py-1.5 text-[13px] font-semibold text-[#235D47]">{answeredCount} answered</span>
          </div>

          <h3 className="max-w-3xl whitespace-pre-line break-words text-[21px] font-semibold leading-[1.55] text-[#172947] sm:text-[25px]">{currentQuestion.prompt}</h3>

          <QuestionImage key={currentQuestion.id} src={sourceImage} loading="eager" />

          <div className="mt-7 space-y-3" role="group" aria-label="Answer choices">
            {currentQuestion.choices.map((choice, index) => {
              const chosen = selectedAnswer === index;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleAnswerSelect(index)}
                  aria-pressed={chosen}
                  className={`ui-choice flex min-h-[62px] w-full items-start gap-3 rounded-2xl border px-4 py-3.5 text-left text-[16px] leading-7 ${chosen ? 'border-[#D39A32] bg-[#FFF4DF] text-[#785214] shadow-[0_0_0_1px_#D39A32]' : 'border-[#E2EAF5] bg-white text-[#172947] hover:border-[#B7CCE8] hover:bg-[#F7FAFF]'}`}
                >
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[14px] font-bold ${chosen ? 'bg-[#F3B13F] text-[#172947]' : 'bg-[#EDF3FA] text-[#60718B]'}`}>{String.fromCharCode(65 + index)}</span>
                  <span className="min-w-0 whitespace-pre-line break-words">{choice}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#E8EFF8] pt-5">
            <button type="button" onClick={() => goToQuestion(Math.max(0, currentQuestionIndex - 1))} disabled={currentQuestionIndex === 0} className="min-h-11 rounded-xl border border-[#E2EAF5] px-4 text-[15px] font-semibold text-[#3A516F] transition hover:bg-[#F4F7FC] disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
            {isLastQuestion ? (
              <button type="button" onClick={handleSubmit} className="min-h-11 rounded-xl bg-[#2E69BF] px-5 text-[15px] font-bold text-white transition hover:bg-[#1E4E90]">Finish quiz</button>
            ) : (
              <button type="button" onClick={() => goToQuestion(currentQuestionIndex + 1)} className="min-h-11 rounded-xl bg-[#2E69BF] px-5 text-[15px] font-bold text-white transition hover:bg-[#1E4E90]">Next question</button>
            )}
          </div>
        </main>

        <aside className="border-t border-[#DCEBE2] bg-[#F5FAF6] px-5 py-5 lg:border-l lg:border-t-0">
          <p className="text-[13px] font-bold uppercase tracking-[.12em] text-[#60718B]">Questions</p>
          <div className="mt-3 grid grid-cols-6 gap-2 lg:grid-cols-4">
            {quiz.questions.map((question, index) => {
              const isAnswered = userAnswers.has(question.id);
              const isCurrent = index === currentQuestionIndex;
              return (
                <button
                  key={question.id}
                  type="button"
                  onClick={() => goToQuestion(index)}
                  aria-label={`Go to question ${index + 1}${isAnswered ? ', answered' : ', not answered'}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`aspect-square rounded-lg text-[14px] font-bold transition ${isCurrent ? 'bg-[#F3B13F] text-[#172947]' : isAnswered ? 'bg-[#E0EEE5] text-[#235D47]' : 'border border-[#E2EAF5] bg-white text-[#60718B] hover:border-[#B7CCE8]'}`}
                >{index + 1}</button>
              );
            })}
          </div>
          <div className="mt-5 space-y-2 text-[13px] text-[#60718B]">
            <p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-[#F3B13F]" />Current question</p>
            <p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-[#E0EEE5]" />Answered</p>
            <p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm border border-[#DAD7D1] bg-white" />Not answered</p>
          </div>
          <p className="mt-6 border-t border-[#E2EAF5] pt-4 text-[13px] leading-5 text-[#60718B]">You can move between questions before finishing.</p>
        </aside>
      </div>
    </section>
  );
};

export default QuizPlayer;
