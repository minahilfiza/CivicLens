# Environment Setup Guide (`docs/ENV_SETUP.md`)

Copy `.env.example` to `.env.local` (or `.env`) for local development, or configure the variables in the **Settings > Secrets** panel in AI Studio. Never commit secret keys to Git.

## Required Variables

| Variable | Scope | Description |
|---|---|---|
| `GEMINI_API_KEY` | **Server only** | Google Gemini API key used by `server/lib/gemini/detectIssue.ts` with `@google/genai` (`gemini-4-hydrogen`). |
| `APP_URL` | Server | Public URL of the app (used for password reset redirects). |
| `NEXT_PUBLIC_SUPABASE_URL` | Client-safe | Your Supabase project URL (`https://<project-ref>.supabase.co`). *(Also reads `VITE_SUPABASE_URL` / `SUPABASE_URL`.)* |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client-safe | Your Supabase anon / publishable key. *(Also reads `VITE_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY`.)* |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Supabase service-role key for server-side admin checks, routing, uploads, and officer invites. **Never prefix with `VITE_` or `NEXT_PUBLIC_`.** |
| `REPORT_DAILY_LIMIT` | Server (optional) | Maximum reports per citizen per 24 hours (defaults to `10`). |
| `NOMINATIM_USER_AGENT` | Server (optional) | Identifying header for OpenStreetMap Nominatim reverse geocoding. |

## Supabase Setup Steps
1. Create a Supabase project at `https://supabase.com`.
2. In **SQL Editor**, run in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_and_storage.sql`
   - `supabase/seed.sql`
3. In **Authentication > URL Configuration**, set your Site URL and add `/reset-password` and `/login` to allowed Redirect URLs.
4. To promote your first Administrator account, sign up via `/signup`, then run in **SQL Editor**:
   ```sql
   UPDATE public.profiles SET role = 'admin', account_status = 'active' WHERE email = 'your-admin-email@example.com';
   ```
5. To schedule the 7-day auto-closure rule automatically, schedule `SELECT public.close_expired_verifications();` daily using Supabase `pg_cron` (or click **Run Verification Sweep Now** in Admin → Settings).
