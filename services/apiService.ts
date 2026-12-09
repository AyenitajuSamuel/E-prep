import { authApi } from './authApi';
import type { Topic } from '../types';

export interface QuizCatalogItem {
  examType: string;
  subject: string;
  years: number[];
}

export async function fetchTopics(): Promise<Topic[]> {
  return [
    { id: 'math', name: 'Mathematics' },
    { id: 'eng', name: 'English' },
    { id: 'phy', name: 'Physics' },
    { id: 'chem', name: 'Chemistry' },
    { id: 'bio', name: 'Biology' },
  ];
}

export async function fetchQuizData(setQuizData: (data: QuizCatalogItem[]) => void): Promise<void> {
  const data = await authApi<QuizCatalogItem[]>('/api/quiz/catalog');
  if (!Array.isArray(data)) throw new Error('The exam catalog is unavailable.');
  setQuizData(data);
}
