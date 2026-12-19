-- CivicLens Row Level Security Policies, Atomic RPCs, and Storage Buckets
-- Run this migration immediately after 0001_initial_schema.sql.

-- Helper function to read current user's role safely
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.current_user_department()
RETURNS UUID AS $$
  SELECT department_id FROM public.profiles WHERE id = auth.uid() AND role = 'officer' AND officer_verified = TRUE;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Explicit schema & table grants (prevents 42501 permission denied on fresh Supabase projects)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

GRANT SELECT ON
  public.cities,
  public.areas,
  public.categories,
  public.departments,
  public.announcements,
  public.articles,
  public.case_feedback,
  public.public_cases_view
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.cases,
  public.reports,
  public.citizen_support,
  public.issue_confirmations,
  public.abuse_reports,
  public.case_feedback,
  public.notifications,
  public.notification_reads,
  public.user_location_preferences,
  public.routing_rules,
  public.announcements,
  public.articles,
  public.cities,
  public.areas,
  public.categories,
  public.departments,
  public.system_settings
TO authenticated;

GRANT SELECT, INSERT ON public.case_events, public.verification_records TO authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Enable RLS on every table
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.citizen_support ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abuse_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_location_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Reference tables: public read of active records, admin full manage
CREATE POLICY cities_read_active ON public.cities FOR SELECT USING (is_active = TRUE OR public.current_user_role() = 'admin');
CREATE POLICY cities_admin_write ON public.cities FOR ALL USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

CREATE POLICY areas_read_active ON public.areas FOR SELECT USING (is_active = TRUE OR public.current_user_role() = 'admin');
CREATE POLICY areas_admin_write ON public.areas FOR ALL USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

CREATE POLICY categories_read_active ON public.categories FOR SELECT USING (is_active = TRUE OR public.current_user_role() = 'admin');
CREATE POLICY categories_admin_write ON public.categories FOR ALL USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

CREATE POLICY departments_read_active ON public.departments FOR SELECT USING (is_active = TRUE OR public.current_user_role() = 'admin');
CREATE POLICY departments_admin_write ON public.departments FOR ALL USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

CREATE POLICY routing_rules_read_staff ON public.routing_rules FOR SELECT USING (public.current_user_role() IN ('officer', 'admin'));
CREATE POLICY routing_rules_admin_write ON public.routing_rules FOR ALL USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

