import { supabase } from '@/integrations/supabase/client';
import { authApi } from '@/services/authApi';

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
            : context.status >= 500
              ? 'The payment service is temporarily unavailable. Please try again later.'
              : 'Could not complete the payment request. Please try again.';
        return new Error(message);
      } catch {
        return new Error(context.status >= 500
          ? 'The payment service is temporarily unavailable. Please try again later.'
          : 'Could not complete the payment request. Please try again.');
      }
    }
  }
  return new Error('Could not contact the payment service. Check your connection and try again.');
}

export const EXAMS = [
  { id: 'common-entrance', name: 'Common Entrance', monthly: 500, yearly: 5_000 },
  { id: 'junior-waec', name: 'Junior WAEC', monthly: 500, yearly: 5_000 },
  { id: 'jamb', name: 'JAMB', monthly: 500, yearly: 5_000 },
  { id: 'waec', name: 'WAEC', monthly: 500, yearly: 5_000 },
  { id: 'neco', name: 'NECO', monthly: 500, yearly: 5_000 },
] as const;

export const EXAM_LABELS = {
  'common-entrance': 'Common Entrance',
  'junior-waec': 'Junior WAEC',
  jamb: 'JAMB',
  waec: 'WAEC',
  neco: 'NECO',
} as const;

export const BUNDLE_PLAN = {
  id: 'jamb_waec',
  name: 'WAEC + JAMB',
  monthly: 700,
  yearly: 7_000,
  exams: ['waec', 'jamb'],
} as const;

export type PaidExamType = keyof typeof EXAM_LABELS;
export type PlanType = PaidExamType | typeof BUNDLE_PLAN.id;
export type PlanOption = {
  id: PlanType;
  name: string;
  monthly: number;
  yearly: number;
  exams: readonly PaidExamType[];
};

export const PLAN_OPTIONS: PlanOption[] = [
  BUNDLE_PLAN,
  ...EXAMS.map(exam => ({ ...exam, exams: [exam.id] })),
];

export type BillingPeriod = 'monthly' | 'yearly';

export const PLAN_LABELS: Record<PlanType, string> = {
  ...EXAM_LABELS,
  'jamb_waec': BUNDLE_PLAN.name,
};

export const PLAN_PRICES: Record<BillingPeriod, number> = {
  monthly: 500,
  yearly: 5000,
};

export const PLAN_FEATURES = [
  'Past questions for the selected exam',
  'AI-generated quizzes',
  'PDF upload quizzes',
  'AI tutor',
  'Study recommendations and quiz analytics',
];

export interface BillingAccess {
  plan: 'exam-access' | 'trial' | 'expired';
  paidUntil: string | null;
  trialEndsAt: string | null;
  trialEligible: boolean;
  active: boolean;
  paidActive: boolean;
  trialActive: boolean;
  hasPaidAccess: boolean;
  activeExams: Partial<Record<PaidExamType, string>>;
}

export function normalizeExamType(value: string): PaidExamType | null {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (['utme', 'jamb-utme'].includes(normalized)) return 'jamb';
  if (['bece', 'junior-waec-bece'].includes(normalized)) return 'junior-waec';
  return normalized in EXAM_LABELS ? normalized as PaidExamType : null;
}

export function normalizePlanType(value: string): PlanType | null {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (['jamb-waec', 'waec-jamb'].includes(normalized)) return BUNDLE_PLAN.id;
  return normalizeExamType(value);
}

export async function getBillingAccess(_userId: string, _userCreatedAt: string): Promise<BillingAccess> {
  const result = await authApi<{ membership: BillingAccess }>('/api/quiz/access');
  return { ...result.membership, hasPaidAccess: result.membership.paidActive };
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
