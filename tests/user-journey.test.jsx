import React from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { router } from '../router';

const mocks = vi.hoisted(() => {
  const inserts = { quizzes: [], quiz_attempts: [], quiz_results: [] };
  const supabase = {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: { id: 'student-1' } }, error: null })),
    },
    from: vi.fn((table) => {
      const query = {
        insert: vi.fn((record) => {
          inserts[table].push(record);
          return query;
        }),
        select: vi.fn(() => query),
        single: vi.fn(async () => ({ data: { id: 'quiz-run-1' }, error: null })),
        then: (resolve, reject) => Promise.resolve({ data: null, error: null }).then(resolve, reject),
      };
      return query;
    }),
  };

  return {
    inserts,
    supabase,
    authApi: vi.fn(),
    fetchQuizData: vi.fn(),
    fetchTopics: vi.fn(),
    generateQuizQuestionsFromTopic: vi.fn(),
    generateQuizQuestionsFromPdf: vi.fn(),
    analyzeQuizResults: vi.fn(),
    getRecommendations: vi.fn(),
  };
});

vi.mock('@tanstack/react-router', async importOriginal => await importOriginal());
vi.mock('../contexts/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({ user: { id: 'student-1', email: 'student@example.com' } }),
}));
vi.mock('../integrations/supabase/client', () => ({ supabase: mocks.supabase }));
vi.mock('../services/authApi', () => ({ authApi: mocks.authApi }));
vi.mock('../services/apiService', () => ({
  fetchQuizData: mocks.fetchQuizData,
  fetchTopics: mocks.fetchTopics,
}));
vi.mock('../services/geminiService', () => ({
  generateQuizQuestionsFromTopic: mocks.generateQuizQuestionsFromTopic,
  generateQuizQuestionsFromPdf: mocks.generateQuizQuestionsFromPdf,
  analyzeQuizResults: mocks.analyzeQuizResults,
  getRecommendations: mocks.getRecommendations,
}));
vi.mock('../services/alocApiService', () => ({ fetchAlocQuestions: vi.fn() }));
vi.mock('../components/FadeInFromBottom', () => ({ FadeInFromBottom: ({ children }) => <div>{children}</div> }));

const generatedQuestions = [
  {
    id: 'generated-1',
    prompt: 'What is 3 × 4?',
    choices: ['10', '12', '14'],
    answer: 1,
    explanation: 'Three groups of four make twelve.',
  },
  {
    id: 'generated-2',
    prompt: 'Which value is a prime number?',
    choices: ['1', '9', '15', '17'],
    answer: 3,
    explanation: '17 has exactly two factors.',
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  Object.values(mocks.inserts).forEach(records => { records.length = 0; });
  localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation(media => ({
    matches: false,
    media,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));

  mocks.authApi.mockResolvedValue({
    membership: {
      active: true,
      paidActive: false,
      trialActive: true,
      trialEligible: false,
      trialEndsAt: '2027-01-01T00:00:00.000Z',
      activeExams: {},
    },
  });
  mocks.fetchQuizData.mockImplementation(async setQuizData => setQuizData([]));
  mocks.fetchTopics.mockResolvedValue([
    { id: 'algebra', name: 'Algebra' },
    { id: 'geometry', name: 'Geometry' },
  ]);
  mocks.generateQuizQuestionsFromTopic.mockResolvedValue(generatedQuestions);
  mocks.analyzeQuizResults.mockResolvedValue({ summary: 'Review prime numbers.', weakTopics: ['Prime numbers'] });
  mocks.getRecommendations.mockResolvedValue({ videos: [], books: [] });
});

afterEach(cleanup);

test('student completes a topic quiz, resumes after refresh, and reviews saved results', async () => {
  const user = userEvent.setup();
  await router.navigate({ to: '/quiz' });
  const firstPage = render(<App />);

  expect(await screen.findByRole('heading', { name: 'Choose what to work on' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Build from a topic' }));
  await user.selectOptions(await screen.findByLabelText('2. Choose a Subject/Topic'), 'geometry');
  fireEvent.change(screen.getByLabelText(/Number of Questions:/), { target: { value: '2' } });
  await user.click(screen.getByRole('button', { name: 'Start Quiz' }));

  expect(await screen.findByText('What is 3 × 4?')).toBeTruthy();
  expect(mocks.generateQuizQuestionsFromTopic).toHaveBeenCalledWith({ id: 'geometry', name: 'Geometry' }, 2);
  await user.click(screen.getByRole('button', { name: 'B12' }));
  await user.click(screen.getByRole('button', { name: 'Next question' }));

  const storageKey = 'iw-active-quiz-v1:student-1';
  await waitFor(() => {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    expect(saved.progress.currentQuestionIndex).toBe(1);
    expect(Object.keys(saved.progress.answers)).toHaveLength(1);
  });

  firstPage.unmount();
  render(<App />);
  expect(await screen.findByText('Which value is a prime number?')).toBeTruthy();
  expect(screen.getByText('1 answered')).toBeTruthy();

  await user.click(screen.getByRole('button', { name: 'C15' }));
  await user.click(screen.getByRole('button', { name: 'Finish quiz' }));

  expect(await screen.findByRole('heading', { name: 'Nice work finishing this set.' })).toBeTruthy();
  expect(screen.getByText('50%')).toBeTruthy();
  expect(screen.getByText('Practice session · 1 of 2 correct')).toBeTruthy();
  await waitFor(() => expect(screen.getByText('Review prime numbers.')).toBeTruthy());
  expect(localStorage.getItem(storageKey)).toBeNull();

  expect(mocks.inserts.quizzes).toHaveLength(1);
  expect(mocks.inserts.quizzes[0]).toMatchObject({
    user_id: 'student-1',
    mode: 'ai_generated',
    subject: 'Geometry',
    exam: 'ai',
    score: 50,
    total_questions: 2,
    completed: true,
  });
  expect(mocks.inserts.quiz_attempts).toHaveLength(1);
  expect(mocks.inserts.quiz_results).toHaveLength(1);
  expect(mocks.inserts.quiz_results[0]).toMatchObject({
    user_id: 'student-1',
    score: 50,
  });
  expect(mocks.inserts.quiz_results[0].answers.map(answer => answer.isCorrect)).toEqual([true, false]);

  await user.click(screen.getByRole('button', { name: 'Choose another quiz' }));
  expect(await screen.findByRole('heading', { name: 'Choose what to work on' })).toBeTruthy();
});
