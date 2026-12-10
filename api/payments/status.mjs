import { json, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser, confirmOrder, currentMembership } from '../../server/payments/store.mjs';

export async function GET(request) {
  try {
    const user = await authenticatedUser(request);
    if (!user) return json({ error: 'Sign in to check your payment.' }, 401);
    const reference = new URL(request.url).searchParams.get('reference');
    if (!reference) return json({ membership: await currentMembership(user) });
    const result = await confirmOrder(reference, user.id);
    if (result.status === 'forbidden') return json({ error: 'This payment belongs to another account.' }, 403);
    if (result.status === 'invalid') return json({ error: 'Payment not found.' }, 404);
    if (result.status === 'mismatch') return json({ error: 'Payment details could not be confirmed.' }, 409);
    return json(result);
  } catch (error) {
    return serverError(error);
  }
}
