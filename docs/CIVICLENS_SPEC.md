# CIVICLENS — COMPLETE PROJECT REQUIREMENTS
## Master Specification for All Development Phases

You are developing CivicLens, an AI-powered civic issue reporting and government department coordination platform for Pakistan.

**Tagline: See it. Report it. Get it fixed.**

This document contains the complete project requirements. Follow it throughout development. Do not remove, simplify, or silently ignore any requirement.

IMPORTANT:
- Do not generate the entire project code at once.
- Do not start a new development phase without user approval.
- Treat this document as the main source of truth.
- If a requirement cannot be implemented as specified in the current runtime, explain why and propose a practical alternative.
- Do not pretend that an integration or feature works if it has not been configured and tested.

---

# 1. PROJECT PURPOSE

CivicLens connects citizens, government departments and administrators through one platform.

The system must allow citizens to:
- Report public infrastructure problems.
- Upload photos of problems.
- Get AI assistance identifying the issue.
- Select the exact problem location on a map.
- Send reports to the appropriate department.
- Track report progress.
- Support existing reports in their neighbourhood.
- Verify whether reported problems have actually been fixed.

Government officers must be able to manage assigned reports, update progress and provide repair evidence.

Administrators must be able to manage the entire platform.

# 2. USER ROLES AND PORTALS

Create three separate portals:

### A. Citizen Portal
For citizens reporting and tracking civic issues.

### B. Government Officer Portal
For authorized government department staff handling assigned reports.

### C. Administrator Portal
For platform administrators managing users, departments, reports, settings and analytics.

Use secure authentication, protected routes and server-side role checks. Users must not access another role's restricted pages by changing URLs.

# 3. CITIZEN PORTAL

Create these pages:

- Home Dashboard
- Report a Problem
- Explore Problems
- Live Map
- Track a Report
- My Reports
- Notifications
- News & Public Updates
- Recently Fixed
- Connected Departments
- Help and Support
- Profile
- Security & Privacy

### Citizen Dashboard

Display real database information:
- Total reports submitted by the citizen.
- Reports currently in progress.
- Resolved reports.
- Reopened reports.
- Recent report activity.
- Local civic alerts.
- Recent announcements.
- Recently fixed problems in the selected area.

Never show fabricated statistics.

### Report a Problem: Five-Step Wizard

**Step 1 — Capture or Upload Photo**
- Mobile camera support.
- Computer camera support where available.
- Gallery/file upload.
- JPEG, PNG and WebP.
- Image preview.
- Retake and remove options.
- Image compression.
- Maximum upload size: 5 MB.

**Step 2 — AI Detection**
Use Google Gemini to identify possible civic problems in the image.

Show:
- Detected issue category.
- Severity.
- Confidence.
- Short explanation.
- Bounding boxes around detected problems.

Allow citizens to correct the AI result manually.

Support multiple detected problems in one image.

If AI fails, provide manual category selection. Do not block reporting.

**Step 3 — Location**
- Request GPS permission only when needed.
- Show an interactive Leaflet map.
- Allow manual location selection.
- Allow dragging the location marker.
- Use OpenStreetMap.
- Use Nominatim for reverse geocoding with appropriate rate limits and caching.
- Display city, area and location details.

Do not force GPS permission just to browse the website.

**Step 4 — Problem Details**
- Short title.
- Description.
- Category.
- Severity.
- Location.
- Anonymous reporting option.

When anonymous reporting is selected, protect the citizen's identity from public display. Authorized backend staff may still retain information required for secure case management.

**Step 5 — Review and Submit**
Display all information before submission.

After successful submission:
- Generate a unique tracking code.
- Show a success message.
- Show report details.
- Allow the citizen to open the tracking page.

Tracking format:

`CL-{CITY}-{YEAR}-{6 DIGITS}`

# 4. ELEVEN CIVIC ISSUE CATEGORIES

Use these exact category codes:

