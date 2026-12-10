import React from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QuizSetup from '../components/quiz/QuizSetup';

const { fetchQuizData, authApi } = vi.hoisted(() => ({
  fetchQuizData: vi.fn(),
  authApi: vi.fn(),
}));

vi.mock('../services/apiService', () => ({
  fetchQuizData,
  fetchTopics: async () => [],
}));
vi.mock('../services/authApi', () => ({ authApi }));
vi.mock('../components/Sidebar', () => ({ default: () => null }));
vi.mock('../components/FadeInFromBottom', () => ({ FadeInFromBottom: ({ children }) => <div>{children}</div> }));

beforeEach(() => {
  vi.clearAllMocks();
  authApi.mockResolvedValue({
    membership: { active: true, paidActive: true, trialActive: false, trialEligible: false, trialEndsAt: null },
    starterSubjects: {},
  });
});
afterEach(cleanup);

test('five exam choices appear immediately, then use catalog subjects and years', async () => {
  let resolveCatalog;
  fetchQuizData.mockImplementation((setQuizData) => new Promise((resolve) => {
    resolveCatalog = (items) => { setQuizData(items); resolve(); };
  }));
  const onStartQuiz = vi.fn();
  const user = userEvent.setup();
  render(<QuizSetup onStartQuiz={onStartQuiz} />);

  const exam = screen.getByLabelText('2. Choose an Exam Type');
  expect(Array.from(exam.options, (option) => option.textContent)).toEqual([
    'Select Exam Type', 'JAMB', 'WAEC', 'Common Entrance', 'Junior WAEC', 'NECO',
  ]);
  expect(screen.getByText('Loading subjects and years...')).toBeTruthy();
  await user.selectOptions(exam, 'Junior WAEC');

  resolveCatalog([
    { examType: ' ', subject: 'Bogus', years: [2024] },
    { examType: 'JAMB', subject: 'JAMB Subject', years: [2024] },
    { examType: 'WAEC', subject: 'WAEC Subject', years: [2024] },
    { examType: 'Common Entrance', subject: 'Common Entrance Subject', years: [2] },
    { examType: 'junior waec', subject: 'Junior WAEC Subject', years: [2] },
    { examType: 'NECO', subject: 'NECO Subject', years: [2024] },
  ]);
  await waitFor(() => expect(screen.getByRole('option', { name: 'Junior WAEC Subject' })).toBeTruthy());
  expect(Array.from(exam.options, (option) => option.textContent)).toHaveLength(6);

  for (const [name, subject, year, upstreamName] of [
    ['JAMB', 'JAMB Subject', '2024', 'JAMB'],
    ['WAEC', 'WAEC Subject', '2024', 'WAEC'],
    ['Common Entrance', 'Common Entrance Subject', '2', 'Common Entrance'],
    ['Junior WAEC', 'Junior WAEC Subject', '2', 'junior waec'],
    ['NECO', 'NECO Subject', '2024', 'NECO'],
  ]) {
    await user.selectOptions(exam, name);
    await user.selectOptions(screen.getByLabelText('3. Choose a Subject'), subject);
    await user.selectOptions(screen.getByLabelText(/4. Choose a (Year|Sample)/), year);
    await user.click(screen.getByRole('button', { name: 'Start Quiz' }));
    expect(onStartQuiz).toHaveBeenLastCalledWith(expect.objectContaining({
      selectedExamType: upstreamName,
      selectedSubject: subject,
      selectedYear: year,
    }));
  }
});

test('catalog failure is identified and subjects can be retried', async () => {
  fetchQuizData
    .mockRejectedValueOnce(new Error('Service is unavailable. Please try again later.'))
    .mockImplementationOnce(async (setQuizData) => {
      setQuizData([{ examType: 'JAMB', subject: 'Mathematics', years: [2024] }]);
    });
  const user = userEvent.setup();
  render(<QuizSetup onStartQuiz={vi.fn()} />);

  await user.selectOptions(screen.getByLabelText('2. Choose an Exam Type'), 'JAMB');
  expect(await screen.findByText(/Could not load subjects and years:/)).toBeTruthy();
  expect(screen.getByLabelText('3. Choose a Subject').disabled).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('option', { name: 'Mathematics' })).toBeTruthy();
  expect(screen.getByLabelText('3. Choose a Subject').disabled).toBe(false);
});
