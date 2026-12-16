import { authenticatedUser, adminClient, json, normalizeExamType } from "../_shared/billing.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const user = await authenticatedUser(request);
  if (!user) return json({ error: "Sign in to continue." }, 401);

  let body: { examType?: unknown; subject?: unknown; year?: unknown };
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const examType = normalizeExamType(body.examType);
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const year = String(body.year ?? "");
  if (!examType || !subject || !/^\d{4}$/.test(year)) return json({ error: "Choose a supported exam, subject, and year." }, 400);

  const { data: entitlement, error } = await adminClient().from("exam_entitlements")
    .select("expires_at")
    .eq("user_id", user.id)
    .eq("exam_type", examType)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) return json({ error: "Could not verify exam access." }, 500);
  if (!entitlement) return json({ error: "Subscribe to this exam to unlock its past questions.", code: "EXAM_ACCESS_REQUIRED", examType }, 403);

  const apiToken = Deno.env.get("PAST_QUESTIONS_API_TOKEN");
  if (!apiToken) return json({ error: "Past questions are temporarily unavailable. Please try again later." }, 503);
  const upstreamExamType = examType === "jamb" ? "utme" : examType.replaceAll("_", "-");
  const url = new URL("https://past-questions-api.onrender.com/api/questions");
  url.searchParams.set("examYear", year);
  url.searchParams.set("examType", upstreamExamType);
  url.searchParams.set("subject", subject);

  try {
    const upstream = await fetch(url, { headers: { Accept: "application/json", Authorization: `Bearer ${apiToken}` } });
    if (!upstream.ok) return json({ error: "Past questions are temporarily unavailable. Please try again later." }, 502);
    const payload = await upstream.json().catch(() => null);
    return payload
      ? json(payload)
      : json({ error: "Past questions are temporarily unavailable. Please try again later." }, 502);
  } catch {
    return json({ error: "Past questions are temporarily unavailable. Please try again later." }, 502);
  }
});
