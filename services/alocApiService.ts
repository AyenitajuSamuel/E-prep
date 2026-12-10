import { authApi } from './authApi';

export interface AlocQuestion {
  id: string;
  questionText: string;
  options: Record<string, string>;
  correctAnswer: string;
  solution?: string;
  imageUrl?: string;
}

export interface AlocApiResponse {
  data: AlocQuestion[];
}

interface FetchQuestionsParams {
  subject: string;
  year: number;
  type: string;
}

export async function fetchAlocQuestions({ subject, year, type }: FetchQuestionsParams): Promise<AlocApiResponse> {
  return authApi<AlocApiResponse>('/api/quiz/past', {
    method: 'POST',
    body: JSON.stringify({ subject, year, examType: type }),
  });
}