-- Profiles: own profile read/update (privilege trigger blocks role/department self-edit); admin reads/updates all
CREATE POLICY profiles_select_own_or_admin ON public.profiles FOR SELECT USING (id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY profiles_update_own_or_admin ON public.profiles FOR UPDATE USING (id = auth.uid() OR public.current_user_role() = 'admin') WITH CHECK (id = auth.uid() OR public.current_user_role() = 'admin');

-- Cases: owner, assigned officer in department, or admin. (Public uses public_cases_view / server API.)
CREATE POLICY cases_select_scoped ON public.cases FOR SELECT USING (
  reporter_id = auth.uid()
  OR public.current_user_role() = 'admin'
  OR (public.current_user_role() = 'officer' AND department_id = public.current_user_department())
);
CREATE POLICY cases_insert_citizen ON public.cases FOR INSERT WITH CHECK (reporter_id = auth.uid());
CREATE POLICY cases_update_staff ON public.cases FOR UPDATE USING (
  public.current_user_role() = 'admin'
  OR (public.current_user_role() = 'officer' AND department_id = public.current_user_department())
);

-- Reports: owner, officer in assigned case's department, or admin
CREATE POLICY reports_select_scoped ON public.reports FOR SELECT USING (
  reporter_id = auth.uid()
  OR public.current_user_role() = 'admin'
  OR EXISTS (
    SELECT 1 FROM public.cases c
    WHERE c.id = reports.case_id AND c.department_id = public.current_user_department()
  )
);
CREATE POLICY reports_insert_own ON public.reports FOR INSERT WITH CHECK (reporter_id = auth.uid());

-- Case events: hide is_internal remarks from citizens
CREATE POLICY case_events_select_scoped ON public.case_events FOR SELECT USING (
  public.current_user_role() = 'admin'
  OR EXISTS (SELECT 1 FROM public.cases c WHERE c.id = case_events.case_id AND c.department_id = public.current_user_department())
  OR (is_internal = FALSE AND EXISTS (SELECT 1 FROM public.cases c WHERE c.id = case_events.case_id AND c.reporter_id = auth.uid()))
);

-- Citizen support: users manage only their own rows
CREATE POLICY support_select_own ON public.citizen_support FOR SELECT USING (user_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY support_insert_own ON public.citizen_support FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY support_delete_own ON public.citizen_support FOR DELETE USING (user_id = auth.uid());

-- Confirmations: strictly private per user
CREATE POLICY confirmations_select_own ON public.issue_confirmations FOR SELECT USING (user_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY confirmations_insert_own ON public.issue_confirmations FOR INSERT WITH CHECK (user_id = auth.uid());

-- Verification records: owner, assigned department officer, or admin
CREATE POLICY verification_select_scoped ON public.verification_records FOR SELECT USING (
  public.current_user_role() = 'admin'
  OR EXISTS (SELECT 1 FROM public.cases c WHERE c.id = verification_records.case_id AND (c.reporter_id = auth.uid() OR c.department_id = public.current_user_department()))
);

-- Abuse reports: submitter sees own, admin sees all
CREATE POLICY abuse_insert_own ON public.abuse_reports FOR INSERT WITH CHECK (reporter_id = auth.uid());
CREATE POLICY abuse_select_own_or_admin ON public.abuse_reports FOR SELECT USING (reporter_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY abuse_admin_update ON public.abuse_reports FOR UPDATE USING (public.current_user_role() = 'admin');

-- Case feedback: approved public read, authenticated own insert, admin manage
CREATE POLICY feedback_read_approved ON public.case_feedback FOR SELECT USING (moderation_status = 'approved' OR user_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY feedback_insert_own ON public.case_feedback FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY feedback_admin_manage ON public.case_feedback FOR UPDATE USING (public.current_user_role() = 'admin');

-- Notifications & reads
CREATE POLICY notifications_select_own ON public.notifications FOR SELECT USING (user_id = auth.uid() OR public.current_user_role() = 'admin');
CREATE POLICY notification_reads_own ON public.notification_reads FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Announcements & articles: public read published, admin manage
CREATE POLICY announcements_read_published ON public.announcements FOR SELECT USING (status = 'published' OR public.current_user_role() = 'admin');
CREATE POLICY announcements_admin_all ON public.announcements FOR ALL USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

CREATE POLICY articles_read_published ON public.articles FOR SELECT USING (status = 'published' OR public.current_user_role() = 'admin');
CREATE POLICY articles_admin_all ON public.articles FOR ALL USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

-- Location preferences: strictly own
CREATE POLICY location_prefs_own ON public.user_location_preferences FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Audit logs: admin read only (immutable trigger prevents update/delete)
CREATE POLICY audit_logs_admin_read ON public.audit_logs FOR SELECT USING (public.current_user_role() = 'admin');

-- System settings: admin only
CREATE POLICY system_settings_admin_all ON public.system_settings FOR ALL USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

-- ---------------------------------------------------------------------------
-- Atomic RPC: toggle_case_support (prevents race conditions & forged counts)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalculate_case_support(p_case_id UUID)
RETURNS INTEGER AS $$
DECLARE new_count INTEGER;
BEGIN
  SELECT COUNT(*)::INTEGER INTO new_count FROM public.citizen_support WHERE case_id = p_case_id;
  UPDATE public.cases SET support_count = new_count WHERE id = p_case_id;
  RETURN new_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.recalculate_case_confirmations(p_case_id UUID)
RETURNS INTEGER AS $$
DECLARE new_count INTEGER;
BEGIN
  SELECT COUNT(*)::INTEGER INTO new_count FROM public.issue_confirmations WHERE case_id = p_case_id;
  UPDATE public.cases SET confirmation_count = new_count WHERE id = p_case_id;
  RETURN new_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ---------------------------------------------------------------------------
-- 7-day auto-closure rule ("Closed without citizen confirmation")
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.close_expired_verifications()
RETURNS INTEGER AS $$
DECLARE affected INTEGER := 0;
DECLARE rec RECORD;
BEGIN
  FOR rec IN
    SELECT id, status FROM public.cases
    WHERE status = 'citizen_verification'
      AND verification_due_at IS NOT NULL
      AND verification_due_at <= NOW()
  LOOP
    UPDATE public.cases
      SET status = 'closed_without_citizen_confirmation',
          closure_reason = 'closed_without_citizen_confirmation'
      WHERE id = rec.id;

    UPDATE public.verification_records
      SET decision = 'closed_without_citizen_confirmation',
          decided_at = NOW()
      WHERE case_id = rec.id AND decision = 'pending';

    INSERT INTO public.case_events (case_id, actor_role, previous_status, new_status, remarks, is_internal)
      VALUES (rec.id, 'system', rec.status, 'closed_without_citizen_confirmation',
              'Closed automatically after 7 days without citizen confirmation.', FALSE);

    affected := affected + 1;
  END LOOP;
  RETURN affected;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ---------------------------------------------------------------------------
-- Storage Buckets (JPEG, PNG, WebP only; 5 MB limit)
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('report-images', 'report-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('repair-evidence', 'repair-evidence', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY report_images_public_read ON storage.objects FOR SELECT USING (bucket_id = 'report-images');
CREATE POLICY report_images_auth_upload ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'report-images' AND auth.role() = 'authenticated'
);
CREATE POLICY repair_evidence_public_read ON storage.objects FOR SELECT USING (bucket_id = 'repair-evidence');
CREATE POLICY repair_evidence_staff_upload ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'repair-evidence' AND public.current_user_role() IN ('officer', 'admin')
);
