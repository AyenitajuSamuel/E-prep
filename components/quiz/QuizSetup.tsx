import React, { useState, useEffect, useCallback } from 'react';
import { QuizMode, Topic, QuizSettings } from '../../types';
import { fetchTopics, fetchQuizData } from '../../services/apiService'; // Assuming this fetches general topics
import Card from '../ui/Card';
import Button from '../ui/Button';
import BrainCircuitIcon from '../icons/BrainCircuitIcon';
import BookOpenIcon from '../icons/BookOpenIcon';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { v4 as uuidv4 } from 'uuid';
import { FadeInFromBottom } from '../FadeInFromBottom';
import { authApi } from '@/services/authApi';
import { normalizeExamType } from '@/services/billingService';
import ExamLogo, { examOptions } from '@/components/ExamLogo';

interface QuizSetupProps {
  onStartQuiz: (settings: QuizSettings) => void;
}

const QuizSetup: React.FC<QuizSetupProps> = ({ onStartQuiz }) => {
  type QuizAccess = {
    membership: { active: boolean; paidActive: boolean; trialActive: boolean; trialEligible: boolean; trialEndsAt: string | null; activeExams: Record<string, string> };
  };
  const [mode, setMode] = useState<QuizMode>(QuizMode.PAST_QUESTIONS);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [quizzData, setQuizData] = useState<any[]>([]);
  const [numQuestions, setNumQuestions] = useState<number>(10); // Default to 10 questions
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUploadingPdf, setIsUploadingPdf] = useState<boolean>(false);
  const [pdfExtractedText, setExtractedPdfText] = useState<string>(''); // New state to hold extracted PDF text
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [pdfMessage, setPdfMessage] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [formError, setFormError] = useState('');
  const [topicsError, setTopicsError] = useState('');
  const [pdfContentId, setPdfContentId] = useState<string | null>(null); // To store identifier for PDF content
  const quizId = uuidv4();

  const [selectedExamType, setSelectedExamType] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [availableYears, setAvailableYears] = useState<number[]>([]); // Changed to number[] to match quizData
  const [access, setAccess] = useState<QuizAccess | null>(null);
  const [billingLoading, setBillingLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const hasOtherFeatureAccess = Boolean(access?.membership.paidActive || access?.membership.trialActive);

  const uniqueExamTypes = [
    ...new Set(quizzData?.flatMap((item) => item.examType) || [])
  ];
  const selectedExamKey = selectedExamType.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const selectedExamLogo = examOptions.find(exam => exam.label.toLowerCase() === selectedExamType.trim().toLowerCase())
    ?? examOptions.find(exam => exam.id.replace(/-/g, '_') === selectedExamKey || (exam.id === 'jamb' && selectedExamKey === 'utme'));

  const loadExamCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      await fetchQuizData(setQuizData);
    } catch (error) {
      setQuizData([]);
      setCatalogError(error instanceof Error ? error.message : 'Could not load exam options. Please try again.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadExamCatalog();
  }, [loadExamCatalog]);

  useEffect(() => {
    let active = true;
    authApi<QuizAccess>('/api/quiz/access')
      .then(result => { if (active) setAccess(result); })
      .catch(error => console.error('Could not load billing access:', error))
      .finally(() => { if (active) setBillingLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!quizzData) return;

    const filteredItems = quizzData.filter(item =>
      item.examType === selectedExamType
    );

    const subjectsForExam = filteredItems.map(item => item.subject);
    setAvailableSubjects(subjectsForExam);
    let activeSubject = selectedSubject;

    if (selectedSubject && !subjectsForExam.includes(selectedSubject)) {
      setSelectedSubject('');
      setSelectedYear('');
      setAvailableYears([]);
      activeSubject = '';
    }

    if (activeSubject && selectedExamType) {
      const subjectDetails = filteredItems.find(item =>
        item.subject === activeSubject
      );

      if (subjectDetails) {
        const isSampleExam = selectedExamType.trim().toLowerCase() === 'common entrance';
        setAvailableYears([...subjectDetails.years].sort((left, right) => (
          isSampleExam ? left - right : right - left
        )));
        if (selectedYear && !subjectDetails.years.includes(parseInt(selectedYear))) {
          setSelectedYear('');
        }
      }
    } else {
      setAvailableYears([]);
    }

  }, [selectedExamType, selectedSubject, quizzData]);

  const handleExamTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedExamType(e.target.value);
    setSelectedSubject('');
    setSelectedYear('');
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedYear(e.target.value);
  };

  useEffect(() => {
      const loadTopics = async () => {
        setIsLoading(true);
        setTopicsError('');
        try {
        const fetchedTopics = await fetchTopics();
        setTopics(fetchedTopics);
        if (fetchedTopics.length > 0) {
          // Only set default if no topic is already selected
          if (!selectedTopic) {
            setSelectedTopic(fetchedTopics[0].id);
          }
        }
      } catch (error) {
        console.error("Failed to fetch topics:", error);
        setTopicsError('Study topics are temporarily unavailable. Please try again later.');
      } finally {
        setIsLoading(false);
      }
    };
    loadTopics();
  }, [selectedTopic]);

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setPdfError('Choose a PDF file to continue.');
      setPdfMessage('');
      return;
    }

    setIsUploadingPdf(true);
    setUploadedFileName(file.name);
    setPdfContentId(null);
    setExtractedPdfText('');
    setPdfError('');
    setPdfMessage('Uploading and preparing your PDF…');
    setFormError('');

    try {
      const formData = new FormData();
      formData.append('pdf', file);

      const uploadResponse = await fetch('https://e-prep-server.onrender.com/api/upload-pdf', {
        method: 'POST',
        body: formData,
      });

      const uploadData = await uploadResponse.json().catch(() => null);
      const contentId = uploadData?.contentId;
      if (!uploadResponse.ok || typeof contentId !== 'string' || !contentId) throw new Error('upload');

      const textResponse = await fetch(`https://e-prep-server.onrender.com/api/get-pdf-content/${contentId}`);
      const textData = await textResponse.json().catch(() => null);
      if (!textResponse.ok || typeof textData?.pdfText !== 'string' || !textData.pdfText.trim()) throw new Error('extract');
      setExtractedPdfText(textData.pdfText);
      setPdfContentId(contentId);
      setPdfMessage('Your PDF is ready. Choose the number of questions, then start your quiz.');

    } catch (error) {
      console.error('Could not prepare the uploaded PDF:', error);
      setUploadedFileName(null);
      setPdfContentId(null);
      setExtractedPdfText('');
      setPdfMessage('');
      setPdfError('We could not prepare this PDF. Check that it is readable and try again.');
    } finally {
      setIsUploadingPdf(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!access) {
      setFormError('We could not check your study access. Please refresh the page and try again.');
      return;
    }
    if (!access.membership.active || (mode !== QuizMode.PAST_QUESTIONS && !hasOtherFeatureAccess)) {
      window.location.assign('/subscription');
      return;
    }

    if (mode === QuizMode.PAST_QUESTIONS) {
      if (!selectedExamType || !selectedSubject || !selectedYear || !numQuestions) {
        setFormError('Choose an exam, subject, year, and number of questions to continue.');
        return;
      }
      const examId = normalizeExamType(selectedExamType);
      if (!examId || !access.membership.activeExams[examId]) {
        window.location.assign(`/subscription?exam=${encodeURIComponent(examId ?? selectedExamType)}`);
        return;
      }
      onStartQuiz({ id: quizId, selectedExamType, selectedSubject, selectedYear, mode, numQuestions });
    } else if (mode === QuizMode.AI_GENERATED) {
      if (!selectedTopic || !numQuestions) {
        setFormError('Choose a topic and number of questions to continue.');
        return;
      }
      const topic = topics.find(t => t.id === selectedTopic);
      if (topic) {
        onStartQuiz({ id: quizId, mode, topic, numQuestions });
      } else {
        setFormError('Choose a study topic to continue.');
      }
    } else if (mode === QuizMode.PDF_UPLOAD) {
      if (!pdfContentId || !numQuestions) {
        setFormError('Upload a PDF and choose the number of questions to continue.');
        return;
      }

      onStartQuiz({ id: quizId, mode, numQuestions, pdfContentId, pdfExtractedText });
    }
  };

  interface ModeButtonProps {
    value: QuizMode;
    icon: React.ReactNode;
    label: string;
  }
  const ModeButton: React.FC<ModeButtonProps & { disabled?: boolean }> = ({ value, icon, label, disabled = false }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        setMode(value);
        setFormError('');
        // Reset PDF state when switching modes
        if (value !== QuizMode.PDF_UPLOAD) {
          setUploadedFileName(null);
          setPdfContentId(null);
          setPdfMessage('');
          setPdfError('');
        }
      }}
      aria-pressed={mode === value}
      className={`quiz-source-option${mode === value ? ' is-selected' : ''}`}
    >
      <span className="quiz-source-option-icon">{icon}</span>
      <span className="quiz-source-option-label">{label}</span>
      <span className="quiz-source-option-indicator" aria-hidden="true" />
    </button>
  );

  return (
    <div className='quiz-setup-shell min-h-screen bg-[#F4F7FC] text-[#172947]'>
      <div className='min-h-screen px-4 pb-10 pt-6 sm:px-7 lg:px-8 lg:pt-8'>
        <div className='mx-auto w-full max-w-[1080px]'>
          <header className="mb-5 flex items-end justify-between gap-3">
            <div><h1 className="text-[28px] font-semibold leading-tight text-[#172947] sm:text-[32px]">Choose what to work on</h1><p className="mt-1 text-[16px] text-[#60718B]">Pick a source, then set up your questions.</p></div>
          </header>
          <div className="grid items-start gap-3 lg:grid-cols-[1.5fr_.65fr]">
            <FadeInFromBottom>
              <Card className="w-full h-fit rounded-2xl border border-[#E2EAF5] p-4 shadow-none sm:p-6">

                {!billingLoading && access?.membership.trialActive && (
                  <div className="mb-4 rounded-xl border border-[#EAF2FC] bg-[#EAF2FC] p-3 text-[16px] leading-5 text-[#574F65]">
                    Your three-day trial is available until {new Date(access.membership.trialEndsAt!).toLocaleString()}. AI and PDF quizzes are included; AI Tutor and past questions need a paid exam plan.
                  </div>
                )}
                {!billingLoading && access && !access.membership.active && (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[16px] leading-5 text-amber-900">
                    Your trial has ended. Choose an exam plan to continue using study tools.
                    <a href="/subscription" className="ml-2 font-semibold underline">See plans</a>
                  </div>
                )}
                {!billingLoading && !access && <p role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[15px] text-amber-900">We could not check your study access. Refresh the page and try again.</p>}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <p id="quiz-source-label" className="mb-2.5 block text-[15px] font-semibold text-[#172947]">Choose your question source</p>
                    <div className="quiz-source-options" role="group" aria-labelledby="quiz-source-label">
                      <ModeButton value={QuizMode.PAST_QUESTIONS} icon={<BookOpenIcon className="h-4 w-4" />} label="Past questions" />
                      <ModeButton value={QuizMode.AI_GENERATED} icon={<BrainCircuitIcon className="h-4 w-4" />} label="Build from a topic" disabled={billingLoading || !hasOtherFeatureAccess} />
                      <ModeButton value={QuizMode.PDF_UPLOAD} icon={<CloudUploadIcon sx={{ fontSize: 17 }} />} label="Use a PDF" disabled={billingLoading || !hasOtherFeatureAccess} />
                    </div>
                  </div>

                  {mode === QuizMode.PAST_QUESTIONS && (
                    <div className="space-y-3">
                      <div>
                        <label htmlFor="examType" className="mb-1.5 block text-[16px] font-semibold text-[#172947]">2. Choose an Exam Type</label>
                        {catalogLoading && <p className="mb-2 rounded-xl bg-[#F2F5FC] px-3 py-2.5 text-[15px] text-[#5C6680]" role="status">Loading exam options…</p>}
                        {!catalogLoading && catalogError && <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0D9D5] bg-[#FFF8F7] px-3 py-2.5 text-[15px] text-[#8C3D34]" role="alert"><span>{catalogError}</span><button type="button" onClick={() => void loadExamCatalog()} className="rounded-lg px-2 py-1 font-bold text-[#8C3D34] underline underline-offset-2">Try again</button></div>}
                        {!catalogLoading && !catalogError && uniqueExamTypes.length === 0 && <p className="mb-2 rounded-xl border border-[#E2EAF5] bg-[#FAF9F7] px-3 py-2.5 text-[15px] text-[#60718B]" role="status">No exam options are available right now.</p>}
                        <select
                          id="examType"
                          value={selectedExamType}
                          onChange={handleExamTypeChange}
                          disabled={catalogLoading || uniqueExamTypes.length === 0}
                          aria-busy={catalogLoading}
                          className="w-full rounded-xl border border-[#E2EAF5] bg-white px-3 py-2.5 text-[16px] text-slate-800 outline-none focus:border-[#2E69BF] focus:ring-2 focus:ring-[#EAF2FC]"
                        >
                          <option value="" disabled>{catalogLoading ? 'Loading exam types…' : 'Select Exam Type'}</option>

                          {uniqueExamTypes.map((type) => {
                            const examId = normalizeExamType(type);
                            const unlocked = Boolean(examId && access?.membership.activeExams[examId]);
                            return <option key={type} value={type}>{type}{unlocked ? '' : ' · plan needed'}</option>;
                          })}
                        </select>
                        {selectedExamLogo && <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#D6E9DC] bg-[#F0F7F2] px-3 py-2"><ExamLogo exam={selectedExamLogo} /><span className="text-[14px] font-semibold text-[#285D48]">{selectedExamLogo.label} practice</span></div>}
                        <p className="mt-1.5 text-[16px] text-slate-500">
                          Past questions require an active plan for the selected exam. <a href="/subscription" className="text-[#172947] underline">View exam plans</a>.
                        </p>
                      </div>

                      <div>
                        <label htmlFor="subject" className="mb-1.5 block text-[16px] font-semibold text-[#172947]">3. Choose a Subject</label>
                        <select
                          className="w-full rounded-xl border border-[#E2EAF5] bg-white px-3 py-2.5 text-[16px] text-slate-800 outline-none focus:border-[#2E69BF] focus:ring-2 focus:ring-[#EAF2FC]"
                          value={selectedSubject}
                          onChange={(e) => setSelectedSubject(e.target.value)}
                          disabled={!selectedExamType} // Disable if no exam type is selected
                        >
                          <option value="">Select Subject</option>

                          {availableSubjects.map((subjectName) => (
                            <option key={subjectName} value={subjectName}>
                              {subjectName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="year" className="mb-1.5 block text-[16px] font-semibold text-[#172947]">{selectedExamType === "Common Entrance"? "4. Choose a Sample": "4. Choose a Year"}</label>
                        <select
                          id="year"
                          value={selectedYear}
                          onChange={handleYearChange}
                          className="w-full rounded-xl border border-[#E2EAF5] bg-white px-3 py-2.5 text-[16px] text-slate-800 outline-none focus:border-[#2E69BF] focus:ring-2 focus:ring-[#EAF2FC]"
                        >
                          <option value="" disabled>{selectedExamType === "Common Entrance"? "Select Sample": "Select Year"}</option>
                          {availableYears.length > 0 ? (
                            availableYears.map((year) => (
                              <option key={year} value={year}>{selectedExamType === "Common Entrance"? `Sample `+year: year}</option>
                            ))
                          ) : (
                            <option value="" disabled> {selectedExamType === "Common Entrance"? "Select a sample first": "Select a subject first"}</option>
                          )}
                        </select>
                      </div>
                    </div>
                  )}

                  {mode === QuizMode.AI_GENERATED && (
                    <div>
                    <label htmlFor="topic" className="mb-1.5 block text-[16px] font-semibold text-[#172947]">2. Choose a Subject/Topic</label>
                      {isLoading ? (
                        <div className="w-full h-12 bg-gray-200 rounded-lg animate-pulse"></div>
                      ) : (
                        <select
                          id="topic"
                          value={selectedTopic}
                          onChange={(e) => setSelectedTopic(e.target.value)}
                          className="w-full p-3 bg-white text-slate-800 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#EAF2FC] focus:border-[#2E69BF] outline-none"
                        >
                          {topics.map(topic => (
                            <option key={topic.id} value={topic.id}>{topic.name}</option>
                          ))}
                        </select>
                      )}
                      {!isLoading && topicsError && (
                        <p className="mt-2 text-base text-red-600" role="alert">{topicsError}</p>
                      )}
                      {!isLoading && !topicsError && topics.length === 0 && (
                        <p className="mt-2 text-base text-slate-600">No study topics are available right now.</p>
                      )}
                    </div>
                  )}

                  {mode === QuizMode.PDF_UPLOAD && (
                    <div>
                    <label htmlFor="pdfUpload" className="mb-1.5 block text-[16px] font-semibold text-[#172947]">2. Upload your PDF</label>
                      <input
                        type="file"
                        id="pdfUpload"
                        accept=".pdf"
                        onChange={handlePdfUpload}
                        disabled={isUploadingPdf}
                        className="w-full p-3 bg-white text-slate-700 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#EAF2FC] focus:border-[#2E69BF] outline-none file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-base file:font-semibold file:bg-[#2E69BF] file:text-white hover:file:bg-[#1E4E90]"
                      />
                      {isUploadingPdf && <p className="mt-2 text-base text-slate-600" role="status">Preparing “{uploadedFileName}”…</p>}
                      {!isUploadingPdf && pdfMessage && <p className="mt-2 text-base text-emerald-700" role="status">{pdfMessage}</p>}
                      {pdfError && <p className="mt-2 text-base text-red-600" role="alert">{pdfError}</p>}
                    </div>
                  )}

                  {/* Number of Questions slider - now for all modes */}
                  <div className={`${mode === QuizMode.PAST_QUESTIONS && "hidden"}`}>
                    <label htmlFor="numQuestions" className="mb-2 block text-[16px] font-semibold text-[#172947]">Number of Questions: <span className="text-[#172947] font-bold">{numQuestions}</span></label>
                    <input
                      type="range"
                      id="numQuestions"
                      min="1"
                      max="30"
                      step="1"
                      value={numQuestions}
                      onChange={(e) => setNumQuestions(parseInt(e.target.value, 10))}
                      className="w-full h-2 bg-gray-400 rounded-lg appearance-none cursor-pointer accent-[#2E69BF]"
                    />
                  </div>

                  {formError && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[15px] text-amber-900">{formError}</p>}

                  <Button
                    type="submit"
                    className="w-full !rounded-xl !py-3 text-[16px]"
                    disabled={
                      isLoading ||
                      billingLoading ||
                      ((mode === QuizMode.AI_GENERATED || mode === QuizMode.PDF_UPLOAD) && !hasOtherFeatureAccess) ||
                      isUploadingPdf ||
                      (mode === QuizMode.PDF_UPLOAD && !pdfContentId) || // Must have PDF uploaded for PDF mode
                      (mode === QuizMode.PAST_QUESTIONS && (!selectedExamType || !selectedSubject || !selectedYear)) || // Must have selections for Past Questions
                      (mode === QuizMode.AI_GENERATED && !selectedTopic) // Must have a topic for AI Generated
                    }
                  >
                    Start Quiz
                  </Button>
                </form>
              </Card>
            </FadeInFromBottom>
            <aside className="hidden lg:block">
              <div className="quiz-setup-summary sticky top-24 rounded-2xl border border-[#E2EAF5] bg-white p-5">
                <p className="text-[13px] font-bold uppercase tracking-[.14em] text-[#2E69BF]">Your setup</p>
                <h2 className="mt-2 text-[19px] font-semibold leading-tight text-[#172947]">Ready when you are.</h2>
                <p className="mt-2 text-[15px] leading-5 text-[#60718B]">Answer one question at a time and review your score at the end.</p>
                <div className="mt-4 divide-y divide-[#E2EAF5] border-y border-[#E2EAF5] text-[14px]">
                  <div className="flex justify-between gap-3 py-2.5"><span className="text-[#60718B]">Source</span><span className="text-right font-semibold text-[#172947]">{mode === QuizMode.PAST_QUESTIONS ? 'Past questions' : mode === QuizMode.AI_GENERATED ? 'Topic quiz' : 'Uploaded PDF'}</span></div>
                  {mode === QuizMode.PAST_QUESTIONS ? <>
                    <div className="flex justify-between gap-3 py-2.5"><span className="text-[#60718B]">Exam</span><span className="text-right font-semibold text-[#172947]">{selectedExamType || 'Choose an exam'}</span></div>
                    <div className="flex justify-between gap-3 py-2.5"><span className="text-[#60718B]">Subject</span><span className="text-right font-semibold text-[#172947]">{selectedSubject || 'Choose a subject'}</span></div>
                    <div className="flex justify-between gap-3 py-2.5"><span className="text-[#60718B]">Year</span><span className="text-right font-semibold text-[#172947]">{selectedYear || 'Choose a year'}</span></div>
                  </> : <div className="flex justify-between gap-3 py-2.5"><span className="text-[#60718B]">Questions</span><span className="font-semibold text-[#172947]">{numQuestions}</span></div>}
                </div>
              </div>
            </aside>
          </div>
          </div>
        </div>

      </div>
  );
};

export default QuizSetup;
