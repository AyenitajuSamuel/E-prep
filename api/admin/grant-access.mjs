import { json, readJson, serverError } from '../../server/payments/http.mjs';
import { authenticatedUser, supabaseAdmin } from '../../server/payments/store.mjs';

const EXAM_TYPES = new Set(['common-entrance', 'junior-waec', 'jamb', 'waec', 'neco']);
const BILLING_PERIODS = new Set(['monthly', 'yearly']);

async function checkAdmin(request) {
  const user = await authenticatedUser(request);
  if (!user) return { response: json({ error: 'Sign in to continue.' }, 401) };

  const admin = supabaseAdmin();
  const { data: isAdmin, error } = await admin.rpc('has_role', {
    _role: 'admin',
    _user_id: user.id,
  });
  if (error) throw error;
  if (!isAdmin) return { response: json({ error: 'Administrator access required.' }, 403) };
  return { admin, user };
}

export async function GET(request) {
  try {
    const result = await checkAdmin(request);
    if (result.response) return result.response;
    return json({ isAdmin: true });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request) {
  try {
    const result = await checkAdmin(request);
    if (result.response) return result.response;

    let body;
    try { body = await readJson(request); }
    catch { return json({ error: 'Invalid access grant request.' }, 400); }

    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const examType = body?.examType;
    const billingPeriod = body?.billingPeriod;
    if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: 'Enter the learner’s account email address.' }, 400);
    }
    if (!EXAM_TYPES.has(examType) || !BILLING_PERIODS.has(billingPeriod)) {
      return json({ error: 'Choose a supported exam and access duration.' }, 400);
    }

    const { data: grant, error } = await result.admin.rpc('admin_grant_exam_access', {
      p_admin_user_id: result.user.id,
      p_email: email,
      p_exam_type: examType,
      p_billing_period: billingPeriod,
    });
    if (error) {
      if (error.code === '42501') return json({ error: 'Administrator access required.' }, 403);
      if (error.message?.includes('Account not found')) return json({ error: 'No account was found for that email.' }, 404);
      throw error;
    }

    return json({ grant });
  } catch (error) {
    return serverError(error);
  }
}
