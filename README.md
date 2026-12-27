# FITLOG

A single-owner fitness journal. The Next.js App Router serves a public sign-in shell. Personal records load only through authenticated server routes or a previously authorised device cache. There is no registration page.

## First installation

Use a **fresh, dedicated Supabase project**. The setup assumes exactly one confirmed email account and creates tables, functions and a private bucket named `progress`. Do not run it on a shared database.

1. In [Supabase Auth settings](https://supabase.com/docs/guides/auth/general-configuration), turn off **Allow new users to sign up** and anonymous sign-ins. Leave the email/password provider enabled. Disable unused providers.
2. In **Authentication → Users → Add user**, create your one account with a unique strong password and auto-confirm the email. Verify that email carefully before proceeding. Use the dashboard to recover account access if necessary.
3. In the SQL editor, run the **local** `fitlog-setup-private.sql` once. It contains all four migrations and the owner's private setup. Copy the returned `fitlog_owner_id`. Check that it matches the UUID of the user you created. A missing, unconfirmed or second user aborts this script. Review errors before retrying.
4. Alternatively, if you already applied all four migrations in `supabase/migrations` in filename order, run just `fitlog-private.sql` once. Do not apply both installation paths. The private files are delivered separately from Git. Keep a secure backup of them and your database. A public clone alone contains no owner's profile. For later versions apply only new migrations. If using the CLI after manual setup, reconcile migration history before pushing.
5. In Storage, confirm that **progress** is private. Keep the owner policies in place and remove any unrelated permissive bucket policies. See [database RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [private storage access](https://supabase.com/docs/guides/storage/security/access-control).
6. Configure the three required environment variables below. No privileged key is needed for tracking or photos.

## Local development

Use Node.js 22 and npm. Run from this directory.

```sh
npm ci
# Preserve any existing .env.local
test -f .env.local || cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Set variables in `.env.local` before signing in and restart after changing them. Never commit this file. The development server does not register the offline worker. For local Supabase, use Docker and `supabase start`, create the user in local Studio, then run the seed-only script after the CLI applies migrations. Global signup is disabled in the local config. The email provider must stay enabled for password sign-in.

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Project API URL from Connect |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key, or legacy anon key |
| `FITLOG_OWNER_ID` | Confirmed Auth UUID returned by setup |
| `SUPABASE_SECRET_KEY` | Optional server-only secret or legacy service role key for scheduled Web Push |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Optional Web Push pair |
| `VAPID_CONTACT` | Optional VAPID subject such as a valid mailto URI |
| `CRON_SECRET` | Optional long random token shared only with the scheduler |

The user API uses server-side Supabase sessions and HttpOnly cookies. The app checks the Auth UUID and the database allowlist independently. Keep privileged values out of all NEXT_PUBLIC variables. Vercel deployments use secure cookies. Use HTTPS and device locking. Sign out before anyone else uses your device.

## Vercel and custom domain

1. Import the GitHub repository into Vercel. The repo root is the app root. Use the Next.js preset, Node 22, the lockfile and the standard build command. Choose `main` for production.
2. Add the required [environment variables](https://vercel.com/docs/projects/environment-variables) to **Production**. Do not attach live credentials to untrusted preview builds or pull requests. Deploy. Redeploy after editing variables.
3. In **Settings → Domains**, [add your domain](https://vercel.com/docs/domains/working-with-domains/add-a-domain). Use the DNS records Vercel displays at your DNS provider and wait for verification and HTTPS. Redirect alternate hostnames to one canonical host. Set Supabase Auth's Site URL to that HTTPS origin and keep the redirect allowlist narrow.
4. In a private window, confirm that `/api/data` returns 401. Sign in, set any missing targets under Settings, log and delete a test entry, check sync, then sign out. Verify the mobile installation on the final domain. Offline data and notification subscriptions are origin-specific.

## Installation and offline use

- Android Chrome: use **Install FITLOG** when offered, or **Menu → Add to Home screen → Install**. [Chrome help](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid).
- iPhone: in Safari tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, then tap **Add**. [Apple instructions](https://support.apple.com/guide/iphone/turn-a-website-into-an-app-iph42ab2f3a7/ios).
- Launch from the icon while online, sign in and wait for **Synced**. Use **Update FITLOG** when a new worker is ready. Finish active forms first. Reopen online if the device has evicted site data.
- The service worker caches the shell and static assets only. IndexedDB stores an encrypted snapshot and pending actions. The non-exportable browser key lives in the same origin. This is a trusted-device cache. It does not protect against someone who controls an unlocked browser. Offline access lasts seven days from the last successful refresh. A rejected session locks the snapshot until sign-in. Signing out clears it and removes this device's push subscription.
- Weight, measurements, water, food, runs, workouts and other structured logs can be saved offline. Reopen the app online to finish pending uploads. Keep it open until synced. Do not clear site data with pending changes. Photo files and account changes require internet access.
- Each batch is atomic, with a permanent UUID receipt for retry safety. Independent entries merge by ID. Concurrent edits to one row use the last synced values. Separate same-date habit inserts merge nonempty totals. Avoid simultaneous edits to the same meal or workout on two devices. If sync pauses, export JSON before troubleshooting, verify connectivity and credentials, then retry.

## Reminders

All five reminders start disabled. In Settings choose times and allow notifications when prompted. Foreground checks run while the app is visible and connected. Times use the device time zone at save. Save again after travel. Weekly reviews run on Sundays.

For optional background Web Push, generate a pair with `npx web-push generate-vapid-keys`, configure the five optional variables, and redeploy. Schedule an HTTPS GET to `/api/reminders` every minute with the header `Authorization: Bearer <CRON_SECRET>`. Keep the token in the scheduler's secret store. On a Vercel plan supporting minute schedules, the following optional `vercel.json` uses the project's cron token. Check [schedule limits](https://vercel.com/docs/cron-jobs/usage-and-pricing) first.

```json
{"crons":[{"path":"/api/reminders","schedule":"* * * * *"}]}
```

With the scheduler running, select **Enable background delivery** on each supported installed device. A subscription suppresses foreground duplicates. Disable background delivery to switch back. Delivery depends on browser support, network and OS settings. A push contains the reminder name, so check your lock screen privacy settings. No notification contains measured values or photos.

## Tracking conventions

- Calendar dates use device local time. Weeks begin Monday. Daily measurements are averaged before weekly or monthly grouping. Current weight uses the latest dated reading, falling back to the configured start. The weekly rate compares adjacent seven-day means with at least two days of readings in each. Scale change cannot identify fat loss.
- Food quantities are serving multipliers. Open Nutrition to edit food values or create a food. Recipes use the current food catalog. Historical logs preserve their own nutrient snapshots. A blank fibre amount marks incomplete totals. Missing food days are excluded from intake averages. Calorie adherence counts logged days at or below the configured limit. Protein consistency uses the lower end of the target range. These are tracking rules, not dietary recommendations.
- The initial catalog uses [USDA SR Legacy](https://fdc.nal.usda.gov/download-datasets/) per 100 g, scaled for a 50 g egg. FoodData Central IDs appear in the library. The two labelled products use [Amul Fresh Paneer](https://www.bigbasket.com/pd/40329265/amul-fresh-paneer-block-500-g/) and [Nutrela Soy Chunks](https://www.bigbasket.com/pd/257382/nutrela-soya-chunks-1-kg-pouch/) estimates. Check current packaging. Homemade meals need your actual quantities, including oils.
- Running is manual. Pace uses total seconds divided by kilometres. Records use exact-distance runs only. Strength charts use maximum logged load per exercise per day. Subjective milestones use your own assessment. FITLOG never infers body fat or visible abs.
- Settings exports structured records as JSON. Photos are resized, stripped of metadata and saved as private WebP files. Open photos from Progress to save copies separately.

## Architecture and verification

`app/api` contains owner-checked HTTP handlers. `lib/model.ts` defines Zod contracts and TypeScript database types. `lib/metrics.ts` contains aggregation rules. `lib/store.ts` and `lib/cache.ts` coordinate device state and sync. `components` contains the screens and shared form, chart and dialog controls. The SQL migrations define owner-scoped foreign keys, indexes, RLS, receipts and device subscriptions.

```sh
npm test
npm run check
npm audit --omit=dev
npm start
```

`check` runs TypeScript, ESLint with zero warnings allowed and a production build. Use a fresh disposable PostgreSQL cluster for `tests/bootstrap.sql`, then apply all migrations and run `tests/rls.sql` with psql and ON_ERROR_STOP. The bootstrap creates stand-ins for Supabase system schemas. **Never run it on Supabase.**

For browser testing, use a disposable local Supabase instance with a seeded test account, installed Chrome and a production build. Start with `npm start -- -H 127.0.0.1 -p 3637`. Supply TEST_EMAIL, TEST_PASSWORD and FITLOG_DISPOSABLE_TEST=yes to `node tests/offline.mjs` in a separate terminal. The test writes five real entries, reloads offline, reconnects, compares counts and checks device sign-out. Never point it at production.
