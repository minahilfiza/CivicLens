# Security & Credentials Guide (`docs/SECURITY_AND_CREDENTIALS.md`)

## Key Safeguards Implemented
- **Server-Only Secrets:** `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are read exclusively inside `server/` and never bundled into browser code or returned by `/api/config/public`.
- **No API-Key UI:** Users are never asked to paste secrets into the browser interface.
- **Role & Privilege Protection:** Public signup always creates `citizen` accounts (enforced by the PostgreSQL `on_auth_user_created` trigger). A `BEFORE UPDATE` trigger (`protect_profile_privileges`) blocks non-admin users from altering `role`, `department_id`, `officer_verified`, or `account_status`.
- **Server-Side Verification:** Every protected Express route verifies the Supabase JWT Bearer token and reads the caller's role and department directly from `public.profiles`.
- **Row Level Security:** Enabled on all 21 tables in `0002_rls_and_storage.sql`. Internal officer remarks (`is_internal = true`) are hidden from citizens and public tracking endpoints.
- **Append-Only Audit Trail:** `audit_logs` rejects `UPDATE` and `DELETE` via trigger.
- **Image Upload Safety:** Both client and server restrict uploads to `image/jpeg`, `image/png`, and `image/webp` at max **5 MB**.
- **Privacy Protections:** No CNIC fields are collected. Anonymous reports hide identity everywhere publicly. Public maps use rounded coordinates (~110 m). Community comments automatically redact common emails, Pakistani phone numbers, and CNIC patterns.
- **Rate Limiting:** Global `/api` rate limiting via `express-rate-limit`, Nominatim 1 req/sec proxied throttling with caching, and a configurable **10 reports/citizen/24h** submission limit.
- **Git Protection:** `.gitignore` ignores `.env*` while keeping placeholder-only `.env.example`.

## Honest External Service Notes
- Do not claim live government department API connections unless formally integrated with official credentials.
- Email confirmations and password-reset emails depend on configuring SMTP in Supabase Authentication.
