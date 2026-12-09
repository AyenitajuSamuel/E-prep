import { json, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser, currentMembership, supabaseAdmin } from '../../server/payments/store.mjs';

export async function GET(request) {
  try {
    const user = await authenticatedUser(request);
    if (!user) return json({ error: 'Sign in to practice.' }, 401);
    const membership = await currentMembership(user);
    const { data, error } = await supabaseAdmin()
      .from('starter_subjects').select('exam_type, subject').eq('user_id', user.id);
    if (error) throw error;
    return json({ membership, starterSubjects: Object.fromEntries((data || []).map((row) => [row.exam_type, row.subject])) });
  } catch (error) {
    return serverError(error);
  }
}
