import { createClient } from "https://esm.sh/@supabase/supabase-js@2.78.0";

export const EXAM_TYPES = ["common-entrance", "junior-waec", "jamb", "waec", "neco"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
export type PlanType = ExamType;
export type BillingPeriod = "monthly" | "yearly";

export const PRICE_KOBO: Record<ExamType, Record<BillingPeriod, number>> = {
  "common-entrance": { monthly: 50_000, yearly: 500_000 },
  "junior-waec": { monthly: 50_000, yearly: 500_000 },
  jamb: { monthly: 50_000, yearly: 500_000 },
  waec: { monthly: 50_000, yearly: 500_000 },
  neco: { monthly: 50_000, yearly: 500_000 },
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

export async function authenticatedUser(request: Request) {
  const authorization = request.headers.get("Authorization");
  if (!authorization) return null;
  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } },
  );
  const { data, error } = await client.auth.getUser();
  return error ? null : data.user;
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

export async function applyVerifiedPayment(reference: string, providerReference: string, paidAt: string) {
  const { data, error } = await adminClient().rpc("apply_verified_paystack_payment", {
    p_reference: reference,
    p_provider_reference: providerReference,
    p_paid_at: paidAt,
  });
  if (error) throw error;
  return data;
}
