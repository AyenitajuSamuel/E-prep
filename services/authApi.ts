import { supabase } from '@/integrations/supabase/client';

export async function authApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error('Please sign in to continue.');

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers });
  } catch {
    throw new Error('Could not connect to study services. Check your connection and try again.');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Study services are temporarily unavailable. Please try again later.');
  }
  let result: { error?: unknown };
  try {
    result = await response.json();
  } catch {
    throw new Error('Study services are temporarily unavailable. Please try again later.');
  }
  if (!response.ok) {
    if (response.status >= 500) throw new Error('Study services are temporarily unavailable. Please try again later.');
    throw new Error(typeof result?.error === 'string' ? result.error : 'Could not complete that request. Please try again.');
  }
  return result as T;
}