1. `OPEN_MANHOLE`
2. `EXPOSED_ELECTRICAL_WIRES`
3. `FALLEN_TREE`
4. `UNSAFE_CONSTRUCTION_SITE`
5. `WATER_PIPELINE_LEAKAGE`
6. `DAMAGED_ROAD_FOOTPATH`
7. `GARBAGE_OVERFLOW`
8. `STREETLIGHT_FAILURE`
9. `DAMAGED_TRAFFIC_SIGN`
10. `DAMAGED_BUS_STOP`
11. `DAMAGED_PARK_PLAYGROUND`

Create a category management system so administrators can manage categories later.

# 5. AI IMAGE DETECTION

Use the official `@google/genai` SDK.

Gemini must run through secure server-side API routes.

Send only the required image and detection instructions to Gemini. Do not send citizen personal information.

Expected structured response:

- `is_civic_issue`
- `hazards`
- `category`
- `confidence`
- `severity`
- `box_2d`
- `reason`

Bounding box format:

`[ymin, xmin, ymax, xmax]`

Coordinates must use a 0–1000 scale.

AI must:
- Identify only visible civic issues.
- Support multiple hazards.
- Return valid structured JSON.
- Explain uncertain results.
- Avoid inventing problems.
- Avoid identifying people or faces.
- Never claim to determine exact GPS location from an image.

Severity levels:

| Level | Name | Meaning |
|---|---|---|
| 1 | Cosmetic | Minor visible issue |
| 2 | Minor | Small problem |
| 3 | Moderate | Needs attention |
| 4 | Serious | Significant public concern |
| 5 | Critical | Urgent public safety concern |

Apply administrator-configured minimum severity for each category.

Store the raw AI response, model name and analysis timestamp.

Validate all AI responses with Zod.

Use a timeout and a safe error response. Never expose Gemini API keys.

# 6. CITIES AND AREAS

Initially support:

**Islamabad**
- F-6
- F-7
- F-8
- F-10
- G-9
- G-10
- G-11
- I-8

**Lahore**
- Gulberg
- Johar Town
- Model Town
- DHA

**Karachi**
- Clifton
- Gulshan-e-Iqbal
- DHA
- Saddar

Administrators must be able to add, edit and manage cities and areas without changing source code.

# 7. DEPARTMENT ROUTING

Automatically suggest the appropriate department based on:
- City.
- Area.
- Issue category.
- Department jurisdiction.
- Administrator-configured routing rules.

Examples:

| Problem | Suggested department |
|---|---|
| Water leakage | Water authority / WASA |
| Garbage overflow | Waste management |
| Streetlight failure | Municipal / electricity authority |
| Damaged roads | Road maintenance / municipal |
| Open manhole | Sewerage / municipal |

If no suitable department exists, mark the report as `Needs Routing`.

Do not claim real government integration unless an authorized, working integration exists.

Administrators must manage departments, jurisdictions and routing rules.

# 8. DUPLICATE REPORT DETECTION

Before submitting a report, check whether a similar open report already exists.

Use:
- Same category.
- Open status.
- Configured category-specific distance radius.
- Reports from the last 30 days.
- Haversine distance calculation.

If a possible duplicate is found, show:

- Support This Report.
- This Is a Different Problem.

Supporting an existing report must increase its support count without creating a duplicate case.

Keep duplicate detection understandable and testable.

# 9. COMMUNITY PARTICIPATION

Citizens should be able to:
- Support existing reports.
- Confirm an issue still exists.
- View neighbourhood problems.
- Provide feedback.
- Verify repair completion.
- Reopen a case through the verification process when appropriate.

Protect citizens' private identities.

Do not introduce points, rewards or leaderboards.

# 10. LIVE MAP

Create a public interactive map using Leaflet and OpenStreetMap.

Show reports from the actual database.

Include filters for:
- City.
- Area.
- Category.
- Severity.
- Status.

