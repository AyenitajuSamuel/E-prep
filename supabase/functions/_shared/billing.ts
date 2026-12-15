import { createClient, type User } from "https://esm.sh/@supabase/supabase-js@2.78.0";

export const EXAM_TYPES = ["common-entrance", "junior-waec", "jamb", "waec", "neco"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
export type PlanType = ExamType | "jamb_waec";
export type BillingPeriod = "monthly" | "yearly";

export const PRICE_KOBO: Record<PlanType, Record<BillingPeriod, number>> = {
  "common-entrance": { monthly: 50_000, yearly: 500_000 },
  "junior-waec": { monthly: 50_000, yearly: 500_000 },
  jamb: { monthly: 50_000, yearly: 500_000 },
  waec: { monthly: 50_000, yearly: 500_000 },
  neco: { monthly: 50_000, yearly: 500_000 },
  jamb_waec: { monthly: 70_000, yearly: 700_000 },
};

export function normalizeExamType(value: unknown): ExamType | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (["utme", "jamb-utme"].includes(normalized)) return "jamb";
  if (["bece", "junior-waec-bece"].includes(normalized)) return "junior-waec";
  if (EXAM_TYPES.includes(normalized as ExamType)) return normalized as ExamType;
  return null;
}

export function normalizePlanType(value: unknown): PlanType | null {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (["jamb-waec", "waec-jamb"].includes(normalized)) return "jamb_waec";
  }
  return normalizeExamType(value);
}

export function isBillingPeriod(value: unknown): value is BillingPeriod {
  return value === "monthly" || value === "yearly";
}

export function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export type AppSessionAuthFailure =
  | "missing_authorization"
  | "invalid_authorization"
  | "inactive_session"
  | "session_check_unavailable";

export type AppSessionAuthResult =
  | { user: User; failure: null }
  | { user: null; failure: AppSessionAuthFailure };

export async function authenticateAppSession(request: Request): Promise<AppSessionAuthResult> {
  const authorization = request.headers.get("Authorization");
  if (!authorization) return { user: null, failure: "missing_authorization" };
  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } },
  );
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return { user: null, failure: "invalid_authorization" };
  const { data: isCurrentSession, error: sessionError } = await client.rpc("is_current_app_session");
  if (sessionError) {
    console.error("Could not verify current app session", sessionError);
    return { user: null, failure: "session_check_unavailable" };
  }
  if (isCurrentSession !== true) return { user: null, failure: "inactive_session" };
  return { user: data.user, failure: null };
}

export async function authenticatedUser(request: Request) {
  const result = await authenticateAppSession(request);
  return result.user;
}

export function paymentAuthError(failure: AppSessionAuthFailure, action: "checkout" | "verify") {
  const messages = {
    checkout: {
      missing_authorization: "Sign in before starting checkout.",
      invalid_authorization: "We couldn't verify your sign-in. Sign in again, then retry checkout.",
      inactive_session: "This app session is no longer active. Another sign-in may have replaced it. Sign in again here to continue checkout.",
      session_check_unavailable: "We couldn't verify that this is your active app session. Please try again shortly. If this continues, contact support.",
    },
    verify: {
      missing_authorization: "Sign in before verifying this payment.",
      invalid_authorization: "We couldn't verify your sign-in. Sign in again, then retry payment verification.",
      inactive_session: "This app session is no longer active. Another sign-in may have replaced it. Sign in again here to verify this payment.",
      session_check_unavailable: "We couldn't verify that this is your active app session. Please try again shortly. If this continues, contact support.",
    },
  } satisfies Record<"checkout" | "verify", Record<AppSessionAuthFailure, string>>;
  return messages[action][failure];
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    },
  });
}

export async function readBodyLimited(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > maxBytes) return null;

  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function applyVerifiedPayment(reference: string, providerReference: string, paidAt: string) {
  const { data, error } = await adminClient().rpc("apply_verified_paystack_payment", {
    p_reference: reference,
    p_provider_reference: providerReference,
    p_paid_at: paidAt,
  });
  if (error) throw error;
  return data;
}

export async function claimPaymentAction(
  userId: string,
  action: "checkout" | "verify",
  limit: number,
  windowSeconds: number,
) {
  const { data, error } = await adminClient().rpc("claim_payment_action", {
    p_user_id: userId,
    p_action: action,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error || typeof data !== "boolean") {
    console.error("Could not check payment action limit", error);
    throw new Error("Payment action limit is unavailable");
  }
  return data;
}
