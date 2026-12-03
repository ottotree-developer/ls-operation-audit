# LS Operation Audit — IT setup & update guide

**What it is:** a Next.js 16 web app (phone-first audit checklist, photo evidence, PDF reports, dashboard). The app server only renders pages and PDFs; **all data, logins and photos live in Supabase**, so the server needs outbound internet to the project's `*.supabase.co` address. Fonts are bundled — no other internet access is needed to build or run.

| Need | Detail |
|---|---|
| Server | Linux/Windows with **Node.js 20+** (22 tested), 1 GB RAM, port 3000 behind a reverse proxy |
| **HTTPS is mandatory** | The offline mode and "add to home screen" only work on `https://` addresses (nginx/IIS/Caddy + company certificate) |
| Supabase | A Supabase project (cloud, or self-hosted). Keep using the existing project to keep existing data |

## 1. Database (once)
In Supabase → SQL editor, run in this order: `supabase/migrations/0001_init.sql`, `0001b_repair_profiles.sql`, `0002_…`, `0003_…`, `0004_…`, `0005_roles_and_audit_types.sql`, then `supabase/seed.sql` (outlets). Skip any already run on the existing project. Then *Authentication → Users → Add user* (email + password) for the first login; the **first profile becomes Admin** (migration 0005), who can add auditors inside the app.

## 2. Settings (environment variables)
| Name | Where it comes from | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same page (anon / public key) | No |
| `SUPABASE_SERVICE_ROLE_KEY` | same page (service_role key) | **Yes** — server only, never commit, never send by email |

⚠ The two `NEXT_PUBLIC_…` values are built **into the app at build time**: set them *before* `npm run build`, and rebuild if they change. Copy `.env.local.example` to `.env.local` on the server and fill it in (or set them in the service/container settings).

## 3. Build and run
```
npm ci
npm run build
npm start            # listens on port 3000; run under pm2 / systemd / NSSM, and put HTTPS in front
```
Docker alternative: see the comments at the top of `Dockerfile`.
Check it works: open the HTTPS address → login page appears → sign in → Main Page lists the outlets.

## 4. Updating to a new version
1. **Back up** the current app folder (and note the version/date).
2. Copy/pull the new files over the app folder. **Keep** the server's `.env.local`; do not overwrite it.
3. If the update note says there is a **new migration** (a new `supabase/migrations/000X_….sql`), run it in the Supabase SQL editor **before** restarting.
4. `npm ci` → `npm run build` → restart the app (pm2 restart / systemctl restart / `docker build` + `docker run` again).
5. Test: log in, open an audit, open the Dashboard. Phones pick up the new version the next time they open the app online; unsynced drafts on phones are not lost.
**Rollback:** restore the backed-up folder, rebuild, restart. (Database changes are additive; ask the developer before undoing a migration.)

## 5. Operations notes
- **Backups:** the data is in Supabase — enable its backups (paid tier) or schedule a database export; also back up the `photos` storage bucket.
- **Sync problems:** the "N pending sync" badge in the top bar means a phone hasn't uploaded yet; "need attention" usually means a migration was missed.
- **Security:** keep `SUPABASE_SERVICE_ROLE_KEY` only on the server. If a key leaks, rotate it in Supabase → Project Settings → API and update the server setting.
