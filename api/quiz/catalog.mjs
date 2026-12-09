import { json, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser } from '../../server/payments/store.mjs';
import { cleanQuizCatalog } from '../../server/quiz/catalog.mjs';

const CACHE_MS = 5 * 60 * 1000;
let cachedCatalog = null;
let cachedUntil = 0;
let pendingCatalog = null;

async function loadCatalog(token) {
  if (cachedCatalog && Date.now() < cachedUntil) return cachedCatalog;
  if (!pendingCatalog) {
    pendingCatalog = (async () => {
      const upstream = await fetch('https://past-questions-api.onrender.com/api/questions/subjects-years', {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!upstream.ok) throw new Error(`Past questions catalog failed (${upstream.status})`);
      const catalog = cleanQuizCatalog(await upstream.json());
      cachedCatalog = catalog;
      cachedUntil = Date.now() + CACHE_MS;
      return catalog;
    })().finally(() => { pendingCatalog = null; });
  }
  return pendingCatalog;
}

export async function GET(request) {
  try {
    if (!await authenticatedUser(request)) return json({ error: 'Sign in to practice.' }, 401);
    const token = process.env.PAST_QUESTIONS_API_TOKEN;
    if (!token) throw new Error('PAST_QUESTIONS_API_TOKEN is not configured');
    return json(await loadCatalog(token));
  } catch (error) {
    return serverError(error);
  }
}
