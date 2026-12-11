import { json, readJson, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser, currentMembership } from '../../server/payments/store.mjs';
import { validPastSelection } from '../../server/quiz/access.mjs';
import { normalizeExamId } from '../../server/payments/core.mjs';

export async function POST(request) {
  try {
    const user = await authenticatedUser(request);
    if (!user) return json({ error: 'Sign in to practice.' }, 401);
    let body;
    try { body = await readJson(request); }
    catch { return json({ error: 'Invalid quiz selection.' }, 400); }
    const selected = validPastSelection(body);
    if (!selected) return json({ error: 'Choose a valid exam, subject, and year.' }, 400);

    const token = process.env.PAST_QUESTIONS_API_TOKEN;
    if (!token) throw new Error('PAST_QUESTIONS_API_TOKEN is not configured');
    const membership = await currentMembership(user);
    if (!membership.active) return json({ error: 'Subscribe to start or continue practicing.', upgradeRequired: true }, 403);
    const examId = normalizeExamId(selected.examType);
    if (!examId || !membership.activeExams[examId]) {
      return json({ error: 'Past questions for this exam need their own active exam plan.', upgradeRequired: true, examType: examId }, 403);
    }

    const url = new URL('https://past-questions-api.onrender.com/api/questions');
    url.searchParams.set('examYear', String(selected.year));
    url.searchParams.set('examType', selected.upstreamExamType);
    url.searchParams.set('subject', selected.upstreamSubject);
    const upstream = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!upstream.ok) throw new Error(`Past questions request failed (${upstream.status})`);
    const result = await upstream.json();
    if (!Array.isArray(result?.data) || result.data.length === 0) {
      return json({ error: 'No questions were found for that selection.' }, 404);
    }

    return json(result);
  } catch (error) {
    return serverError(error);
  }
}
