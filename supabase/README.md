# Cloud mode (Supabase)

The app runs in one of two modes, decided only by configuration:

| | Local mode (default) | Cloud mode |
|---|---|---|
| Switch | `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` both empty | both set |
| Accounts | created on the device, stored in `localStorage` | Supabase Auth: email + password and Google |
| Data | `localStorage` on that browser | Postgres in your Supabase project, one row set per user, protected by RLS |
| Backup | JSON export / import | JSON export / import (replaces all cloud rows for that user) |

If only one of the two variables is set the app stays in local mode, so a half-finished
configuration never leaves people with a sign-in page that cannot work.

Nothing in this repository contains a secret. The anon key is a public key and is meant to
ship in the browser bundle; the database is protected by row level security. Never put the
`service_role` key, the database password or the Google client secret into this repository.

---

## 1. Create the database (once)

1. Supabase dashboard > **SQL Editor** > **New query**.
2. Paste the whole of [`setup.sql`](./setup.sql).
3. **Run**. It is one transaction: either everything is created or nothing is.
4. Success shows one row: `result = masroofy setup complete`, `tables_created = 17`.

`setup.sql` is generated from `migrations/*.sql` by `scripts/build-sql.sh`; edit the
migrations, not the generated file.

## 2. Auth URL configuration (once)

Dashboard > **Authentication** > **URL Configuration**.

* **Site URL**: `https://ahmedmahgoub295.github.io/masroofy-demo/`
* **Redirect URLs** (add each one):
  * `https://ahmedmahgoub295.github.io/masroofy-demo/**`
  * `http://localhost:3000/**`

Why the sub-path: GitHub Pages serves this project from `/masroofy-demo/`, and the app asks
Supabase to return people to `https://ahmedmahgoub295.github.io/masroofy-demo/app/`. Supabase
only redirects to URLs on the allow list, so the `/**` entry under that path is what makes
sign-in and confirmation links come back to the app instead of being refused. If the site
later moves to a custom domain, add `https://<that-domain>/**` as well.

The Site URL is what confirmation and password-reset links fall back to when no redirect is
given. Leaving it at the default `http://localhost:3000` means those links point at a laptop
that is not running the site.

## 3. Email sign-up

Dashboard > **Authentication** > **Sign In / Providers** > **Email**.

* **Confirm email** is on for new projects. With it on, a new account gets a confirmation
  mail and cannot sign in until the link is opened. The link returns to the app path.
* Open confirmation and password-reset links in the same browser that started them. The app
  uses the PKCE flow, so the code verifier lives in that browser's storage; opening the link
  on another device fails with an error rather than signing in.
* Turn **Confirm email** off only if you accept that anyone can register with an address they
  do not own.

## 4. Google sign-in

1. Google Cloud Console > **APIs & Services** > **OAuth consent screen**: configure it, and
   while the app is in testing add each Google account that should be able to sign in.
2. **Credentials** > **Create credentials** > **OAuth client ID** > **Web application**.
   * Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
     (this is Supabase's callback, not the site URL).
3. Supabase dashboard > **Authentication** > **Sign In / Providers** > **Google**: enable it,
   paste the **Client ID** and **Client Secret**, save. The secret is typed only there.
4. Add `https://ahmedmahgoub295.github.io` (and `http://localhost:3000` for local work) under
   **Authorized JavaScript origins** if Google asks for them.

The app shows the Google button only in cloud mode, only on the login and register pages, and only when
`NEXT_PUBLIC_GOOGLE_ENABLED=true` is set at build time. Leave that off until this step is done, so the
deployed site never shows a button that fails. Switching Google on later is: enable the provider here,
then add the repository variable `NEXT_PUBLIC_GOOGLE_ENABLED` = `true` and redeploy. Nothing else changes.

## 5. Switch the deployed site to cloud mode

The Pages workflow reads two **repository variables**, not secrets:

Repository > **Settings** > **Secrets and variables** > **Actions** > **Variables**:

* `NEXT_PUBLIC_SUPABASE_URL` = `https://<project-ref>.supabase.co`
* `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the `anon public` key

Then re-run **Deploy to Pages** (Actions > Deploy to Pages > Run workflow). Values are baked
in at build time, so a redeploy is required after changing them. Delete both variables and
redeploy to go back to local mode.

Order matters on a fresh project: run the SQL, set the Site URL and redirect URLs, then
enable Google. With the keys deployed but the SQL missing, the sign-in page loads but nobody
can get past it: there are no tables to load and no profile row.

## 6. Backup export and import

Settings > **Download backup (JSON)** writes a version 2 file with every row the user owns
plus their settings and a per-table count. **Restore from backup** validates the file, shows
the counts, and then replaces all current data. It behaves the same in both modes:

* Local mode replaces the device data.
* Cloud mode upserts the file's rows first and only then deletes rows that are not in the
  file, so a failed restore leaves the previous data in place.
* Ids that are not UUIDs (older backups) are remapped consistently so the same file also
  loads into Postgres.

## 7. Security notes and known limits

* Table privileges are granted explicitly in `0005_grants.sql`: `authenticated` gets DML on the data
  tables, `anon` gets nothing on them (every policy is `to authenticated`), and `service_role` gets all.
  Without those grants the API answers 42501 permission denied even though the tables and policies exist.
* Every private table carries `user_id` and has RLS enabled; a user can only read and write
  their own rows. Foreign keys that point at another user's row are rejected by trigger, and
  a user cannot change their own `plan` or `role` through the API.
* `simulate_plan(text)` is an optional development function that lets the Settings page flip
  Free/Premium without a payment gateway. Any signed-in user can call it through the API, so
  drop it before real users: `drop function public.simulate_plan(text);`
* Plan limits (for example 50 transactions per month on Free) are enforced in the client
  only. They are a product limit, not a security boundary.
* The app never asks for a database password, a `service_role` key or the Google secret.

## 8. Testing without a Supabase account

```
npm test                                              # unit tests (finance, backup, ...)
python3 supabase/tests/rls_test.py                    # SQL + RLS on a throwaway Postgres
POSTGREST=/path/to/postgrest sh supabase/tests/run.sh # RLS + the app's data layer over PostgREST
```

`rls_test.py` loads a small Supabase-compatible shim (`auth.uid()`, the roles), applies
`setup.sql` in one go, and then checks isolation, ownership, escalation and the sign-up
trigger. `run.sh` adds PostgREST and runs the real `supabase-repo` code against it.
