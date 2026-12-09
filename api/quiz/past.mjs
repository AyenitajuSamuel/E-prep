import { json, readJson, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser, currentMembership, supabaseAdmin } from '../../server/payments/store.mjs';
import { canPracticeSubject, validPastSelection } from '../../server/quiz/access.mjs';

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
    if (!membership.paidActive) {
      const { data, error } = await supabaseAdmin().from('starter_subjects')
        .select('subject').eq('user_id', user.id).eq('exam_type', selected.examType).maybeSingle();
      if (error) throw error;
      if (!canPracticeSubject(membership, selected, data?.subject)) {
        return json({ error: `Your Starter subject for ${selected.examType} is ${data.subject}. Upgrade to Student Pro to practice other subjects.`, upgradeRequired: true }, 403);
      }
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

    if (!membership.paidActive) {
      const { data: chosen, error } = await supabaseAdmin().rpc('claim_starter_subject', {
        p_user_id: user.id, p_exam_type: selected.examType, p_subject: selected.subject,
      });
      if (error) throw error;
      if (chosen !== selected.subject) {
        return json({ error: `Your Starter subject for ${selected.examType} is ${chosen}. Upgrade to Student Pro to practice other subjects.`, upgradeRequired: true }, 403);
      }
    }

    return json(result);
  } catch (error) {
    return serverError(error);
  }
}
