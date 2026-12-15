import { authenticatedUser, json } from "../_shared/billing.ts";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return json({});
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  if (!await authenticatedUser(request)) return json({ error: "Sign in to continue." }, 401);
  const apiToken = Deno.env.get("PAST_QUESTIONS_API_TOKEN");
  if (!apiToken) return json({ error: "Past questions are temporarily unavailable. Please try again later." }, 503);
  try {
    const upstream = await fetch("https://past-questions-api.onrender.com/api/questions/subjects-years", {
      headers: { Accept: "application/json", Authorization: `Bearer ${apiToken}` },
    });
    if (!upstream.ok) return json({ error: "Could not load exam options. Please try again later." }, 502);
    const payload = await upstream.json().catch(() => null);
    return payload
      ? json(payload)
      : json({ error: "Could not load exam options. Please try again later." }, 502);
  } catch {
    return json({ error: "Could not load exam options. Please try again later." }, 502);
  }
});
