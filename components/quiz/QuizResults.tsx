import React, { useEffect, useState } from 'react';
import { Analysis, Quiz, QuizResult, Recommendation } from '../../types';
import { getRecommendations, analyzeQuizResults } from '../../services/geminiService';
import { BookOpenIcon, VideoCameraIcon, ChartBarIcon, SparklesIcon } from './../icons/icons';
import Spinner from './Spinner';
import QuestionImage from './QuestionImage';

interface QuizResultsProps {
  quiz: Quiz;
  result: QuizResult;
  onRestart: () => void;
  onNewQuiz: () => void;
}

const ResultCard = ({ title, icon, children }: React.PropsWithChildren<{ title: string; icon: React.ReactNode }>) => (
  <section className="quiz-result-card rounded-2xl border border-[#E2EAF5] bg-white p-5 sm:p-6">
    <div className="mb-4 flex items-center gap-3">
      <span className="quiz-result-icon flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2FC] text-[#2E69BF]">{icon}</span>
      <h3 className="text-[17px] font-semibold text-[#172947]">{title}</h3>
    </div>
    {children}
  </section>
);

const QuizResults: React.FC<QuizResultsProps> = ({ quiz, result, onRestart, onNewQuiz }) => {
  const [recommendations, setRecommendations] = useState<Recommendation | null>(null);
  const [resultAnalysis, setResultAnalysis] = useState<Analysis | null>(null);
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let isActive = true;

    const fetchAnalysisAndRecommendations = async () => {
      setIsLoadingAnalysis(true);
      setError(null);
      setResultAnalysis(null);
      setRecommendations(null);

      const incorrectAnswers = result.answers
        .filter(answer => !answer.isCorrect)
        .flatMap(answer => {
          const question = quiz.questions.find(item => item.id === answer.questionId);
          if (!question) return [];
          return [{
            question: question.prompt,
            correctAnswer: question.choices[question.answer] || 'Answer unavailable',
            studentAnswer: question.choices[answer.answer] || 'Unanswered',
            explanation: question.explanation,
          }];
        });

      try {
        const analysis = await analyzeQuizResults(incorrectAnswers);
        if (!isActive) return;
        setResultAnalysis(analysis);

        if (analysis.weakTopics.length > 0) {
          const recs = await getRecommendations(analysis.weakTopics);
          if (isActive) setRecommendations(recs);
        }
      } catch {
        if (isActive) setError('We could not load study feedback right now. Try again in a moment.');
      } finally {
        if (isActive) setIsLoadingAnalysis(false);
      }
    };

    void fetchAnalysisAndRecommendations();
    return () => { isActive = false; };
  }, [quiz.questions, result, retryKey]);

  const correctCount = result.answers.filter(answer => answer.isCorrect).length;
  const totalCount = quiz.questions.length;
  const subject = quiz.settings.mode === 'Past Questions' ? quiz.settings.selectedSubject : 'Practice session';

  return (
    <div className="quiz-results mx-auto w-full max-w-5xl space-y-4">
      <section className="ui-panel ui-enter overflow-hidden">
        <div className="grid gap-6 p-5 sm:p-7 md:grid-cols-[1fr_auto] md:items-center md:p-8">
          <div>
            <h2 className="text-[25px] font-semibold leading-tight text-[#172947] sm:text-[30px]">Nice work finishing this set.</h2>
            <p className="mt-2 text-[16px] text-[#60718B]">{subject} · {correctCount} of {totalCount} correct</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={onRestart} className="min-h-11 rounded-xl border border-[#D9E4F1] px-4 text-[15px] font-semibold text-[#172947] transition hover:bg-[#F4F7FC]">Try this set again</button>
              <button type="button" onClick={onNewQuiz} className="min-h-11 rounded-xl bg-[#2E69BF] px-4 text-[15px] font-bold text-white transition hover:bg-[#1E4E90]">Choose another quiz</button>
            </div>
          </div>
          <div className="quiz-results-score flex items-center gap-4 rounded-2xl bg-[#F4F7FC] p-4 sm:px-6 sm:py-5">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" role="img" aria-label={`${result.score} percent score`}>
                <circle cx="50" cy="50" r="42" fill="none" stroke="#E4E1DB" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="#278064" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${Math.min(100, Math.max(0, result.score)) * 2.64} 264`} />
              </svg>
              <span className="text-[25px] font-bold tabular-nums text-[#172947]">{result.score}%</span>
            </div>
            <div>
              <p className="text-[15px] font-semibold text-[#172947]">Your score</p>
              <p className="mt-1 max-w-[180px] text-[14px] leading-5 text-[#60718B]">Each question you review is another chance to learn.</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <ResultCard title="How you did" icon={<ChartBarIcon className="h-5 w-5" />}>
          {isLoadingAnalysis && <div className="flex min-h-32 items-center justify-center"><Spinner /></div>}
          {!isLoadingAnalysis && resultAnalysis && <div className="space-y-4 text-[15px] leading-6 text-[#5E5A64]">
            <p>{resultAnalysis.summary}</p>
            {resultAnalysis.weakTopics.length > 0 && <div>
              <h4 className="mb-2 font-semibold text-[#172947]">Topics to practise</h4>
              <div className="flex flex-wrap gap-2">{resultAnalysis.weakTopics.map(topic => <span key={topic} className="rounded-lg bg-[#E8F4EE] px-3 py-1.5 text-[14px] font-medium text-[#235D47]">{topic}</span>)}</div>
            </div>}
          </div>}
          {error && <p role="alert" className="text-[15px] leading-6 text-[#9E3B32]">{error}</p>}
          {error && <button type="button" onClick={() => setRetryKey(value => value + 1)} className="mt-3 text-[14px] font-semibold text-[#2E69BF] hover:underline">Try again</button>}
        </ResultCard>

        <ResultCard title="Ideas for your next study session" icon={<SparklesIcon className="h-5 w-5" />}>
          {isLoadingAnalysis && <div className="flex min-h-32 items-center justify-center"><Spinner /></div>}
          {!isLoadingAnalysis && recommendations && <div className="space-y-5 text-[15px]">
            {recommendations.videos?.length > 0 && <div>
              <h4 className="mb-2 flex items-center gap-2 font-semibold text-[#172947]"><VideoCameraIcon className="h-4 w-4 text-[#2E69BF]" />Videos to explore</h4>
              <ul className="space-y-2">{recommendations.videos.map((video, index) => <li key={`${video.url}-${index}`}><a href={video.url} target="_blank" rel="noopener noreferrer" className="font-medium leading-5 text-[#2E69BF] hover:underline">{video.title}</a></li>)}</ul>
            </div>}
            {recommendations.books?.length > 0 && <div>
              <h4 className="mb-2 flex items-center gap-2 font-semibold text-[#172947]"><BookOpenIcon className="h-4 w-4 text-[#2E69BF]" />Books to explore</h4>
              <ul className="space-y-2 text-[#5E5A64]">{recommendations.books.map((book, index) => <li key={`${book.title}-${index}`}><strong className="text-[#172947]">{book.title}</strong> by {book.author}</li>)}</ul>
            </div>}
            {!recommendations.videos?.length && !recommendations.books?.length && <p className="text-[15px] leading-6 text-[#60718B]">No extra resources this time. Review your answers below and try another set when you’re ready.</p>}
          </div>}
          {!isLoadingAnalysis && !recommendations && resultAnalysis && resultAnalysis.weakTopics.length === 0 && <p className="text-[15px] leading-6 text-[#60718B]">You got every question right. Keep practising with another set when you’re ready.</p>}
          {error && !recommendations && <p className="text-[15px] leading-6 text-[#60718B]">Study resources are unavailable at the moment.</p>}
        </ResultCard>
      </div>

      <section className="rounded-2xl border border-[#E2EAF5] bg-white p-5 sm:p-6">
        <div className="mb-5">
          <h3 className="text-[20px] font-semibold text-[#172947]">Review your questions</h3>
        </div>
        <div className="space-y-3">
          {quiz.questions.map((question, index) => {
            const userAnswer = result.answers.find(answer => answer.questionId === question.id);
            const isCorrect = Boolean(userAnswer?.isCorrect);
            const selectedChoice = userAnswer && userAnswer.answer >= 0 ? question.choices[userAnswer.answer] : null;
            const correctChoice = question.choices[question.answer];
            return (
              <details key={question.id} className="group rounded-2xl border border-[#E2EAF5] bg-white transition-colors open:bg-[#F2F8F4]">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold ${isCorrect ? 'bg-[#E7F4EC] text-[#267348]' : 'bg-[#FFF0EE] text-[#B64235]'}`}>{isCorrect ? '✓' : '!'}</span>
                  <span className="min-w-0 flex-1 whitespace-pre-line text-[16px] font-semibold leading-6 text-[#172947]">{index + 1}. {question.prompt}</span>
                  <span className="ml-2 text-[13px] font-semibold text-[#60718B]">{isCorrect ? 'Correct' : 'Review'}</span>
                  <span aria-hidden="true" className="text-[#96929A] transition-transform group-open:rotate-180">⌄</span>
                </summary>
                <div className="border-t border-[#E2EAF5] px-4 py-4 sm:pl-[60px]">
                  <QuestionImage src={question.imageUrl ?? question.image} alt="Question illustration" compact />
                  <div className="space-y-2 text-[15px] leading-6">
                    <p className={isCorrect ? 'text-[#267348]' : 'text-[#B64235]'}>Your answer: <strong>{selectedChoice || 'Not answered'}</strong></p>
                    {!isCorrect && <p className="text-[#267348]">Correct answer: <strong>{correctChoice}</strong></p>}
                    {question.explanation && <p className="whitespace-pre-line border-t border-[#E2EAF5] pt-3 text-[#60718B]">{question.explanation}</p>}
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default QuizResults;
