import { supabase } from '@/integrations/supabase/client';

async function getFunctionError(error: unknown): Promise<Error> {
  if (error instanceof Error && 'context' in error) {
    const context = (error as Error & { context?: unknown }).context;
    if (context instanceof Response) {
      try {
        const payload = await context.clone().json();
        const message = typeof payload?.error === 'string'
          ? payload.error
          : typeof payload?.message === 'string'
            ? payload.message
            : error.message;
        return new Error(`${message} (HTTP ${context.status})`);
      } catch {
        return new Error(`${error.message} (HTTP ${context.status})`);
      }
    }
  }
  return error instanceof Error ? error : new Error('Could not contact the payment service.');
}

export const EXAM_LABELS = {
  jamb: 'JAMB',
  waec: 'WAEC',
  neco: 'NECO',
  post_utme: 'Post-UTME',
} as const;

export type PaidExamType = keyof typeof EXAM_LABELS;
export type PlanType = PaidExamType | 'jamb_waec';
export type BillingPeriod = 'monthly' | 'yearly';

export const PLAN_LABELS: Record<PlanType, string> = {
  ...EXAM_LABELS,
  jamb_waec: 'JAMB + WAEC',
};

export const PLAN_PRICES: Record<BillingPeriod, number> = {
  monthly: 500,
  yearly: 5000,
};

export const PLAN_FEATURES = [
  'Past questions for the selected exam(s)',
  'AI-generated quizzes',
  'PDF upload quizzes',
  'Study recommendations and analytics',
];

export interface BillingAccess {
  trialEndsAt: Date;
  trialActive: boolean;
  hasPaidAccess: boolean;
  activeExams: Partial<Record<PaidExamType, string>>;
}

export function normalizeExamType(value: string): PaidExamType | null {
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (normalized === 'utme' || normalized === 'jamb_utme') return 'jamb';
  return normalized in EXAM_LABELS ? normalized as PaidExamType : null;
}

export function normalizePlanType(value: string): PlanType | null {
  if (value === 'jamb_waec') return value;
  return normalizeExamType(value);
}

export async function getBillingAccess(userId: string, userCreatedAt: string): Promise<BillingAccess> {
  const trialEndsAt = new Date(new Date(userCreatedAt).getTime() + 3 * 24 * 60 * 60 * 1000);
  const now = new Date();
  const { data, error } = await (supabase as any)
    .from('exam_entitlements')
    .select('exam_type, expires_at')
    .eq('user_id', userId)
    .gt('expires_at', now.toISOString());

  if (error) throw error;
  const activeExams: Partial<Record<PaidExamType, string>> = {};
  for (const entitlement of data ?? []) {
    if (entitlement.exam_type in EXAM_LABELS) {
      activeExams[entitlement.exam_type as PaidExamType] = entitlement.expires_at;
    }
  }

  return {
    trialEndsAt,
    trialActive: now < trialEndsAt,
    hasPaidAccess: Object.keys(activeExams).length > 0,
    activeExams,
  };
}

export async function createPaystackCheckout(examType: PlanType, billingPeriod: BillingPeriod) {
  const { data, error } = await supabase.functions.invoke('create-paystack-checkout', {
    body: { examType, billingPeriod },
  });
  if (error) throw await getFunctionError(error);
  if (!data?.authorizationUrl) throw new Error(data?.error ?? 'Could not start checkout.');
  return data as { authorizationUrl: string; reference: string };
}

export async function verifyPaystackPayment(reference: string) {
  const { data, error } = await supabase.functions.invoke('verify-paystack-payment', {
    body: { reference },
  });
  if (error) throw await getFunctionError(error);
  return data as { success: boolean; status?: string; error?: string };
}
