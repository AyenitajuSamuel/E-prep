import { authenticatedUser, json } from "../_shared/billing.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  if (!await authenticatedUser(request)) return json({ error: "Sign in to continue." }, 401);
  const apiToken = Deno.env.get("PAST_QUESTIONS_API_TOKEN");
  if (!apiToken) return json({ error: "Past-question service is not configured." }, 503);
  const upstream = await fetch("https://past-questions-api.onrender.com/api/questions/subjects-years", {
    headers: { Accept: "application/json", Authorization: `Bearer ${apiToken}` },
  });
  const payload = await upstream.json().catch(() => null);
  return json(payload ?? { error: "Exam catalog returned an invalid response." }, upstream.status);
});
