import type { Analysis, Question, Recommendation, Topic } from '../types';
import { authApi } from './authApi';

export type TutorTurn = {
  role: 'user' | 'assistant';
  content: string;
};

export async function generateTutorResponse(conversation: TutorTurn[]): Promise<string> {
  const result = await authApi<{ response: string }>('/api/quiz/ai', {
    method: 'POST',
    body: JSON.stringify({ action: 'tutor', conversation }),
  });
  return result.response;
}

export interface IncorrectAnswerForAnalysis {
  question: string;
  correctAnswer: string;
  studentAnswer: string;
  explanation: string;
}

export function generateQuizQuestionsFromPdf(pdfContent: string, numQuestions: number): Promise<Partial<Question>[]> {
  return authApi('/api/quiz/ai', {
    method: 'POST',
    body: JSON.stringify({ action: 'pdf', pdfContent, numQuestions }),
  });
}

export function generateQuizQuestionsFromTopic(topic: Topic, numQuestions: number): Promise<Partial<Question>[]> {
  return authApi('/api/quiz/ai', {
    method: 'POST',
    body: JSON.stringify({ action: 'topic', topic: topic.name, numQuestions }),
  });
}

export function analyzeQuizResults(incorrectAnswers: IncorrectAnswerForAnalysis[]): Promise<Analysis> {
  return authApi('/api/quiz/ai', {
    method: 'POST',
    body: JSON.stringify({ action: 'analysis', incorrectAnswers }),
  });
}

export function getRecommendations(weakTopics: string[]): Promise<Recommendation> {
  return authApi('/api/quiz/ai', {
    method: 'POST',
    body: JSON.stringify({ action: 'recommendations', weakTopics }),
  });
}
