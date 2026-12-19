// Public Express API routes: safe config, reference lookups, live map, tracking, news, and geocoding.

import { Router } from 'express';
import { getPublicSupabaseConfig, getSupabaseAdmin, isSupabaseAdminConfigured } from '../lib/supabase/server';
import { isGeminiConfigured, CIVICLENS_GEMINI_MODEL } from '../lib/gemini/client';
import { reverseGeocode } from '../lib/geocode';
import { clampPagination } from '../../src/lib/logic/publicFilters';
import { isValidTrackingCode, normalizeTrackingCode } from '../../src/lib/logic/trackingCode';
import { optionalAuth, type AuthenticatedRequest } from '../middleware/auth';
import { canReadPrivateCase } from '../../src/lib/auth/permissions';

export const publicRouter = Router();

publicRouter.get('/config/public', (_req, res) => {
  const supabase = getPublicSupabaseConfig();
  return res.json({
    supabaseUrl: supabase.url,
    supabaseAnonKey: supabase.anonKey,
    supabaseConfigured: supabase.configured,
    supabaseAdminConfigured: isSupabaseAdminConfigured(),
    geminiConfigured: isGeminiConfigured(),
    geminiModel: CIVICLENS_GEMINI_MODEL,
  });
});

publicRouter.get('/health', (_req, res) => {
  return res.json({ ok: true, service: 'CivicLens API' });
});

publicRouter.get('/reference', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({
      error: 'Database is not configured. Add Supabase credentials and run migrations to load cities, areas, categories, and departments.',
      configured: false,
    });
  }

  const [citiesRes, areasRes, categoriesRes, departmentsRes] = await Promise.all([
    admin.from('cities').select('*').eq('is_active', true).order('name'),
    admin.from('areas').select('*').eq('is_active', true).order('name'),
    admin.from('categories').select('*').eq('is_active', true).order('min_severity', { ascending: false }),
    admin.from('departments').select('*').eq('is_active', true).order('name'),
  ]);

  const firstError = citiesRes.error || areasRes.error || categoriesRes.error || departmentsRes.error;
  if (firstError) {
    const isMissingTable =
      firstError.code === 'PGRST205' ||
      firstError.code === '42P01' ||
      /could not find the table/i.test(firstError.message || '') ||
      /does not exist/i.test(firstError.message || '');

    if (isMissingTable) {
      return res.status(503).json({
        error:
          'Supabase is connected, but the CivicLens database tables have not been created yet. Run supabase/migrations/0001_initial_schema.sql, 0002_rls_and_storage.sql, and supabase/seed.sql in your Supabase SQL Editor.',
        configured: true,
        schemaReady: false,
        code: firstError.code,
      });
    }

    const isPermissionDenied =
      firstError.code === '42501' || /permission denied/i.test(firstError.message || '');
    if (isPermissionDenied) {
      return res.status(500).json({
        error:
          'Permission denied on Supabase tables (42501). Run the GRANT permissions SQL block from supabase/migrations/0002_rls_and_storage.sql in your Supabase SQL Editor so service_role, anon, and authenticated roles can access the CivicLens tables.',
        configured: true,
        code: firstError.code,
      });
    }

    const isAuthError = /invalid api key|jwt|unauthorized/i.test(firstError.message || '');
    return res.status(500).json({
      error: isAuthError
        ? 'Supabase rejected the server API key. Verify SUPABASE_SERVICE_ROLE_KEY matches your project URL in Secrets.'
        : `Failed to load reference data from Supabase: ${firstError.message}`,
      configured: true,
      code: firstError.code,
    });
  }

  return res.json({
    cities: citiesRes.data ?? [],
    areas: areasRes.data ?? [],
    categories: categoriesRes.data ?? [],
    departments: departmentsRes.data ?? [],
    seeded: (citiesRes.data ?? []).length > 0,
  });
});

publicRouter.get('/public/cases', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({ error: 'Supabase is not configured.', items: [], total: 0 });
  }

  const { page, pageSize, from, to } = clampPagination(req.query.page, req.query.pageSize);
  let query = admin.from('public_cases_view').select('*', { count: 'exact' });

  if (req.query.city_id) query = query.eq('city_id', String(req.query.city_id));
  if (req.query.area_id) query = query.eq('area_id', String(req.query.area_id));
  if (req.query.category_code) query = query.eq('category_code', String(req.query.category_code));
  if (req.query.severity) query = query.eq('severity', Number(req.query.severity));
  if (req.query.status) query = query.eq('status', String(req.query.status));
  if (req.query.q) {
    const q = String(req.query.q).trim().replace(/[,%()]/g, '');
    if (q) query = query.or(`title.ilike.%${q}%,tracking_code.ilike.%${q}%,area_name.ilike.%${q}%`);
  }

  const sort = String(req.query.sort ?? 'newest');
  if (sort === 'oldest') query = query.order('created_at', { ascending: true });
  else if (sort === 'support') query = query.order('support_count', { ascending: false });
  else if (sort === 'severity') query = query.order('severity', { ascending: false });
  else query = query.order('created_at', { ascending: false });

  const { data, error, count } = await query.range(from, to);
  if (error) return res.status(500).json({ error: 'Could not load public reports.' });

  return res.json({ items: data ?? [], total: count ?? 0, page, pageSize });
});

