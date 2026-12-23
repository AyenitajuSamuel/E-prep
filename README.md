# iWanPass

iWanPass helps students prepare for exams with past questions, AI-generated quizzes, and progress tracking.

## Run locally

1. Install Node.js 22.12 or newer and run `npm ci`.
2. Copy `.env.example` to `.env.local` and replace the placeholders you need. The two `VITE_SUPABASE_*` values load the app and authentication. Past-question subjects and years also require `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `PAST_QUESTIONS_API_TOKEN` on the local server; otherwise the five exam names appear but their subjects cannot load. Gemini needs its own server key.
3. Run `npm run dev:full` for signup and quiz flows. Payment checkout and verification run through the Supabase Edge Functions. This local server starts Vite and the `/api` handlers together at `http://localhost:3000`, without linking Vercel. The Vite-only `npm run dev` command does not serve `/api` routes. Restart after changing environment values.

If port 3000 is occupied in PowerShell, run `$env:LOCAL_DEV_PORT='3001'; npm run dev:full` and use port 3001 for the browser, payment return origin, and any HTTPS tunnel.

Use `.env.local` for your local values. Keep `.env.example` as the committed list of variable names; do not commit `.env.local`, `.env`, or production credentials. For the deployed site, set the same applicable values in Vercel Project Settings → Environment Variables for the appropriate environment and create a new deployment after changing them. Keep only the two public Supabase values under `VITE_`. Rotate any past-question or Gemini keys previously exposed through `VITE_` variables and use the server-only names in `.env.example`.

## Auth email links

In Supabase Authentication → URL Configuration, allow `http://localhost:3000/auth` for sign-up confirmation and `http://localhost:3000/reset-password` for password recovery. Add the equivalent URLs for each deployed origin. Set the Site URL to the correct deployment origin. If you use custom email templates, ensure they honor the redirect URL passed by the app.

## App-managed single session

The app limits each account to one active app session without the Supabase Pro setting. Before deploying the frontend changes, apply [`supabase/migrations/202612140001_app_managed_sessions.sql`](supabase/migrations/202612140001_app_managed_sessions.sql) to the Supabase project in the SQL Editor or with the Supabase CLI. A new sign-in replaces the prior session; the previous app signs out and its requests are rejected by database policies on RLS-enabled tables and by authenticated server APIs. Page refreshes keep the same Supabase session and do not claim a new slot.

## Brand password reset emails

Password reset emails are sent by Supabase Auth; the sender name and address cannot be changed in this frontend or in Vercel environment variables.

1. Set up a verified sending address with an SMTP email provider, such as `no-reply@iwanpass.com` if you control that domain. Follow the provider's DNS instructions for SPF, DKIM, and DMARC.
2. In the Supabase project dashboard, open **Authentication → SMTP Settings**, enable custom SMTP, and enter the provider's host, port, username, and password. Set **Sender name** to `iWanPass` and **Sender email** to the verified address. Keep SMTP credentials in Supabase, not in this repository.
3. Open **Authentication → Email Templates → Reset Password**. Set the subject to `Reset your iWanPass password` and paste the contents of [`supabase/templates/recovery.html`](supabase/templates/recovery.html) into the template body. Keep `{{ .ConfirmationURL }}` unchanged so the reset link works.
4. Request a reset email and check its From name and address, subject, appearance, and link to `/reset-password`.

Supabase's default sending service cannot provide an iWanPass sender address. For new free-tier projects using the default service, Supabase also restricts template edits; custom SMTP allows branded templates.

The selected student category is saved in Supabase Auth user metadata as `category`, alongside `full_name`. It is not a column in the current `profiles` table.

## Trials and paid access

At signup, students can choose a three-day free trial or go directly to paid plans after email confirmation. The trial runs for exactly 72 hours from the account's original signup time; accounts that choose direct paid signup do not receive trial access. AI and PDF quizzes are available during the trial or while any exam plan is active. Past questions require an active plan for the selected exam.

Students buy access separately for each supported exam. One plan unlocks past questions for its exam body only. Prices are:

| Exam | Monthly | Yearly |
| --- | ---: | ---: |
| Common Entrance, Junior WAEC, WAEC, NECO, or JAMB | ₦500 | ₦5,000 |

