import { authApi } from './authApi';
import type { Topic } from '../types';

export interface QuizCatalogItem {
  examType: string;
  subject: string;
  years: number[];
}

const catalogCacheKey = 'iwanpass.quiz-catalog.v1';
const catalogCacheMs = 60 * 60 * 1000;
let catalogCache: { items: QuizCatalogItem[]; expiresAt: number } | null = null;
let pendingCatalog: Promise<QuizCatalogItem[]> | null = null;

function cachedCatalog(): QuizCatalogItem[] | null {
  try {
    const cache = catalogCache || JSON.parse(localStorage.getItem(catalogCacheKey) || 'null');
    if (cache?.expiresAt > Date.now() && Array.isArray(cache.items)
      && cache.items.every((item: QuizCatalogItem) => typeof item.examType === 'string'
        && typeof item.subject === 'string' && Array.isArray(item.years))) {
      catalogCache = cache;
      return cache.items;
    }
  } catch { /* Storage can be unavailable; the network request still works. */ }
  return null;
}

async function getQuizCatalog(): Promise<QuizCatalogItem[]> {
  const cached = cachedCatalog();
  if (cached) return cached;
  if (!pendingCatalog) {
    pendingCatalog = authApi<QuizCatalogItem[]>('/api/quiz/catalog')
      .then((items) => {
        if (!Array.isArray(items)) throw new Error('The exam catalog is unavailable.');
        catalogCache = { items, expiresAt: Date.now() + catalogCacheMs };
        try { localStorage.setItem(catalogCacheKey, JSON.stringify(catalogCache)); } catch { /* Keep the in-memory cache. */ }
        return items;
      })
      .finally(() => { pendingCatalog = null; });
  }
  return pendingCatalog;
}

export function prefetchQuizCatalog(): void {
  void getQuizCatalog().catch(() => { /* The quiz page exposes errors and retry. */ });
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
  setQuizData(await getQuizCatalog());
}