Each marker should open a popup showing appropriate public report information.

Do not reveal private citizen information.

Protect sensitive residential locations by using appropriate location precision.

# 11. REPORT TRACKING AND STATUS

Create a report tracking page with a unique tracking code.

Show an eight-stage timeline:

1. Submitted.
2. Department assignment.
3. Accepted.
4. Inspection.
5. Work started.
6. Repair completed.
7. Citizen verification.
8. Closed.

Show:
- Current status.
- Report details.
- Assigned department where appropriate.
- Important dates.
- Status history.
- Officer remarks that are safe for citizens to view.
- Repair evidence when available.

Use actual database events.

# 12. GOVERNMENT OFFICER PORTAL

Create these sections:

- Officer Dashboard.
- Assigned Reports.
- New Reports.
- Pending Inspection.
- In Progress.
- Resolved.
- Reopened.
- Priority Queue.
- Department Information.
- Profile and Settings.

Officers should only access cases assigned to their authorized department and jurisdiction.

For every case, show:
- Original photo.
- AI detection.
- Category.
- Severity.
- Description.
- Location.
- Tracking code.
- Submission date.
- Community support count.
- Event history.

Available actions:
- Accept report.
- Schedule or record inspection.
- Update status.
- Add remarks.
- Upload after-repair photo.
- Mark repair completed.
- Reassign to the correct department when authorized.
- Flag an incorrectly routed report.

Require after-repair evidence before marking a case resolved.

Enforce valid status transitions on the server.

# 13. CITIZEN REPAIR VERIFICATION

After an officer uploads repair evidence:

- Notify the citizen.
- Show before-and-after photos.
- Ask the citizen to verify the repair.
- Allow confirmation or reporting that the problem remains.

If the citizen does not respond within seven days, use a clearly labelled system closure rule, such as `Closed without citizen confirmation`.

Do not label an unverified repair as citizen-verified.

Allow reopening according to administrator-configured rules.

# 14. ADMINISTRATOR PORTAL

Create these sections:

- Overview.
- All Reports.
- Citizens.
- Officers.
- Departments.
- Routing Rules.
- Categories.
- Live Map.
- Moderation.
- News and Articles.
- Announcements.
- Notifications.
- Infrastructure Health.
- Analytics.
- Audit Logs.
- Settings.

Administrators must be able to:
- Manage accounts and roles.
- Create and manage departments.
- Assign officers.
- Manage jurisdictions.
- Configure routing rules.
- Manage categories and severity minimums.
- Review and moderate reports.
- Handle abuse reports.
- Publish and manage announcements.
- Manage news articles.
- View analytics.
- View audit logs.
- Configure system settings.

All actions must use the actual database and appropriate permissions.

# 15. NOTIFICATIONS

Create:
- In-app notification bell.
- Notification popup/toast.
- Notification centre.
- Public updates feed.
- Local area alerts.

Notification types:
- Report submitted.
- Report assigned.
- Report accepted.
- Inspection update.
- Work started.
- Repair completed.
- Verification requested.
- Report reopened.
- Report closed.
- Announcement.
- News article.
- Local safety alert.
- Nearby issue.
- Verified repair.

Each notification should have:
- Icon.
- Short title.
- Message.
- Location where relevant.
- Time.
- Close action.
- View Details action.

Important notifications must remain in the notification centre.

Avoid duplicate notifications and do not interrupt citizens while they are completing a report.

Use actual events. Do not create fake alerts.

# 16. LOCAL AREA ALERTS

Citizens can select:
- City.
- Area or neighbourhood.
- Alert radius.

Example: A citizen selecting F-10 should receive relevant F-10 updates.

Allow citizens to manage alert preferences.

Do not require GPS permission for this feature.

# 17. NEWS AND PUBLIC UPDATES

Create a dedicated News & Public Updates section.