Administrators can grant an existing account one month or one year of access to a selected exam from `/uzorisadmin`. The grant starts when no access is active, or extends the current expiry for that exam. The API verifies the signed-in user's `admin` role; apply [`supabase/migrations/202612110003_admin_exam_access.sql`](supabase/migrations/202612110003_admin_exam_access.sql) before using this feature.

Paystack offers hosted checkout. One verified payment grants one month or one year of access for the selected exam. Payments are manual; there is no automatic charge. A renewal extends the current expiry for that exam. The Edge Functions own prices, verify gateway results, and apply each order only once. The frontend never marks a redirect as payment success. Existing unexpired all-exam memberships are copied into exam entitlements by the migration below and remain active through their original expiry.

### Test a gateway from the local app

1. Apply the SQL migrations below to a test Supabase project. Payment keys are configured as Supabase Edge Function secrets; they do not go in `.env.local`.
2. Deploy `create-paystack-checkout`, `verify-paystack-payment`, and `paystack-webhook`. Set the Supabase secrets `PAYMENTS_ENABLED=true`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, and `APP_URL` (the app's public origin). Set `PAYMENTS_ENABLED=false` in Supabase and the server API environment to pause checkout across both payment routes. For local browser testing, expose the local app through a public HTTPS tunnel and set `APP_URL` to that tunnel origin.
3. Set Paystack's webhook URL to `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`. If testing locally, open the app through the tunnel before signing in and allow `<tunnel-origin>/auth` in Supabase Auth redirect settings.
4. Create a test account, choose an exam and billing period on `/subscription`, then use Paystack's test details. Confirm the callback page and the matching `payments.status` and `exam_entitlements` rows. Repeat for another exam and confirm its access is independent. Cancel another checkout and confirm it does not grant access.

Before testing real payments:

1. Apply [`supabase/migrations/202611270001_billing.sql`](supabase/migrations/202611270001_billing.sql), the existing trial and payment migrations, and then [`supabase/migrations/202612110001_exam_specific_access.sql`](supabase/migrations/202612110001_exam_specific_access.sql), [`supabase/migrations/202612110002_edge_exam_billing.sql`](supabase/migrations/202612110002_edge_exam_billing.sql), [`supabase/migrations/202612110003_admin_exam_access.sql`](supabase/migrations/202612110003_admin_exam_access.sql), [`supabase/migrations/202612140001_app_managed_sessions.sql`](supabase/migrations/202612140001_app_managed_sessions.sql), [`supabase/migrations/202612140002_payment_action_limits.sql`](supabase/migrations/202612140002_payment_action_limits.sql), and [`supabase/migrations/202612150001_waec_jamb_bundle.sql`](supabase/migrations/202612150001_waec_jamb_bundle.sql). These migrations support exam-specific billing, admin-granted access, one active app session, per-account checkout and verification limits, and bundle pricing and activation.
2. Set `PAYMENTS_ENABLED=true`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, and `APP_URL` as Supabase Edge Function secrets, for example with `supabase secrets set PAYMENTS_ENABLED=true PAYSTACK_SECRET_KEY=sk_test_... PAYSTACK_WEBHOOK_SECRET=whsec_... APP_URL=https://iwanpass.com`. Set `PAYMENTS_ENABLED=false` in Supabase and the server API environment to pause checkout across both payment routes. Use Paystack test keys first; keep secrets out of Vercel frontend variables and `.env.local`.
3. Confirm the frontend Supabase URL matches the intended project. Deploy `verify-paystack-payment` and `paystack-webhook` before `create-paystack-checkout`, from the same revision including `_shared/billing.ts`. Configure Paystack's webhook URL as `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`.
4. In Paystack test mode, check both monthly and yearly bundle payments through entitlement activation, alongside separate exam plans. Verify only the purchased exam unlocks, renewals extend that exam's expiry, and the same payment cannot grant access twice. Test cancelled and pending payments before switching to live keys.

For a full local payment test, expose port 3000 with a public HTTPS tunnel and set Supabase's `APP_URL` to that origin. Open the app through the tunnel URL from the beginning so the session is available after Paystack redirects back. The webhook still goes directly to the Supabase Edge Function. The API enforces exam-specific past-question access and the trial period for AI/PDF quizzes. The PDF extraction endpoint on the separate Render service is outside this repository; access is enforced when generating PDF quiz questions.

Run `npm test` for auth validation and component tests, and `npm run build` for the production bundle. A live Supabase project is needed to verify email delivery, confirmation links, and password recovery end to end.