publicRouter.get('/public/map-markers', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({ error: 'Supabase is not configured.', markers: [] });
  }

  let query = admin
    .from('public_cases_view')
    .select(
      'id,tracking_code,category_code,category_name,city_id,city_name,area_id,area_name,title,severity,status,public_lat,public_lng,primary_photo_path,support_count,created_at'
    )
    .order('created_at', { ascending: false })
    .limit(300);

  if (req.query.city_id) query = query.eq('city_id', String(req.query.city_id));
  if (req.query.area_id) query = query.eq('area_id', String(req.query.area_id));
  if (req.query.category_code) query = query.eq('category_code', String(req.query.category_code));
  if (req.query.severity) query = query.eq('severity', Number(req.query.severity));
  if (req.query.status) query = query.eq('status', String(req.query.status));

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: 'Could not load map markers.' });
  return res.json({ markers: data ?? [] });
});

publicRouter.get('/track/:trackingCode', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const code = normalizeTrackingCode(String(req.params.trackingCode ?? ''));
  if (!isValidTrackingCode(code)) {
    return res.status(400).json({ error: 'Invalid tracking code format. Expected CL-{CITY}-{YEAR}-{6 DIGITS}.' });
  }

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data: fullCase, error } = await admin
    .from('cases')
    .select('*')
    .eq('tracking_code', code)
    .maybeSingle();

  if (error) return res.status(500).json({ error: 'Database error while looking up report.' });
  if (!fullCase) return res.status(404).json({ error: 'No report found with that tracking code.' });

  const { data: publicView } = await admin
    .from('public_cases_view')
    .select('*')
    .eq('id', fullCase.id)
    .single();

  const canSeePrivate = canReadPrivateCase(req.authUser?.profile ?? null, fullCase);

  let eventsQuery = admin
    .from('case_events')
    .select('id,case_id,actor_role,previous_status,new_status,remarks,is_internal,created_at')
    .eq('case_id', fullCase.id)
    .order('created_at', { ascending: true });

  // Citizens and public viewers NEVER receive internal officer remarks.
  const isStaff =
    req.authUser?.profile.role === 'admin' ||
    (req.authUser?.profile.role === 'officer' &&
      req.authUser.profile.officer_verified &&
      req.authUser.profile.department_id === fullCase.department_id);
  if (!isStaff) {
    eventsQuery = eventsQuery.eq('is_internal', false);
  }

  const { data: events } = await eventsQuery;

  return res.json({
    case: publicView,
    events: events ?? [],
    isOwnerOrStaff: canSeePrivate,
    verificationDueAt: canSeePrivate ? fullCase.verification_due_at : undefined,
    inspectionScheduledAt: canSeePrivate ? fullCase.inspection_scheduled_at : undefined,
    exactLocation: canSeePrivate ? { lat: fullCase.exact_lat, lng: fullCase.exact_lng } : undefined,
  });
});

publicRouter.get('/public/news', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', articles: [], announcements: [] });

  const [articlesRes, announcementsRes] = await Promise.all([
    admin.from('articles').select('*').eq('status', 'published').order('published_at', { ascending: false }).limit(30),
    admin.from('announcements').select('*').eq('status', 'published').order('created_at', { ascending: false }).limit(30),
  ]);

  return res.json({
    articles: articlesRes.data ?? [],
    announcements: announcementsRes.data ?? [],
  });
});

publicRouter.get('/public/recently-fixed', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });

  const { data, error } = await admin
    .from('public_cases_view')
    .select('*')
    .in('status', ['closed', 'closed_without_citizen_confirmation', 'citizen_verification', 'repair_completed'])
    .not('repair_photo_path', 'is', null)
    .order('repair_completed_at', { ascending: false })
    .limit(24);

  if (error) return res.status(500).json({ error: 'Could not load recently fixed cases.' });
  return res.json({ items: data ?? [] });
});

publicRouter.get('/geocode/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
  }
  const result = await reverseGeocode(lat, lng);
  if (!result) {
    return res.status(503).json({ error: 'Reverse geocoding is temporarily unavailable. You can enter location details manually.' });
  }
  return res.json(result);
});
