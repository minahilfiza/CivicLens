-- CivicLens PostgreSQL Initial Schema (All 18 Core Tables + Community/Settings Extensions)
-- Run this migration first in the Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Reusable updated_at trigger function
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- 1. cities
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (char_length(code) BETWEEN 2 AND 6 AND code = upper(code)),
  name TEXT NOT NULL UNIQUE,
  center_lat DOUBLE PRECISION NOT NULL,
  center_lng DOUBLE PRECISION NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 2. areas
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  center_lat DOUBLE PRECISION,
  center_lng DOUBLE PRECISION,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (city_id, name)
);
CREATE INDEX IF NOT EXISTS idx_areas_city_id ON public.areas(city_id);

-- ---------------------------------------------------------------------------
-- 3. categories (exact 11 civic issue category codes)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code = upper(code)),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  min_severity SMALLINT NOT NULL DEFAULT 1 CHECK (min_severity BETWEEN 1 AND 5),
  duplicate_radius_m INTEGER NOT NULL DEFAULT 100 CHECK (duplicate_radius_m BETWEEN 10 AND 5000),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 4. departments (configurable records; not live external gov API claims)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code = upper(code)),
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL,
  responsible_categories TEXT[] NOT NULL DEFAULT '{}',
  covered_area_ids UUID[] NOT NULL DEFAULT '{}',
  contact_email TEXT,
  contact_phone TEXT,
  is_officially_connected BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_departments_city_id ON public.departments(city_id);

-- ---------------------------------------------------------------------------
-- 5. profiles (linked to auth.users; no CNIC or passwords stored here)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'officer', 'admin')),
  city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL,
  area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  assigned_city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL,
  assigned_area_ids UUID[] NOT NULL DEFAULT '{}',
  officer_verified BOOLEAN NOT NULL DEFAULT FALSE,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deactivated')),
  suspension_reason TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_department_id ON public.profiles(department_id);