Include:
- Government announcements.
- Infrastructure projects.
- Road maintenance.
- Water updates.
- Electricity updates.
- Waste management updates.
- Public safety notices.
- Community improvements.

Each article should support:
- Headline.
- Description.
- Image.
- Category.
- City.
- Area.
- Department.
- Date.
- Source URL.
- Priority.
- Expiry date.
- Publication status.

Clearly distinguish:

- Verified Official Announcement.
- CivicLens Community Update.
- General Public Information.

Administrators must be able to create, edit, preview, publish, unpublish, schedule, withdraw and delete content.

Never invent government news or label unverified content as official.

# 18. RECENTLY FIXED

Create a section showing recently repaired civic issues.

Display:
- Before photo.
- After photo.
- Issue category.
- Location.
- Department.
- Completion date.
- Verification status.

Show whether a repair was citizen-verified or closed without citizen confirmation.

# 19. INFRASTRUCTURE HEALTH

Create an Infrastructure Health section for administrators.

Use actual report information to identify areas requiring attention.

Consider:
- Reports per area.
- Severity.
- Unresolved duration.
- Recurring problems.
- Department resolution performance.

Create:
- Area health map.
- Health score display.
- Hotspot identification.
- Prevention alerts.
- Area comparison.

Do not invent formulas. Document the implemented formula and make its assumptions clear.

# 20. ANALYTICS

Use Recharts.

Create charts for:
- Reports by category.
- Reports by city.
- Reports by severity.
- Reports by month.
- Open versus resolved reports.
- Department resolution time.
- Recurring issues.

Provide filters for:
- Date range.
- City.
- Category.
- Department.
- Severity.
- Status.

All analytics must come from actual database records.

# 21. DATABASE STRUCTURE

Use Supabase PostgreSQL.

Create appropriate tables:

- `profiles`
- `cities`
- `areas`
- `categories`
- `departments`
- `routing_rules`
- `cases`
- `reports`
- `case_events`
- `citizen_support`
- `verification_records`
- `abuse_reports`
- `notifications`
- `announcements`
- `articles`
- `notification_reads`
- `user_location_preferences`
- `audit_logs`

Use:
- Primary keys.
- Foreign keys.
- Appropriate constraints.
- Indexes.
- Timestamps.
- Relationships.
- Row Level Security policies.

Document the database schema.

Use database storage for real application data. Do not use localStorage as the primary database.

# 22. SECURITY AND PRIVACY

Security is essential.

Implement:
- Supabase email/password authentication.
- Protected routes.
- Server-side role validation.
- Row Level Security on every relevant table.
- Zod validation.
- Secure file uploads.
- File type and size validation.
- Rate limiting.
- Secure session handling.
- Password reset.
- Audit logs.

Never expose:
- Gemini API keys.
- Supabase service-role key.
- Passwords.
- Private citizen information.
- CNIC information.
- Phone numbers.
- Exact private residential addresses.

Use `.env.local` and `.gitignore`.

Create `.env.example` with variable names only.

Document security and environment setup in:

- `docs/SECURITY_AND_CREDENTIALS.md`
- `docs/ENV_SETUP.md`

Create a public Security & Privacy page.

# 23. DESIGN AND BRAND IDENTITY

Use a clean, modern, trustworthy government-service interface.

Colour palette:

| Colour | Hex |
|---|---|
| Orange | #F47721 |
| Dark Navy | #14243B |
| White | #FFFFFF |
| Light Grey | #F4F6F8 |
| Secondary Grey | #657184 |
| Success Green | #218653 |
| Warning Amber | #E9A23B |
| Error Red | #D94841 |

Design requirements:
- White navigation bar.
- Navy headings.
- Orange primary buttons.
- Light grey page backgrounds.
- Rounded cards.
- Subtle shadows.
- Clean icons.
- Readable typography.
- Consistent spacing.
- Clear status indicators.
- Professional dashboard layouts.
- Responsive desktop, tablet and mobile interfaces.

