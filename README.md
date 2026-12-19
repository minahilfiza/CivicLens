# CivicLens — See it. Report it. Get it fixed.

**CivicLens** is an AI-powered civic issue reporting and government department coordination platform for Pakistan. Citizens submit geotagged photos, Gemini AI assists with hazard detection across 11 standardized categories, cases route automatically to configurable departments, officers upload mandatory after-repair evidence, and citizens verify completion.

## Architecture Note (Runtime)
This workspace runs on **React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + Express (`server.ts`)** (port 3000), integrating:
- **Supabase PostgreSQL, Authentication & Storage** (`@supabase/supabase-js`)
- **Google Gemini Vision** (`@google/genai` using `gemini-4-hydrogen`, server-side only)
- **Leaflet + React Leaflet + OpenStreetMap** (+ rate-limited server Nominatim proxy)
- **Recharts** analytics & **Zod** validation & **Vitest** automated tests

*(The SQL migrations, Zod schemas, business logic in `src/lib/logic/`, and React components are cleanly structured if you later migrate the Express `/api/*` handlers into Next.js 16 App Router / Vercel serverless functions.)*

## Three Role-Based Portals
- **Citizen Portal (`/citizen/*`)** — Dashboard, 5-step Report Wizard, Explore, Live Map, Track Report, My Reports, Notifications, News & Updates, Recently Fixed, Departments, Help, Profile & Alert Preferences, Security & Privacy, Repair Verification.
- **Government Officer Portal (`/officer/*`)** — Department- & jurisdiction-scoped Dashboard, Priority Queue, Case Detail, Inspections, Internal/Public Remarks, Mandatory After-Repair Evidence Upload, Flag `Needs Routing`.
- **Administrator Portal (`/admin/*`)** — All 16 sections: Overview, All Reports, Citizens, Officers (Supabase invite flow), Departments, Routing Rules, 11 Categories, Live Map, Moderation, News & Articles, Announcements, Notifications, Infrastructure Health (factual metrics), Recharts Analytics, Append-Only Audit Logs, and Non-Secret Settings.

## Project Structure
- `public/images/` — Original CivicLens SVG logos (horizontal, icon/favicon, white-on-dark)
- `supabase/migrations/` — Complete PostgreSQL schema (all 18 required tables + supporting tables), RLS, atomic RPCs, and storage buckets
- `supabase/seed.sql` — 3 cities (16 areas), 11 exact categories, 6 configurable starter departments, default routing rules (zero fake reports)
- `server.ts` & `server/` — Express API server, auth/RBAC middleware, Gemini client, Nominatim proxy, audit logger
- `src/lib/logic/` — Pure, Vitest-tested business logic (AI Zod validation, severity, priority, tracking codes, Haversine, duplicates, routing, status transitions, verification, analytics, factual health metrics)
- `src/pages/` — Public landing, Auth, Citizen, Officer, and Admin portals
- `tests/civiclens.test.ts` — Automated Vitest suite
- `docs/` — Master spec (`CIVICLENS_SPEC.md`), schema, env setup, security guide, demo script, and testing report

## Quick Start
```bash
npm install
cp .env.example .env.local   # fill in GEMINI_API_KEY and Supabase keys
npm run dev                  # starts Express + Vite on http://localhost:3000
```

## Checks & Testing
```bash
npm run lint     # TypeScript check (tsc --noEmit)
npm test         # Vitest unit & logic suite
npm run build    # Production Vite build
```

See `docs/ENV_SETUP.md`, `docs/DATABASE_SCHEMA.md`, `docs/SECURITY_AND_CREDENTIALS.md`, `docs/DEMO_GUIDE.md`, and `docs/FINAL_TESTING_REPORT.md` for complete details.

## Vercel Deployment Notes
To deploy publicly on Vercel, configure the same environment variables in Vercel Project Settings, run the Supabase migrations once, and wrap the Express route handlers in `server/routes/*` as Vercel Serverless Functions (or migrate routes into Next.js App Router). Do not commit `.env.local` or expose `SUPABASE_SERVICE_ROLE_KEY` / `GEMINI_API_KEY` to browser code.