-- ---------------------------------------------------------------------------
-- 6. routing_rules
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.routing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  area_id UUID REFERENCES public.areas(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  priority INTEGER NOT NULL DEFAULT 100 CHECK (priority BETWEEN 1 AND 1000),
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_routing_rules_lookup ON public.routing_rules(city_id, category_id, is_active, priority);

-- ---------------------------------------------------------------------------
-- 7. cases (8-stage civic lifecycle + tracking code)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code TEXT NOT NULL UNIQUE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  area_id UUID NOT NULL REFERENCES public.areas(id) ON DELETE RESTRICT,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  assigned_officer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity SMALLINT NOT NULL CHECK (severity BETWEEN 1 AND 5),
  priority_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN (
    'submitted',
    'needs_routing',
    'assigned',
    'accepted',
    'pending_inspection',
    'inspection',
    'work_started',
    'repair_completed',
    'citizen_verification',
    'reopened',
    'closed',
    'closed_without_citizen_confirmation'
  )),
  exact_lat DOUBLE PRECISION NOT NULL,
  exact_lng DOUBLE PRECISION NOT NULL,
  public_lat DOUBLE PRECISION NOT NULL,
  public_lng DOUBLE PRECISION NOT NULL,
  location_label TEXT NOT NULL DEFAULT '',
  primary_photo_path TEXT,
  repair_photo_path TEXT,
  support_count INTEGER NOT NULL DEFAULT 0 CHECK (support_count >= 0),
  confirmation_count INTEGER NOT NULL DEFAULT 0 CHECK (confirmation_count >= 0),
  routing_flag_reason TEXT,
  inspection_scheduled_at TIMESTAMPTZ,
  inspection_notes TEXT,
  repair_completed_at TIMESTAMPTZ,
  verification_due_at TIMESTAMPTZ,
  closure_reason TEXT CHECK (closure_reason IN ('citizen_verified', 'closed_without_citizen_confirmation', 'admin_closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cases_category_status ON public.cases(category_id, status);
CREATE INDEX IF NOT EXISTS idx_cases_city_area_status ON public.cases(city_id, area_id, status);
CREATE INDEX IF NOT EXISTS idx_cases_department_status ON public.cases(department_id, status);
CREATE INDEX IF NOT EXISTS idx_cases_reporter_id ON public.cases(reporter_id);
CREATE INDEX IF NOT EXISTS idx_cases_coords ON public.cases(exact_lat, exact_lng);
CREATE INDEX IF NOT EXISTS idx_cases_public_coords ON public.cases(public_lat, public_lng);
CREATE INDEX IF NOT EXISTS idx_cases_created_at ON public.cases(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cases_verification_due ON public.cases(verification_due_at) WHERE status = 'citizen_verification';

-- ---------------------------------------------------------------------------
-- 8. reports (original submission & Gemini AI metadata)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  city_id UUID NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  area_id UUID NOT NULL REFERENCES public.areas(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity SMALLINT NOT NULL CHECK (severity BETWEEN 1 AND 5),
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  photo_path TEXT NOT NULL,
  ai_raw_response JSONB,
  ai_model TEXT,
  ai_analyzed_at TIMESTAMPTZ,
  ai_overridden BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reports_case_id ON public.reports(case_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter_created ON public.reports(reporter_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 9. case_events (immutable timeline; internal remarks hidden from citizens)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.case_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL DEFAULT 'system' CHECK (actor_role IN ('citizen', 'officer', 'admin', 'system')),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  remarks TEXT NOT NULL DEFAULT '',
  is_internal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_case_events_case_id ON public.case_events(case_id, created_at ASC);

-- ---------------------------------------------------------------------------
-- 10. citizen_support (one support per authenticated citizen per case)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.citizen_support (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (case_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_citizen_support_case_user ON public.citizen_support(case_id, user_id);

-- ---------------------------------------------------------------------------
-- 11. verification_records (before/after evidence & citizen verification)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.verification_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  before_photo_path TEXT,
  after_photo_path TEXT NOT NULL,
  submitted_by_officer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by_citizen_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  decision TEXT NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending', 'verified_fixed', 'reopened', 'closed_without_citizen_confirmation')),
  citizen_feedback TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_verification_records_case_id ON public.verification_records(case_id);

-- ---------------------------------------------------------------------------
-- 12. abuse_reports (private moderation reports for admin review)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.abuse_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason_type TEXT NOT NULL CHECK (reason_type IN ('misleading', 'inappropriate', 'duplicate', 'wrong_category', 'spam', 'other')),
  details TEXT NOT NULL DEFAULT '',
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'dismissed', 'confirmed', 'escalated')),
  moderation_reason TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_abuse_reports_status ON public.abuse_reports(moderation_status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 13. notifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL,
  area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL,
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'report_submitted', 'report_assigned', 'report_accepted', 'inspection_update',
    'work_started', 'repair_completed', 'verification_requested', 'report_reopened',
    'report_closed', 'announcement', 'news_article', 'local_safety_alert',
    'nearby_issue', 'verified_repair'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  location_label TEXT,
  dedupe_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_area ON public.notifications(city_id, area_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 14. announcements
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  source_badge TEXT NOT NULL CHECK (source_badge IN (
    'Verified Official Announcement',
    'CivicLens Community Update',
    'General Public Information'
  )),
  city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL,
  area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'unpublished', 'withdrawn')),
  publish_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 15. articles (news and public updates)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  headline TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT,
  article_category TEXT NOT NULL,
  source_badge TEXT NOT NULL CHECK (source_badge IN (
    'Verified Official Announcement',
    'CivicLens Community Update',
    'General Public Information'
  )),
  source_url TEXT,
  city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL,
  area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'unpublished', 'withdrawn')),
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 16. notification_reads
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_reads (
  notification_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (notification_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 17. user_location_preferences (neighbourhood alerts; no GPS required)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_location_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  city_id UUID REFERENCES public.cities(id) ON DELETE SET NULL,
  area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL,
  radius_meters INTEGER NOT NULL DEFAULT 2500 CHECK (radius_meters BETWEEN 250 AND 25000),
  category_codes TEXT[] NOT NULL DEFAULT '{}',
  min_severity SMALLINT NOT NULL DEFAULT 1 CHECK (min_severity BETWEEN 1 AND 5),
  notify_nearby_issues BOOLEAN NOT NULL DEFAULT TRUE,
  notify_critical_hazards BOOLEAN NOT NULL DEFAULT TRUE,
  notify_status_changes BOOLEAN NOT NULL DEFAULT TRUE,
  notify_verified_repairs BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 18. audit_logs (append-only security & admin audit trail)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);

-- ---------------------------------------------------------------------------
-- Supporting tables for Phase 5 & Phase 7
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.issue_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  confirmation_type TEXT NOT NULL DEFAULT 'still_exists' CHECK (confirmation_type IN ('still_exists')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (case_id, user_id, confirmation_type)
);

CREATE TABLE IF NOT EXISTS public.case_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  comment TEXT NOT NULL CHECK (char_length(comment) BETWEEN 3 AND 1000),
  moderation_status TEXT NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'flagged', 'removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_case_feedback_case_id ON public.case_feedback(case_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Updated-at triggers
-- ---------------------------------------------------------------------------
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'cities','areas','categories','departments','profiles','routing_rules',
    'cases','announcements','articles','user_location_preferences','system_settings'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- Auto-create citizen profile on auth.users signup (never allows self-elevation)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, city_id, area_id)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    'citizen',
    NULLIF(NEW.raw_user_meta_data->>'city_id', '')::UUID,
    NULLIF(NEW.raw_user_meta_data->>'area_id', '')::UUID
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Protect audit_logs from UPDATE/DELETE (append-only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and cannot be modified or deleted.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- ---------------------------------------------------------------------------
-- Prevent non-admin users from altering role/department/officer_verified/status
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS TRIGGER AS $$
DECLARE caller_role TEXT;
BEGIN
  -- Service role / SQL editor calls have auth.uid() = NULL
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT role INTO caller_role FROM public.profiles WHERE id = auth.uid();
  IF caller_role IS DISTINCT FROM 'admin' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.department_id IS DISTINCT FROM OLD.department_id
       OR NEW.officer_verified IS DISTINCT FROM OLD.officer_verified
       OR NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Only administrators may modify role, department, verification, or account status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_profile_privileges ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileges();

-- ---------------------------------------------------------------------------
-- Safe Public View (hides private citizen details & exact sensitive coords)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_cases_view AS
SELECT
  c.id,
  c.tracking_code,
  c.category_id,
  cat.code AS category_code,
  cat.name AS category_name,
  c.city_id,
  ct.name AS city_name,
  ct.code AS city_code,
  c.area_id,
  ar.name AS area_name,
  c.department_id,
  d.name AS department_name,
  c.title,
  c.description,
  c.severity,
  c.status,
  c.public_lat,
  c.public_lng,
  c.location_label,
  c.primary_photo_path,
  c.repair_photo_path,
  c.support_count,
  c.confirmation_count,
  c.is_anonymous,
  c.closure_reason,
  c.repair_completed_at,
  c.created_at,
  c.updated_at
FROM public.cases c
JOIN public.categories cat ON cat.id = c.category_id
JOIN public.cities ct ON ct.id = c.city_id
JOIN public.areas ar ON ar.id = c.area_id
LEFT JOIN public.departments d ON d.id = c.department_id;
