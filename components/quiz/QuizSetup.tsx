import React, { useState, useEffect } from 'react';
import { QuizMode, Topic, QuizSettings } from '../../types';
import { fetchTopics, fetchQuizData, type QuizCatalogItem } from '../../services/apiService';
import { authApi } from '../../services/authApi';
import Card from '../ui/Card';
import Button from '../ui/Button';
import BrainCircuitIcon from '../icons/BrainCircuitIcon';
import BookOpenIcon from '../icons/BookOpenIcon';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { v4 as uuidv4 } from 'uuid';
import Sidebar from '../Sidebar';
import { FadeInFromBottom } from '../FadeInFromBottom';

interface QuizSetupProps {
  onStartQuiz: (settings: QuizSettings) => void;
}

const examTypes = ['JAMB', 'WAEC', 'Common Entrance', 'Junior WAEC', 'NECO'] as const;

const QuizSetup: React.FC<QuizSetupProps> = ({ onStartQuiz }) => {
  const [mode, setMode] = useState<QuizMode>(QuizMode.PAST_QUESTIONS);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [quizzData, setQuizData] = useState<QuizCatalogItem[]>([]);
  const [catalogError, setCatalogError] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [accessError, setAccessError] = useState('');
  const [access, setAccess] = useState<{ membership: { active: boolean; paidActive: boolean; trialActive: boolean; trialEligible: boolean; trialEndsAt: string | null }; starterSubjects: Record<string, string> } | null>(null);
  const [numQuestions, setNumQuestions] = useState<number>(10); // Default to 10 questions
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUploadingPdf, setIsUploadingPdf] = useState<boolean>(false);
  const [pdfExtractedText, setExtractedPdfText] = useState<string>(''); // New state to hold extracted PDF text
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [pdfContentId, setPdfContentId] = useState<string | null>(null); // To store identifier for PDF content
  const quizId = uuidv4();

  const [selectedExamType, setSelectedExamType] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [availableYears, setAvailableYears] = useState<number[]>([]); // Changed to number[] to match quizData

  const selectedCatalogExamType = quizzData.find(
    (item) => item.examType.toLowerCase() === selectedExamType.toLowerCase()
  )?.examType;

  const loadCatalog = async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      await fetchQuizData(setQuizData);
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setCatalogLoading(false);
    }
  };

  const loadAccess = async () => {
    setAccessError('');
    try {
      const result = await authApi<{ membership: { active: boolean; paidActive: boolean; trialActive: boolean; trialEligible: boolean; trialEndsAt: string | null }; starterSubjects: Record<string, string> }>('/api/quiz/access');
      setAccess(result);
    } catch (error) {
      setAccessError(error instanceof Error ? error.message : 'Please try again.');
    }
  };

  useEffect(() => {
    void loadCatalog();
    void loadAccess();
  }, [])

  useEffect(() => {
    if (!quizzData) return;

    const filteredItems = quizzData.filter(item =>
      item.examType.toLowerCase() === selectedExamType.toLowerCase()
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
        setAvailableYears(subjectDetails.years);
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
      } finally {
        setIsLoading(false);
      }
    };
    loadTopics();
  }, [selectedTopic]);

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!access?.membership.paidActive) return;

    setIsUploadingPdf(true);
    setUploadedFileName(file.name);
    setPdfContentId(null);

    try {
      const formData = new FormData();
      formData.append('pdf', file);

      const uploadResponse = await fetch('https://e-prep-server.onrender.com/api/upload-pdf', {
        method: 'POST',
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errorData = await uploadResponse.json();
        throw new Error(errorData.message || 'PDF upload failed');
      }

      const uploadData = await uploadResponse.json();
      const contentId = uploadData.contentId;
      setPdfContentId(contentId);

      alert('PDF uploaded successfully! Fetching extracted text...');

      const textResponse = await fetch(`https://e-prep-server.onrender.com/api/get-pdf-content/${contentId}`);

      if (!textResponse.ok) {
        const errorData = await textResponse.json();
        throw new Error(errorData.message || 'Failed to retrieve extracted text');
      }

      const textData = await textResponse.json();
      console.log('Extracted text:', textData.pdfText);

      setExtractedPdfText(textData.pdfText);
      alert('PDF text extracted successfully! You can now generate questions.');

    } catch (error: any) {
      console.error('Error uploading PDF:', error.message);
      setUploadedFileName(null);
      setPdfContentId(null);
      alert(`Failed to upload or process PDF: ${error.message}`);
    } finally {
      setIsUploadingPdf(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!access) {
      alert(accessError || 'Your plan could not be checked. Please try again.');
      return;
    }
    if (!access.membership.active) {
      alert('Subscribe to start or continue practicing.');
      return;
    }
    if (mode !== QuizMode.PAST_QUESTIONS && !access.membership.paidActive) {
      alert('AI and PDF quizzes are available with a paid subscription.');
      return;
    }

    if (mode === QuizMode.PAST_QUESTIONS) {
      if (!selectedExamType || !selectedSubject || !selectedYear || !numQuestions) {
        alert('Please select an exam type, subject, year, and number of questions.');
        return;
      }
      const chosen = access.starterSubjects[selectedExamType.trim().toLowerCase()];
      if (!access.membership.paidActive && chosen && chosen !== selectedSubject.trim().toLowerCase()) {
        alert(`Your Starter subject for ${selectedExamType} is ${chosen}. Upgrade to Student Pro to practice other subjects.`);
        return;
      }
      onStartQuiz({ id: quizId, selectedExamType: selectedCatalogExamType || selectedExamType, selectedSubject, selectedYear, mode, numQuestions });
    } else if (mode === QuizMode.AI_GENERATED) {
      if (!selectedTopic || !numQuestions) {
        alert('Please select a topic and number of questions.');
        return;
      }
      const topic = topics.find(t => t.id === selectedTopic);
      if (topic) {
        onStartQuiz({ id: quizId, mode, topic, numQuestions });
      }
    } else if (mode === QuizMode.PDF_UPLOAD) {
      if (!pdfContentId || !numQuestions) {
        alert('Please upload a PDF and select the number of questions.');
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
  const ModeButton: React.FC<ModeButtonProps> = ({ value, icon, label }) => (
    <button
      type="button"
      disabled={!access?.membership.active || (value !== QuizMode.PAST_QUESTIONS && !access.membership.paidActive)}
      onClick={() => {
        setMode(value);
        // Reset PDF state when switching modes
        if (value !== QuizMode.PDF_UPLOAD) {
          setUploadedFileName(null);
          setPdfContentId(null);
        }
      }}
      className={`flex-1 p-4 rounded-lg transition-all duration-300 flex flex-col items-center gap-2 border-2 disabled:cursor-not-allowed disabled:opacity-50 ${mode === value
        ? 'bg-[#0055FF]/20 border-[#0055FF]'
        : 'bg-transparent border-[#0055FF] hover:bg-[#0055FF]/20'
        }`}
    >
      {icon}
      <span className="font-semibold text-[#0055FF]">{label}{value !== QuizMode.PAST_QUESTIONS && !access?.membership.paidActive ? ' · Paid' : ''}</span>
    </button>
  );

  const images = [
    "/img1.jpg",
    "/img2.jpg",
    "/img3.jpg",
    "/img4.jpg",
    "/img5.jpg"
  ];

  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prevIndex) => (prevIndex + 1) % images.length);
    }, 10000); // Change every 3 seconds

    return () => clearInterval(interval);
  }, []);

  return (
    <div className=' bg-[#02000D]'>
      <Sidebar screen={"quiz"} />
      <div className=' min-h-[100vh] w-[100vw] flex flex-col-reverse lg:flex-row items-center justify-between max-sm:pt-[100px] px-[2.5%] bg-gradient-to-b to-transparent via-transparent from-[#0055FF]/10'>
        <div className=' w-[100%] lg:w-[70%] flex flex-row items-end justify-end'>
          <div className=' lg:w-[60%]'>
            <FadeInFromBottom>
              <Card className="w-full h-fit my-auto max-w-2xl mx-auto p-6 md:p-8 gridBg">
                <h2 className="text-3xl font-bold text-center mb-2 bg-clip-text text-white">
                  Create a New Quiz
                </h2>
                <p className="text-center text-gray-400 mb-8">Choose your challenge and prove your knowledge.</p>
                {catalogError && (
                  <p role="alert" className="mb-5 text-red-300">
                    Could not load subjects and years: {catalogError}{' '}
                    <button type="button" onClick={() => void loadCatalog()} className="underline text-blue-200">Retry</button>
                  </p>
                )}
                {accessError && (
                  <p role="alert" className="mb-5 text-red-300">
                    Could not check your plan: {accessError}{' '}
                    <button type="button" onClick={() => void loadAccess()} className="underline text-blue-200">Retry</button>
                  </p>
                )}
                {access?.membership.trialActive && !access.membership.paidActive && <p className="mb-5 text-sm text-blue-200">Free trial ends {new Date(access.membership.trialEndsAt!).toLocaleString()}. Choose one subject per exam body and practice it as often as you like. <a className="underline" href="/subscription">See paid plans</a></p>}
                {access && !access.membership.active && <p className="mb-5 text-sm text-amber-200">{access.membership.trialEligible ? 'Your free trial has ended.' : 'You chose direct paid signup.'} <a className="underline" href="/subscription">Subscribe to start practicing</a>.</p>}

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-lg font-semibold mb-3 text-white">1. Select Quiz Mode</label>
                    <div className="flex gap-4">
                      <ModeButton value={QuizMode.PAST_QUESTIONS} icon={<BookOpenIcon className="w-8 h-8 text-[#0055FF]" />} label="Past Questions" />
                      <ModeButton value={QuizMode.AI_GENERATED} icon={<BrainCircuitIcon className="w-8 h-8 text-[#0055FF]" />} label="AI Generated" />
                      <ModeButton value={QuizMode.PDF_UPLOAD} icon={<CloudUploadIcon className="w-8 h-8 text-[#0055FF]" />} label="PDF Upload" />
                    </div>
                  </div>

                  {mode === QuizMode.PAST_QUESTIONS && (
                    <div className="space-y-4">
                      <div>
                        <label htmlFor="examType" className="block text-lg font-semibold mb-3 text-white">2. Choose an Exam Type</label>
                        <select
                          id="examType"
                          value={selectedExamType}
                          onChange={handleExamTypeChange}
                          className="w-full p-3 bg-transparent text-[#0055FF] border border-[#0055FF] rounded-lg focus:ring-2 focus:ring-[#0055FF] focus:border-none outline-none"
                        >
                          <option value="" disabled>Select Exam Type</option>

                          {examTypes.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                        {catalogLoading && <p role="status" className="mt-2 text-sm text-blue-200">Loading subjects and years...</p>}
                        {!catalogLoading && !catalogError && selectedExamType && availableSubjects.length === 0 && (
                          <p role="status" className="mt-2 text-sm text-amber-200">No subjects are currently available for {selectedExamType}.</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="subject" className="block text-lg font-semibold mb-3 text-white">3. Choose a Subject</label>
                        <select
                          id="subject"
                          className="w-full p-3 bg-transparent text-[#0055FF] border border-[#0055FF] rounded-lg focus:ring-2 focus:ring-[#0055FF] focus:border-none outline-none"
                          value={selectedSubject}
                          onChange={(e) => setSelectedSubject(e.target.value)}
                          disabled={!selectedExamType || catalogLoading || Boolean(catalogError) || availableSubjects.length === 0}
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
                        <label htmlFor="year" className="block text-lg font-semibold mb-3 text-white">{selectedExamType === "Common Entrance"? "4. Choose a Sample": "4. Choose a Year"}</label>
                        <select
                          id="year"
                          value={selectedYear}
                          onChange={handleYearChange}
                          disabled={!selectedSubject || catalogLoading || Boolean(catalogError)}
                          className="w-full p-3 bg-transparent text-[#0055FF] border border-[#0055FF] rounded-lg focus:ring-2 focus:ring-[#0055FF] focus:border-none outline-none"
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
                      <label htmlFor="topic" className="block text-lg font-semibold mb-3 text-white">2. Choose a Subject/Topic</label>
                      {isLoading ? (
                        <div className="w-full h-12 bg-gray-200 rounded-lg animate-pulse"></div>
                      ) : (
                        <select
                          id="topic"
                          value={selectedTopic}
                          onChange={(e) => setSelectedTopic(e.target.value)}
                          className="w-full p-3 bg-transparent text-[#0055FF] border border-[#0055FF] rounded-lg focus:ring-2 focus:ring-[#0055FF] focus:border-none outline-none"
                        >
                          {topics.map(topic => (
                            <option key={topic.id} value={topic.id}>{topic.name}</option>
                          ))}
                        </select>
                      )}
                      {!isLoading && topics.length === 0 && (
                        <p className="mt-2 text-sm text-red-600">No topics available. Please check your API connection.</p>
                      )}
                    </div>
                  )}

                  {mode === QuizMode.PDF_UPLOAD && (
                    <div>
                      <label htmlFor="pdfUpload" className="block text-lg font-semibold mb-3 text-white">2. Upload your PDF</label>
                      <input
                        type="file"
                        id="pdfUpload"
                        accept=".pdf"
                        onChange={handlePdfUpload}
                        disabled={isUploadingPdf}
                        className="w-full p-3 bg-transparent text-[#0055FF] border border-[#0055FF] rounded-lg focus:ring-2 focus:ring-[#0055FF] focus:border-none outline-none file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#0055FF] file:text-white hover:file:bg-[#0055FF]/80"
                      />
                      {isUploadingPdf && <p className="mt-2 text-sm text-gray-500">Uploading "{uploadedFileName}"...</p>}
                      {!isUploadingPdf && uploadedFileName && pdfContentId && (
                        <p className="mt-2 text-sm text-green-600">Successfully uploaded: "{uploadedFileName}". Ready to generate questions!</p>
                      )}
                      {!isUploadingPdf && uploadedFileName && !pdfContentId && (
                        <p className="mt-2 text-sm text-red-600">Failed to process PDF: "{uploadedFileName}".</p>
                      )}
                    </div>
                  )}

                  {/* Number of Questions slider - now for all modes */}
                  <div className={`${mode === QuizMode.PAST_QUESTIONS && "hidden"}`}>
                    <label htmlFor="numQuestions" className="block text-lg font-semibold mb-3 text-white">Number of Questions: <span className="text-[#0055FF] font-bold">{numQuestions}</span></label>
                    <input
                      type="range"
                      id="numQuestions"
                      min="1"
                      max="30"
                      step="1"
                      value={numQuestions}
                      onChange={(e) => setNumQuestions(parseInt(e.target.value, 10))}
                      className="w-full h-2 bg-gray-400 rounded-lg appearance-none cursor-pointer accent-[#0055FF]"
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full !py-4 text-lg"
                    disabled={
                      isLoading ||
                      !access?.membership.active ||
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
          </div>
        </div>

        <div className=' w-[95%] lg:w-[20%] h-[30vh] lg:h-[80vh] bg-red-500 max-sm:mb-[20px]' style={{ backgroundImage: `url(${images[index]})` }}></div>
      </div>
    </div>
  );
};

export default QuizSetup;
