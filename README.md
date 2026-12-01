# Masroofy | مصروفي — Your Money. Your Control.

Personal finance web app, Arabic (default, RTL) and English (LTR). Next.js 15 (App Router) + TypeScript + Tailwind CSS 3.
Runs **today with no backend** (browser storage, "local mode") and switches to **Supabase Auth + Postgres with Row Level Security** by setting two environment variables.

## Run it

```bash
cd ~/masroofy
npm install
npm run dev          # http://localhost:3000
# production:  npm run build && npm start
npm test             # 29 unit tests for all money logic
npm run typecheck
npm run e2e          # browser test (needs `npm start -- -p 3100` running and Chrome at /usr/bin/google-chrome)
```

Open the app, then either **Create account** (real empty account, nothing pre-filled) or **Try the demo** (optional sample data, flagged with a banner).

## Local mode vs Supabase mode

| | Local mode (no env vars) | Supabase mode |
|---|---|---|
| Switch | default | `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` set |
| Auth | accounts in browser storage (PBKDF2 hash) | Supabase Auth (email + password, reset by email) |
| Data | browser localStorage, per-user key | Postgres, RLS on every private table |
| Isolation | convenience only, **not a security boundary** | enforced by the database |
| Password reset | no email server: enter email, choose new password | emailed link → `/reset-password` |

The single switch is `src/lib/supabase.ts` (`isSupabaseConfigured`). All data access goes through the `Repository` interface (`src/lib/data/repository.ts`) with two implementations: `local.ts` and `supabase-repo.ts`.

## Supabase setup (exact steps)

1. Create a project at supabase.com (region closest to users, e.g. Frankfurt/Bahrain). Save the database password.
2. **SQL Editor → run, in order, each file from `supabase/migrations/`:**
   `0001_schema.sql`, `0002_rls.sql`, `0003_new_user.sql`, and (development only) `0004_dev_simulate_plan.sql`.
   Or with the CLI: `supabase link --project-ref <ref> && supabase db push`.
3. **Authentication → Providers → Email**: enabled. Decide on "Confirm email" (on = users confirm before first login; the app shows a message).
4. **Authentication → URL Configuration**: Site URL = your deployed URL (or `http://localhost:3000`); add Redirect URLs `…/login` and `…/reset-password`.
5. **Project Settings → API**: copy *Project URL* and *anon public* key into `.env.local` (copy `.env.example`). Never put the `service_role` key in this app.
6. Restart the dev server. The sign-up screen now creates real Supabase users; the trigger in `0003` creates the profile plus default categories and accounts.
7. To test isolation: create two users, add data to each, then in SQL Editor run `select count(*) from transactions;` as each user via the API (or the Table Editor's "role: authenticated" impersonation): each sees only their own rows.
8. Before launch: drop `public.simulate_plan` and leave `NEXT_PUBLIC_ALLOW_PLAN_SIMULATION` unset. Plans then only change through the `subscriptions` table (admin / future payment webhook); the `sync_plan` trigger updates `profiles.plan`.

> Status: the Supabase migrations and client code are written and type-checked, but **have not been run against a real Supabase project** (no credentials existed). Expect to fix small things on first run; steps 6–7 are the acceptance test.

## Architecture

```
src/app/                 routes: / (landing), /login, /register, /forgot-password, /reset-password, /app/* (dashboard, transactions, budgets, debts, goals, reports, settings)
src/lib/finance/         pure, tested calculations (money, dates, periods, totals, balances, budgets, debts, goals, recurring, CSV)
src/lib/plans.ts         freemium entitlements: one place decides what Free vs Premium may do
src/lib/data/            Repository interface, local + Supabase implementations, store (optimistic updates), demo data
src/lib/auth/            auth provider (local or Supabase)
src/lib/i18n/            [ar, en] dictionary, RTL/LTR, Intl number/date/currency formatting
src/components/          ui primitives, charts (hand-built SVG/CSS, no chart library), layout shell, dialogs/forms
supabase/migrations/     schema + RLS + signup trigger
```

Future-ready pieces already in the schema: `tenants` (+ `profiles.tenant_id`) for white-label, `plans` / `subscriptions` / `promotions` for subscription management and offers, `usage_events` for analytics, `currencies` / `exchange_rates` / `*.currency` for multi-currency, `profiles.role` + `is_admin()` for an admin dashboard. Repository interface makes a React Native app reuse the same logic and database.

## Freemium (no payment gateway)

Free: 50 transactions per calendar month, one overall budget, 5 debts, basic dashboard + monthly/category reports, CSV export.
Premium: unlimited transactions, per-category budgets, unlimited debts, savings goals, recurring transactions, advanced analytics (comparison, cash flow, savings growth), PDF export.
In the MVP, Settings → Subscription flips the plan for evaluation (local mode and demo always; Supabase mode only if the dev function is installed and enabled).

## Notes and limits

- Amounts accept Latin and Arabic-Indic digits and `٫`/`٬` separators. Arabic UI uses `ar-EG` formatting (Arabic-Indic digits).
- PDF export uses the browser's print dialog ("Save as PDF") so Arabic shapes correctly; no PDF library needed.
- Receipts are resized to ≤900px JPEG and stored inline (small). Move to Supabase Storage for scale.
- Debt payments and goal contributions can optionally move an account's balance; creating a debt does not (record the cash movement as a transaction if you want it in balances).
- Cloud backup (Premium) = the Supabase mode itself; a JSON backup/restore is available to everyone in Settings.
- No bank connections, no real payments.

## Mobile width (390px) check status

Checked at 390px, in Arabic and English, light and dark: landing, login, register, forgot/reset password, dashboard (incl. year tab), transactions, budgets, debts, goals, reports, settings, the Add sheet and the New goal sheet. No screen scrolls sideways (automated overflow test) and the screenshots were looked at. A dashboard overflow found along the way was fixed.
Phone layout notes: transaction rows use a three-dot menu (edit, duplicate, delete) on phones; the dashboard period tabs fit on one line; budget and debt amount rows are tight.
Not checked at 390px: Arabic light/English dark for every screen individually (spot-checked), the upgrade/pricing dialogs, and the filters dropdowns once open.