Study the general usability and public-service presentation of:
- Punjab Government official website.
- Maryam Ki Dastak: https://dastak.punjab.gov.pk/

Use them only as design inspiration. Do not copy their branding, logos or exact layouts.

## Original CivicLens Logo

Generate an original SVG logo yourself.

Concept:
- Magnifying glass.
- Government building silhouette inside the lens.
- Visible handle.
- Building roof or dome, pillars and base.
- Represents civic issue identification, government institutions, transparency and accountability.

Wordmark:
- `CIVIC` in navy.
- `LENS` in orange.
- Uppercase.

Create:
- Horizontal logo.
- Icon-only version.
- Compact navbar version.
- White-on-dark version.
- Favicon.

Save the reusable SVG at:

`public/images/civiclens-logo.svg`

Do not ask me to upload a logo. Do not use copied government emblems or external stock logos.

# 24. TECHNOLOGY REQUIREMENTS

Use this stack:

- Next.js 16 App Router.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Supabase PostgreSQL.
- Supabase Authentication.
- Supabase Storage.
- Official `@google/genai` SDK.
- Zod.
- Leaflet.
- React Leaflet.
- OpenStreetMap.
- Nominatim.
- browser-image-compression.
- Recharts.
- Vitest.
- Vercel.

Use currently supported package versions and APIs.

---

# 25. ENVIRONMENT NOTES & PRACTICAL ALTERNATIVES

Recorded during spec intake for this workspace (none of the requirements above are dropped or silently altered):

1. **Framework (Next.js 16 App Router vs. Vite + React + Express):**
   This AI Studio workspace runs on **React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + Express (`server.ts`)** on port 3000. It cannot run Next.js 16 App Router inside the live preview runtime.
   - *Proposed alternative:* Build CivicLens inside this runtime with clean modular routing (`react-router-dom`), reusable UI components, and secure Express `/api/*` endpoints (preserving server-side Gemini, auth/RBAC checks, Zod validation, and rate limiting). Keep shared schemas, types, SQL migrations, and business logic cleanly separated so the project can be ported to Next.js 16 App Router + Vercel later if desired.

2. **Database, Auth & Storage (Supabase):**
   This workspace does not automatically provision a Supabase project.
   - *Proposed alternative:* Either connect a real **Supabase** project by providing `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` as environment secrets (plus running our generated PostgreSQL schema & RLS SQL migrations), **or** use this platform's built-in hosted **Cloud SQL (PostgreSQL) + Firebase Auth** if you prefer managed provisioning inside AI Studio.

3. **shadcn/ui:**
   Radix-based accessible UI primitives styled with Tailwind v4 and CivicLens design tokens work cleanly in Vite + React (`src/components/ui/*`).

4. **Nominatim & OpenStreetMap:**
   Public Nominatim enforces strict rate limits (~1 req/sec) and requires caching and an identifying `User-Agent`. Reverse geocoding should run through a cached, rate-limited backend `/api/geocode/reverse` endpoint rather than directly from browsers.

5. **7-Day Auto-Closure & Scheduled News:**
   Automatic closure (`Closed without citizen confirmation`) and scheduled article publishing require a background cron/scheduler (e.g., Supabase `pg_cron` / Edge Function / Vercel Cron) or a clearly documented server-side sweep endpoint triggered safely on schedule and on read.

6. **External Government Systems & Email Delivery:**
   Live integration with municipal systems (WASA, CDA, LDA, KMC, etc.) is not publicly available without official API credentials; department routing is managed internally inside CivicLens and labelled clearly without claiming live government API integration. Password reset emails depend on configuring SMTP/email delivery in the chosen Auth provider.

7. **Vercel Deployment:**
   Deploying the current Express `server.ts` backend directly to Vercel requires adapting `/api/*` handlers into Vercel Serverless Functions or migrating the frontend/API layer to Next.js App Router.
