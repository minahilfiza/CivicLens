# CivicLens Database Schema Documentation

CivicLens uses **Supabase PostgreSQL** with Row Level Security (RLS) enabled on every table. Migrations live in `supabase/migrations/`:

1. `0001_initial_schema.sql` — Tables, constraints, indexes, triggers, and `public_cases_view`.
2. `0002_rls_and_storage.sql` — RLS policies, atomic RPC functions, 7-day verification sweep, and Storage buckets (`report-images`, `repair-evidence`).
3. `../seed.sql` — Initial reference lookups only (**3 cities**, **16 areas**, **11 exact category codes**, **6 configurable starter departments**, default city-wide routing rules, and non-secret system settings). **Zero fake reports, users, or news are seeded.**

## Core Tables (All 18 Spec Tables + Supporting Tables)

| Table | Purpose | Key Constraints |
|---|---|---|
| `profiles` | User profile linked to `auth.users(id)` | `role IN ('citizen','officer','admin')`; trigger blocks self-elevation |
| `cities` | Supported cities (`ISB`, `LHR`, `KHI`) | Unique `code` & `name` |
| `areas` | Neighbourhoods/areas per city | `UNIQUE (city_id, name)` |
| `categories` | Exact 11 civic issue category codes | `min_severity` (1–5), `duplicate_radius_m` |
| `departments` | Configurable government department directory | `is_officially_connected` defaults `FALSE` |
| `routing_rules` | City/area/category → department mapping | Lower numeric `priority` wins; area beats city-wide |
| `cases` | Core civic case lifecycle (8 main stages + special statuses) | `UNIQUE (tracking_code)`, rounded `public_lat`/`public_lng` |
| `reports` | Citizen submission + Gemini AI JSON metadata | `UNIQUE (idempotency_key)` prevents double submits |
| `case_events` | Immutable status timeline | `is_internal` hides officer remarks from citizens |
| `citizen_support` | One support vote per citizen per case | `UNIQUE (case_id, user_id)` |
| `verification_records` | Before/after evidence & citizen decision | Tracks `verified_fixed`, `reopened`, `closed_without_citizen_confirmation` |
| `abuse_reports` | Private moderation flags for Admin review | Submitter identity hidden from public |
| `notifications` | Real event-driven in-app notifications | `UNIQUE (dedupe_key)` prevents duplicates |
| `announcements` | Public notices with source verification badge | Strictly distinguishes official vs. community updates |
| `articles` | News & public information articles | Status lifecycle (`draft`, `scheduled`, `published`, etc.) |
| `notification_reads` | Per-user read receipts | PK `(notification_id, user_id)` |
| `user_location_preferences` | Neighbourhood alert city/area/radius (no GPS needed) | PK `user_id` |
| `audit_logs` | Append-only security & admin audit trail | Trigger blocks `UPDATE` and `DELETE` |
| `issue_confirmations` | Private "still exists" confirmations | `UNIQUE (case_id, user_id, confirmation_type)` |
| `case_feedback` | Public-safe community comments | PII masked automatically on server |
| `system_settings` | Non-secret app configuration | Admin-only RLS |

## Safe Public Projection
`public_cases_view` excludes `reporter_id`, emails, exact sensitive coordinates (`exact_lat`/`exact_lng`), and internal officer notes. Anonymous reports stay anonymous everywhere publicly.

## Infrastructure Health Formula Note
Per `docs/CIVICLENS_SPEC.md` Section 19, no unapproved composite health-score formula is invented. The Admin Infrastructure Health view computes transparent factual metrics from real database records (total reports, open reports, average severity, average days open, and top recurring category per area).
