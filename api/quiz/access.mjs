import { json, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser, currentMembership, supabaseAdmin } from '../../server/payments/store.mjs';

export async function GET(request) {
  try {
    const user = await authenticatedUser(request);
    if (!user) return json({ error: 'Sign in to practice.' }, 401);
    const membership = await currentMembership(user);
    return json({ membership });
  } catch (error) {
    return serverError(error);
  }
}
