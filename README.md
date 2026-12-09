# iWanPass

iWanPass helps students prepare for exams with past questions, AI-generated quizzes, and progress tracking.

## Run locally

1. Install Node.js 22.12 or newer and run `npm ci`.
2. Copy `.env.example` to `.env.local` and replace the placeholders you need. The two `VITE_SUPABASE_*` values load the app and authentication. Past-question subjects and years also require `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `PAST_QUESTIONS_API_TOKEN` on the local server; otherwise the five exam names appear but their subjects cannot load. Gemini needs its own server key.
3. Run `npm run dev:full` for signup, quiz, and payment flows. This local server starts Vite and the `/api` handlers together at `http://localhost:3000`, without linking Vercel. The Vite-only `npm run dev` command does not serve `/api` routes. Restart after changing environment values.

If port 3000 is occupied in PowerShell, run `$env:LOCAL_DEV_PORT='3001'; npm run dev:full` and use port 3001 for the browser, payment return origin, and any HTTPS tunnel.

Use `.env.local` for your local values. Keep `.env.example` as the committed list of variable names; do not commit `.env.local`, `.env`, or production credentials. For the deployed site, set the same applicable values in Vercel Project Settings → Environment Variables for the appropriate environment and create a new deployment after changing them. Keep only the two public Supabase values under `VITE_`. Rotate any past-question or Gemini keys previously exposed through `VITE_` variables and use the server-only names in `.env.example`.

## Auth email links

In Supabase Authentication → URL Configuration, allow `http://localhost:3000/auth` for sign-up confirmation and `http://localhost:3000/reset-password` for password recovery. Add the equivalent URLs for each deployed origin. Set the Site URL to the correct deployment origin. If you use custom email templates, ensure they honor the redirect URL passed by the app.

## Brand password reset emails

Password reset emails are sent by Supabase Auth; the sender name and address cannot be changed in this frontend or in Vercel environment variables.

1. Set up a verified sending address with an SMTP email provider, such as `no-reply@iwanpass.com` if you control that domain. Follow the provider's DNS instructions for SPF, DKIM, and DMARC.
2. In the Supabase project dashboard, open **Authentication → SMTP Settings**, enable custom SMTP, and enter the provider's host, port, username, and password. Set **Sender name** to `iWanPass` and **Sender email** to the verified address. Keep SMTP credentials in Supabase, not in this repository.
3. Open **Authentication → Email Templates → Reset Password**. Set the subject to `Reset your iWanPass password` and paste the contents of [`supabase/templates/recovery.html`](supabase/templates/recovery.html) into the template body. Keep `{{ .ConfirmationURL }}` unchanged so the reset link works.
4. Request a reset email and check its From name and address, subject, appearance, and link to `/reset-password`.

Supabase's default sending service cannot provide an iWanPass sender address. For new free-tier projects using the default service, Supabase also restricts template edits; custom SMTP allows branded templates.

The selected student category is saved in Supabase Auth user metadata as `category`, alongside `full_name`. It is not a column in the current `profiles` table.

## Trials and paid access

At signup, students can choose a three-day free trial or go directly to paid plans after email confirmation. The trial runs for exactly 72 hours from the account's original signup time, including accounts created before this release; accounts that choose direct paid signup do not receive trial access. Trial users can choose one subject per exam body and practice it as often as they like. After the trial expires, quiz and study-recommendation API access requires a paid plan. AI/PDF quizzes and dashboard performance analytics require paid access even during the trial.

The paid plan unlocks all five exams regardless of the primary exam chosen at checkout. The primary exam determines the price:

| Primary exam | Monthly | Yearly subsidized | Original yearly |
| --- | ---: | ---: | ---: |
| Common Entrance or Junior WAEC | ₦500 | ₦5,000 | ₦10,000 |
| WAEC, NECO, or JAMB | ₦600 | ₦6,200 | ₦14,400 |

OPay, Paystack, and Flutterwave offer hosted checkout. One verified payment grants one month or one year, depending on the selected period. Payments are manual; there is no automatic charge. A renewal extends the current paid expiry by the selected period. The server owns prices, verifies gateway results, and applies each order only once. The frontend never marks a redirect as payment success.

### Test a gateway from the local app

1. Apply the three SQL migrations below to a test Supabase project. In `.env.local`, add its `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, `PAYMENTS_ENABLED=true`, and the chosen provider's test credentials from `.env.example`. Keep secret keys free of the `VITE_` prefix.
2. Start `npm run dev:full`. For a complete callback and webhook test, expose its port through a public HTTPS tunnel and set `PAYMENT_RETURN_ORIGIN` to the tunnel origin. Restart the local server after changing `.env.local`.
3. Open the tunnel URL in your browser before signing in, allow `<tunnel-origin>/auth` in Supabase Auth redirect settings, and set the provider's test webhook URL to `<tunnel-origin>/api/webhooks/<provider>`. OPay receives its callback URL during checkout.
4. Create a direct-paid test account, choose an exam, monthly or yearly billing, and a gateway on `/subscription`. Use the provider's test payment details. Confirm the return page, `payment_orders.status`, `memberships.paid_until`, and access to all five exams. Cancel another checkout and confirm it does not grant access.

Before testing real payments:

1. Run [`supabase/migrations/20261123_student_pro_payments.sql`](supabase/migrations/20261123_student_pro_payments.sql), then [`supabase/migrations/20261123_exam_plans_trial.sql`](supabase/migrations/20261123_exam_plans_trial.sql), then [`supabase/migrations/20261123_starter_subjects.sql`](supabase/migrations/20261123_starter_subjects.sql) in the Supabase SQL Editor. These create the payment records, exam and billing choices, memberships, and trial subject selections.
2. Set the server-only variables listed in [`.env.example`](.env.example) in Vercel Project Settings → Environment Variables. Use test keys initially. Set `PAYMENT_RETURN_ORIGIN` to the deployed app origin, such as `https://app.iwanpass.com` (no trailing path). Do not prefix payment secrets or `SUPABASE_SERVICE_ROLE_KEY` with `VITE_`.
3. Configure Paystack's webhook URL as `https://app.iwanpass.com/api/webhooks/paystack` and its signing secret. Configure Flutterwave's webhook URL as `https://app.iwanpass.com/api/webhooks/flutterwave` with the same secret hash as `FLUTTERWAVE_WEBHOOK_HASH`. OPay receives `https://app.iwanpass.com/api/webhooks/opay` as `callbackUrl` when checkout starts.
4. Set `PAYMENTS_ENABLED=true` in a test deployment, redeploy, and make a test monthly and yearly payment through each provider. Verify all five exams unlock, renewals extend `memberships.paid_until`, and the same order cannot extend access twice. Test cancelled and pending payments. Then switch to live keys and `OPAY_ENV=live` when ready.

For a full local gateway test, expose port 3000 with a public HTTPS tunnel and set `PAYMENT_RETURN_ORIGIN` to that tunnel origin. Open the app through the tunnel URL from the beginning so the session is available after payment redirect. Allow the tunnel's `/auth` URL in Supabase Auth redirect settings and configure Paystack and Flutterwave test webhooks at the tunnel URL. OPay receives the callback URL from checkout. The API enforces trial expiry and the one-subject trial limit at the quiz request. The PDF extraction endpoint on the separate Render service is outside this repository; paid access is enforced when generating PDF quiz questions.

Run `npm test` for auth validation and component tests, and `npm run build` for the production bundle. A live Supabase project is needed to verify email delivery, confirmation links, and password recovery end to end.
