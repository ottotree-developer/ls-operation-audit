# LS Operation Audit

Digital replacement for the paper "Outlet Inspection Checklist" (LS-OPS-INS-01). Auditors take
the audit on a phone — fully offline at the outlet if needed — attach photo evidence, sign off,
and it syncs to a shared dashboard and PDF report once back online.

## Setup (one-time)

1. **Create a Supabase project** at [supabase.com](https://supabase.com). Note the Project URL,
   anon key, and service role key from *Project Settings → API*.
2. **Run the schema migrations**: open the Supabase SQL editor and run, in order,
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql),
   [`supabase/migrations/0001b_repair_profiles.sql`](supabase/migrations/0001b_repair_profiles.sql)
   (idempotent safety net — only acts if `profiles` was ever recreated with the wrong shape via
   the Table Editor, e.g. missing its `id` column; a no-op otherwise),
   [`supabase/migrations/0002_grade_overall_result.sql`](supabase/migrations/0002_grade_overall_result.sql),
   [`supabase/migrations/0003_finding_rectified_date.sql`](supabase/migrations/0003_finding_rectified_date.sql),
   [`supabase/migrations/0004_audit_deletions.sql`](supabase/migrations/0004_audit_deletions.sql),
   then [`supabase/migrations/0005_roles_and_audit_types.sql`](supabase/migrations/0005_roles_and_audit_types.sql) (Admin/Auditor roles and ad-hoc checks), then [`supabase/seed.sql`](supabase/seed.sql) (seeds the outlet codes). If you already ran
   `0001_init.sql` before later migrations existed, just run the new ones on their own now — each
   is safe to run once against an existing project.
   - This also creates the `photos` private Storage bucket and its RLS policies — no separate
     Storage setup needed. (It also creates a `signatures` bucket that the app no longer uses —
     harmless to leave, or delete it from the Storage tab if you'd rather not have it.)
3. **Create the first auditor account**: in the Supabase dashboard, go to *Authentication → Users
   → Add user* (email + password, no self-signup in this app). Then insert a matching row in the
   `profiles` table (`id` = the auth user's id, `full_name` = their name) — either via the SQL
   editor or the Table Editor. This manual step is only needed once, to bootstrap your own login —
   every auditor after that can be added from inside the app itself (☰ menu → *Auditors* → *Add
   New Auditor*), which creates both the login and the profile row together.
4. **Environment variables**: copy `.env.local.example` to `.env.local` and fill in the three
   Supabase values from step 1.
5. **Run locally**:
   ```bash
   npm install
   npm run dev
   ```
   Open <http://localhost:3000> — you should be redirected to `/login`.
6. **Deploy on a company server**: see **IT-SETUP.md** (build, run, HTTPS, updates) and the optional `Dockerfile`.
7. **Or deploy to Vercel**: create a Vercel project pointing at this folder, add the same three env vars in
   Vercel's project settings (mark `SUPABASE_SERVICE_ROLE_KEY` as sensitive), and deploy.
7. **On each auditor's phone**: open the deployed URL, use "Add to Home Screen" to install it
   as an app, and grant camera permission the first time they capture a photo.
8. Fill in real outlet names at `/outlets` after first login (only outlet codes are seeded).

## Resetting a user's password (self-hosted Supabase)

On the server that runs the self-hosted Supabase stack (needs `docker` access and the app's
`.env.local`):

```bash
scripts/reset-password.sh --list                        # show all users and last sign-in
scripts/reset-password.sh someone@example.com           # set a random password and print it
scripts/reset-password.sh someone@example.com 'NewPass' # set a password you choose (min 6 chars)
```

The script updates the user in `auth.users`, then logs in through the auth API to confirm the new
password works. If the user is banned it says so instead of lifting the ban. If your container or
API port differs, override `DB_CONTAINER` (default `supabase-db`) or `API_URL` (default
`http://127.0.0.1:54321`).

## How the offline flow works

- Starting and filling out an audit never needs a connection — everything is written straight to
  the browser's local database (IndexedDB via Dexie), including captured photos.
- Once the device is back online, a background sync engine pushes queued changes to Supabase
  (Postgres rows + Storage uploads), with automatic retry/backoff on failure.
- The badge in the header ("3 pending sync", "All synced", etc.) shows sync status at a glance —
  tap it to retry immediately.
- The PDF report and the cross-outlet Dashboard read from Supabase, so they need the device to be
  online and the relevant audits to have finished syncing.

## Project structure

- `lib/checklist-template.ts` — the 81-item checklist content (single source of truth for the
  form UI, scoring, and the PDF report).
- `lib/offline/` — the offline-first core: Dexie schema (`db.ts`), local CRUD (`repository.ts`),
  and the sync engine (`sync-engine.ts`).
- `lib/pdf/` — the `@react-pdf/renderer` report document.
- `supabase/migrations/0001_init.sql` — database schema + Row Level Security policies.
- `app/audits/[auditId]/{section-a,section-b,photos,signoff}` — the audit-taking wizard.
- `app/dashboard`, `app/outlets/[outletId]/history` — cross-outlet overview and per-outlet history.
