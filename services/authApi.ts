import { supabase } from '@/integrations/supabase/client';

export async function authApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (error || !token) throw new Error('Please sign in to continue.');

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  const response = await fetch(path, { ...init, headers });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Study service is unavailable. Run the full app with npm run dev:full.');
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Study service request failed. Please try again.');
  return result as T;
}
