# CivicLens Demonstration Guide (`docs/DEMO_GUIDE.md`)

A step-by-step script for presenting **CivicLens** (*See it. Report it. Get it fixed.*) during your university evaluation.

## Prerequisites
- Live Supabase URL/keys configured and `0001_initial_schema.sql`, `0002_rls_and_storage.sql`, and `supabase/seed.sql` executed.
- `GEMINI_API_KEY` attached on the server.
- Three real test accounts in Supabase: **Citizen**, **Verified Officer** (assigned to e.g. `Road Maintenance`), and **Administrator**.

## Demo Script (10–12 Minutes)
1. **Public Landing Page (`/`):** Introduce the problem, the original magnifying-glass + government-building SVG logo, the 11 covered categories, 5 severity levels, and public tracking search.
2. **Citizen Registration & Login (`/signup`, `/login`):** Show DB-loaded cities/areas (Islamabad/Lahore/Karachi), password validation, privacy notice (no CNIC requested), and automatic redirect to `/citizen`.
3. **5-Step Report Wizard (`/citizen/report`):**
   - *Step 1:* Upload a clear civic photo (JPEG/PNG/WebP ≤ 5 MB) — highlight client compression and Supabase Storage upload.
   - *Step 2:* Click **Analyze Photo with AI** — show `gemini-4-hydrogen` bounding boxes (`[ymin,xmin,ymax,xmax]`), multi-hazard list, category minimum severity floor, and manual override.
   - *Step 3:* Pin the exact location on the Leaflet/OpenStreetMap map (no forced GPS) and show cached Nominatim reverse geocoding.
   - *Step 4:* Enter title/description and toggle **Anonymous Reporting** to demonstrate identity protection.
   - *Step 5:* Review summary, highlight 30-day Haversine duplicate detection (**Support This Report** vs **This Is a Different Problem**), submit, and copy the generated `CL-{CITY}-{YEAR}-{6 DIGITS}` tracking code.
4. **Live Map & Community (`/citizen/map`, `/track/:code`):** Show rounded public coordinates, filters, 8-stage timeline, **Support This Report**, **Issue Still Exists**, PII-masked feedback, and **Flag Report** abuse reporting.
5. **Government Officer Portal (`/officer`):** Sign in as the assigned officer. Show the department-scoped dashboard, priority queue formula, case detail, **internal remarks** (hidden from citizens), mandatory **after-repair evidence upload**, and **Needs Routing** flag.
6. **Citizen Verification (`/citizen/verify/:caseId`):** Sign back in as the citizen, compare before-and-after photos, and confirm fixed (or reopen). Mention the 7-day `Closed without citizen confirmation` rule.
7. **Administrator Portal (`/admin`):** Show real DB statistics, All Reports routing assignment, Officer invitation via Supabase Auth, Departments, Routing Rules, 11 Categories, Moderation queue, News/Announcements source badges, factual Infrastructure Health table, Recharts Analytics, immutable Audit Logs, and 7-day sweep control.
8. **Security Summary:** Highlight server-side role verification, RLS policies, secret isolation (`GEMINI_API_KEY` & `SUPABASE_SERVICE_ROLE_KEY`), and automated Vitest test results (`npm test`).
