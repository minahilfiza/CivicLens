// Authenticated citizen routes: profile, uploads, duplicates, reports, community, verification, and alerts.

import { randomUUID } from 'crypto';
import { Router } from 'express';
import { ALLOWED_IMAGE_MIMES, DEFAULT_DAILY_REPORT_LIMIT, MAX_IMAGE_BYTES } from '../../src/lib/constants/civic';
import { findDuplicateMatches, type DuplicateCandidate } from '../../src/lib/logic/duplicates';
import { matchesAlertPreferences, roundPublicCoordinate } from '../../src/lib/logic/publicFilters';
import { resolveRoutingDepartment } from '../../src/lib/logic/routing';
import { calculateCasePriority, enforceMinimumSeverity } from '../../src/lib/logic/severity';
import { abuseReportSchema, feedbackSchema, redactBasicPII } from '../../src/lib/logic/support';
import { generateCryptoTrackingCode } from '../../src/lib/logic/trackingCode';
import { profileUpdateSchema } from '../../src/lib/validation/auth';
import {
  alertPreferencesSchema,
  citizenVerificationSchema,
  createReportSchema,
  duplicateCheckSchema,
} from '../../src/lib/validation/report';
import type { Area, CategoryCode, PublicCase, RoutingRule } from '../../src/types/database';
import { recordAuditLog } from '../lib/audit';
import { getSupabaseAdmin } from '../lib/supabase/server';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';

export const citizenRouter = Router();

// Profile (cannot self-modify role, department_id, officer_verified, or account_status)
citizenRouter.get('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ profile: req.authUser!.profile });
});

citizenRouter.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile data.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data, error } = await admin
    .from('profiles')
    .update({
      full_name: parsed.data.full_name,
      city_id: parsed.data.city_id ?? null,
      area_id: parsed.data.area_id ?? null,
      avatar_url: parsed.data.avatar_url ?? null,
    })
    .eq('id', req.authUser!.id)
    .select('*')
    .single();

  if (error) return res.status(500).json({ error: 'Failed to update profile.' });
  return res.json({ profile: data });
});

// Secure image upload to Supabase Storage bucket `report-images`
citizenRouter.post('/uploads/report-image', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase Storage is not configured.' });

  const { imageBase64, mimeType, fileName } = req.body ?? {};
  if (!ALLOWED_IMAGE_MIMES.includes(mimeType)) {
    return res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are allowed.' });
  }
  const cleanBase64 = typeof imageBase64 === 'string' && imageBase64.includes(',') ? imageBase64.split(',')[1] : String(imageBase64 ?? '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return res.status(400).json({ error: 'Image must be non-empty and at most 5 MB.' });
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const safeBase = String(fileName ?? 'issue').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'issue';
  const storagePath = `${req.authUser!.id}/${Date.now()}-${safeBase}-${randomUUID().slice(0, 8)}.${ext}`;

  const { error: uploadErr } = await admin.storage
    .from('report-images')
    .upload(storagePath, buffer, { contentType: mimeType, upsert: false });

  if (uploadErr) return res.status(500).json({ error: `Failed to store image: ${uploadErr.message}` });

  const { data: pub } = admin.storage.from('report-images').getPublicUrl(storagePath);
  return res.status(201).json({ path: storagePath, publicUrl: pub.publicUrl });
});

// Duplicate report check (same category, open status, Haversine radius, 30 days)
citizenRouter.post('/reports/check-duplicates', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = duplicateCheckSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid location or category.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data: cat } = await admin
    .from('categories')
    .select('id,duplicate_radius_m')
    .eq('code', parsed.data.category_code)
    .maybeSingle();
  if (!cat) return res.status(400).json({ error: 'Category not found.' });

  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: candidates } = await admin
    .from('cases')
    .select('id,tracking_code,category_id,status,title,severity,support_count,exact_lat,exact_lng,public_lat,public_lng,primary_photo_path,created_at,areas(name)')
    .eq('category_id', cat.id)
    .gte('created_at', cutoff)
    .limit(200);

  const mapped: DuplicateCandidate[] = (candidates ?? []).map((row) => ({
    ...row,
    area_name: (row as unknown as { areas?: { name?: string } }).areas?.name,
  }));

  const matches = findDuplicateMatches(
    { categoryId: cat.id, lat: parsed.data.lat, lng: parsed.data.lng, radiusMeters: cat.duplicate_radius_m },
    mapped
  ).map((m) => ({
    id: m.candidate.id,
    tracking_code: m.candidate.tracking_code,
    title: m.candidate.title,
    status: m.candidate.status,
    severity: m.candidate.severity,
    area_name: m.candidate.area_name ?? '',
    support_count: m.candidate.support_count,
    primary_photo_path: m.candidate.primary_photo_path,
    created_at: m.candidate.created_at,
    distance_meters: Math.round(m.distanceMeters),
  }));

  return res.json({ matches, radiusMeters: cat.duplicate_radius_m });
});

// Report submission with server-side routing, rate limit (10/day), and unique tracking code retry
citizenRouter.post('/reports', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = createReportSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid report fields.' });
  }

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const dailyLimit = Number.parseInt(process.env.REPORT_DAILY_LIMIT ?? '', 10) || DEFAULT_DAILY_REPORT_LIMIT;
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: recentCount } = await admin
    .from('reports')
    .select('id', { count: 'exact', head: true })
    .eq('reporter_id', req.authUser!.id)
    .gte('created_at', since24h);

  if ((recentCount ?? 0) >= dailyLimit) {
    return res.status(429).json({
      error: `Daily submission limit reached (${dailyLimit} reports per 24 hours). Please try again tomorrow.`,
    });
  }

  // Idempotency guard against accidental double-submission
  if (parsed.data.idempotency_key) {
    const { data: existing } = await admin
      .from('reports')
      .select('case_id,cases(tracking_code,status)')
      .eq('idempotency_key', parsed.data.idempotency_key)
      .maybeSingle();
    if (existing) {
      return res.json({
        duplicateSubmit: true,
        caseId: existing.case_id,
        trackingCode: (existing as unknown as { cases?: { tracking_code?: string } }).cases?.tracking_code,
      });
    }
  }

  const [cityRes, areaRes, catRes, rulesRes] = await Promise.all([
    admin.from('cities').select('id,code,name').eq('id', parsed.data.city_id).eq('is_active', true).maybeSingle(),
    admin.from('areas').select('id,city_id,name').eq('id', parsed.data.area_id).eq('is_active', true).maybeSingle(),
    admin.from('categories').select('id,code,name,min_severity').eq('code', parsed.data.category_code).eq('is_active', true).maybeSingle(),
    admin.from('routing_rules').select('*').eq('is_active', true).eq('city_id', parsed.data.city_id),
  ]);

  if (!cityRes.data) return res.status(400).json({ error: 'Selected city is invalid or inactive.' });
  if (!areaRes.data || areaRes.data.city_id !== cityRes.data.id) {
    return res.status(400).json({ error: 'Selected area does not belong to the chosen city.' });
  }
  if (!catRes.data) return res.status(400).json({ error: 'Selected category is invalid or inactive.' });

  const finalSeverity = enforceMinimumSeverity(
    catRes.data.code as CategoryCode,
    parsed.data.severity,
    catRes.data.min_severity
  );

  const routing = resolveRoutingDepartment(
    { cityId: cityRes.data.id, areaId: areaRes.data.id, categoryId: catRes.data.id },
    (rulesRes.data ?? []) as RoutingRule[]
  );

  const priorityScore = calculateCasePriority({ severity: finalSeverity, createdAt: new Date(), supportCount: 0 });
  const publicLat = roundPublicCoordinate(parsed.data.lat);
  const publicLng = roundPublicCoordinate(parsed.data.lng);

  let createdCase: { id: string; tracking_code: string; status: string } | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const trackingCode = generateCryptoTrackingCode(cityRes.data.code);
    const { data, error } = await admin
      .from('cases')
      .insert({
        tracking_code: trackingCode,
        category_id: catRes.data.id,
        city_id: cityRes.data.id,
        area_id: areaRes.data.id,
        department_id: routing.departmentId,
        reporter_id: req.authUser!.id,
        is_anonymous: parsed.data.is_anonymous,
        title: parsed.data.title,
        description: parsed.data.description,
        severity: finalSeverity,
        priority_score: priorityScore,
        status: routing.status,
        exact_lat: parsed.data.lat,
        exact_lng: parsed.data.lng,
        public_lat: publicLat,
        public_lng: publicLng,
        location_label: parsed.data.location_label || `${areaRes.data.name}, ${cityRes.data.name}`,
        primary_photo_path: parsed.data.photo_path,
      })
      .select('id,tracking_code,status')
      .single();

    if (!error && data) {
      createdCase = data;
      break;
    }
    if (error?.code !== '23505') {
      return res.status(500).json({ error: 'Could not create civic case record.' });
    }
  }

  if (!createdCase) {
    return res.status(500).json({ error: 'Could not generate a unique tracking code. Please retry.' });
  }

  const { error: reportErr } = await admin.from('reports').insert({
    case_id: createdCase.id,
    reporter_id: req.authUser!.id,
    category_id: catRes.data.id,
    city_id: cityRes.data.id,
    area_id: areaRes.data.id,
    title: parsed.data.title,
    description: parsed.data.description,
    severity: finalSeverity,
    is_anonymous: parsed.data.is_anonymous,
    photo_path: parsed.data.photo_path,
    ai_raw_response: parsed.data.ai_raw_response ?? null,
    ai_model: parsed.data.ai_model ?? null,
    ai_analyzed_at: parsed.data.ai_analyzed_at ?? null,
    ai_overridden: parsed.data.ai_overridden,
    idempotency_key: parsed.data.idempotency_key ?? null,
  });

  if (reportErr) {
    await admin.from('cases').delete().eq('id', createdCase.id);
    return res.status(500).json({ error: 'Could not save report submission details. Please retry.' });
  }

  await admin.from('case_events').insert([
    {
      case_id: createdCase.id,
      actor_id: req.authUser!.id,
      actor_role: 'citizen',
      previous_status: null,
      new_status: 'submitted',
      remarks: 'Report submitted by citizen.',
      is_internal: false,
    },
    {
      case_id: createdCase.id,
      actor_role: 'system',
      previous_status: 'submitted',
      new_status: routing.status,
      remarks: routing.reason,
      is_internal: false,
    },
  ]);

  await admin.from('notifications').insert({
    user_id: req.authUser!.id,
    city_id: cityRes.data.id,
    area_id: areaRes.data.id,
    case_id: createdCase.id,
    type: 'report_submitted',
    title: 'Report submitted',
    message: `Tracking code ${createdCase.tracking_code} has been created (${routing.status === 'assigned' ? 'routed to department' : 'needs routing'}).`,
    location_label: `${areaRes.data.name}, ${cityRes.data.name}`,
    dedupe_key: `report_submitted:${createdCase.id}:${req.authUser!.id}`,
  });

  return res.status(201).json({
    caseId: createdCase.id,
    trackingCode: createdCase.tracking_code,
    status: createdCase.status,
    severity: finalSeverity,
    routingStatus: routing.status,
  });
});

// Citizen dashboard summary & report history
citizenRouter.get('/citizen/dashboard', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data: myCases } = await admin
    .from('cases')
    .select('id,tracking_code,title,status,severity,created_at,updated_at,areas(name),cities(name),categories(name)')
    .eq('reporter_id', req.authUser!.id)
    .order('created_at', { ascending: false });

  const list = myCases ?? [];
  const inProgressStatuses = new Set(['submitted', 'needs_routing', 'assigned', 'accepted', 'pending_inspection', 'inspection', 'work_started']);
  const resolvedStatuses = new Set(['repair_completed', 'citizen_verification', 'closed', 'closed_without_citizen_confirmation']);

  const [announcementsRes, fixedRes, unreadRes] = await Promise.all([
    admin.from('announcements').select('*').eq('status', 'published').order('created_at', { ascending: false }).limit(5),
    admin.from('public_cases_view').select('*').in('status', ['closed', 'closed_without_citizen_confirmation']).not('repair_photo_path', 'is', null).order('repair_completed_at', { ascending: false }).limit(4),
    admin.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', req.authUser!.id),
  ]);

  return res.json({
    stats: {
      total: list.length,
      inProgress: list.filter((c) => inProgressStatuses.has(c.status)).length,
      resolved: list.filter((c) => resolvedStatuses.has(c.status)).length,
      reopened: list.filter((c) => c.status === 'reopened').length,
      unreadNotifications: unreadRes.count ?? 0,
    },
    recentReports: list.slice(0, 6),
    announcements: announcementsRes.data ?? [],
    recentlyFixed: fixedRes.data ?? [],
  });
});

citizenRouter.get('/reports/my', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });

  let query = admin
    .from('public_cases_view')
    .select('*')
    .in(
      'id',
      (
        await admin.from('cases').select('id').eq('reporter_id', req.authUser!.id)
      ).data?.map((r) => r.id) ?? ['00000000-0000-0000-0000-000000000000']
    )
    .order('created_at', { ascending: false });

  if (req.query.status) query = query.eq('status', String(req.query.status));
  if (req.query.category_code) query = query.eq('category_code', String(req.query.category_code));
  if (req.query.severity) query = query.eq('severity', Number(req.query.severity));

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: 'Could not load your reports.' });

  const q = String(req.query.q ?? '').trim().toLowerCase();
  const filtered = q
    ? (data ?? []).filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.tracking_code.toLowerCase().includes(q) ||
          item.area_name.toLowerCase().includes(q)
      )
    : data ?? [];

  return res.json({ items: filtered });
});

// Community support (add / remove) — DB-atomic count recalculation
citizenRouter.post('/cases/:id/support', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { error: insertErr } = await admin.from('citizen_support').insert({
    case_id: req.params.id,
    user_id: req.authUser!.id,
  });
  if (insertErr) {
    if (insertErr.code === '23505') return res.status(409).json({ error: 'You have already supported this report.' });
    return res.status(400).json({ error: 'Could not support this report.' });
  }

  const { data: count } = await admin.rpc('recalculate_case_support', { p_case_id: req.params.id });
  return res.status(201).json({ supported: true, supportCount: Number(count ?? 0) });
});

citizenRouter.delete('/cases/:id/support', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  await admin.from('citizen_support').delete().eq('case_id', req.params.id).eq('user_id', req.authUser!.id);
  const { data: count } = await admin.rpc('recalculate_case_support', { p_case_id: req.params.id });
  return res.json({ supported: false, supportCount: Number(count ?? 0) });
});

// Confirm issue still exists (private record; aggregate count returned)
citizenRouter.post('/cases/:id/confirm', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { error } = await admin.from('issue_confirmations').insert({
    case_id: req.params.id,
    user_id: req.authUser!.id,
    confirmation_type: 'still_exists',
  });
  if (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'You already confirmed this issue still exists.' });
    return res.status(400).json({ error: 'Could not record confirmation.' });
  }
  const { data: count } = await admin.rpc('recalculate_case_confirmations', { p_case_id: req.params.id });
  return res.status(201).json({ confirmed: true, confirmationCount: Number(count ?? 0) });
});

// Public-safe community feedback comments
citizenRouter.get('/cases/:id/feedback', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });

  const { data, error } = await admin
    .from('case_feedback')
    .select('id,comment,is_anonymous,created_at,profiles(full_name)')
    .eq('case_id', req.params.id)
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return res.status(500).json({ error: 'Could not load feedback.' });

  const items = (data ?? []).map((f) => ({
    id: f.id,
    comment: f.comment,
    author: f.is_anonymous ? 'Anonymous Citizen' : (f as unknown as { profiles?: { full_name?: string } }).profiles?.full_name ?? 'Citizen',
    created_at: f.created_at,
  }));
  return res.json({ items });
});

citizenRouter.post('/cases/:id/feedback', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = feedbackSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid feedback.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const sanitized = redactBasicPII(parsed.data.comment);
  const { data, error } = await admin
    .from('case_feedback')
    .insert({
      case_id: req.params.id,
      user_id: req.authUser!.id,
      comment: sanitized,
      is_anonymous: parsed.data.is_anonymous,
    })
    .select('id,comment,is_anonymous,created_at')
    .single();

  if (error) return res.status(500).json({ error: 'Could not post feedback.' });
  return res.status(201).json({
    item: { ...data, author: parsed.data.is_anonymous ? 'Anonymous Citizen' : req.authUser!.profile.full_name },
  });
});

// Abuse report submission (reporter identity never exposed publicly)
citizenRouter.post('/cases/:id/abuse-report', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = abuseReportSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid abuse report.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { error } = await admin.from('abuse_reports').insert({
    case_id: req.params.id,
    reporter_id: req.authUser!.id,
    reason_type: parsed.data.reason_type,
    details: parsed.data.details,
  });

  if (error) return res.status(500).json({ error: 'Could not submit moderation report.' });
  return res.status(201).json({ submitted: true });
});

// Citizen repair verification (confirm fixed or reopen)
citizenRouter.post('/cases/:id/verify', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = citizenVerificationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid verification decision.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data: c } = await admin.from('cases').select('*').eq('id', req.params.id).maybeSingle();
  if (!c) return res.status(404).json({ error: 'Case not found.' });
  if (c.reporter_id !== req.authUser!.id && req.authUser!.profile.role !== 'admin') {
    return res.status(403).json({ error: 'Only the reporting citizen can verify this repair.' });
  }
  if (!['citizen_verification', 'repair_completed'].includes(c.status)) {
    return res.status(400).json({ error: 'This case is not awaiting citizen verification.' });
  }

  const nextStatus = parsed.data.decision === 'verified_fixed' ? 'closed' : 'reopened';
  await admin
    .from('cases')
    .update({
      status: nextStatus,
      closure_reason: parsed.data.decision === 'verified_fixed' ? 'citizen_verified' : null,
    })
    .eq('id', c.id);

  await admin
    .from('verification_records')
    .update({
      decision: parsed.data.decision,
      verified_by_citizen_id: req.authUser!.id,
      citizen_feedback: parsed.data.feedback || null,
      decided_at: new Date().toISOString(),
    })
    .eq('case_id', c.id)
    .eq('decision', 'pending');

  await admin.from('case_events').insert({
    case_id: c.id,
    actor_id: req.authUser!.id,
    actor_role: 'citizen',
    previous_status: c.status,
    new_status: nextStatus,
    remarks: parsed.data.feedback || (nextStatus === 'closed' ? 'Citizen verified repair completion.' : 'Citizen reported issue remains unresolved.'),
    is_internal: false,
  });

  await recordAuditLog({
    actorId: req.authUser!.id,
    actorRole: 'citizen',
    action: `verification_${parsed.data.decision}`,
    targetTable: 'cases',
    targetId: c.id,
  });

  return res.json({ status: nextStatus, decision: parsed.data.decision });
});

// Notifications & Neighbourhood Preferences
citizenRouter.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });

  const [notifsRes, readsRes] = await Promise.all([
    admin.from('notifications').select('*').eq('user_id', req.authUser!.id).order('created_at', { ascending: false }).limit(50),
    admin.from('notification_reads').select('notification_id').eq('user_id', req.authUser!.id),
  ]);

  const readSet = new Set((readsRes.data ?? []).map((r) => r.notification_id));
  const items = (notifsRes.data ?? []).map((n) => ({ ...n, is_read: readSet.has(n.id) }));
  return res.json({ items });
});

citizenRouter.post('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  await admin
    .from('notification_reads')
    .upsert({ notification_id: req.params.id, user_id: req.authUser!.id }, { onConflict: 'notification_id,user_id' });
  return res.json({ read: true });
});

citizenRouter.get('/preferences/alerts', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data } = await admin
    .from('user_location_preferences')
    .select('*')
    .eq('user_id', req.authUser!.id)
    .maybeSingle();

  return res.json({
    preferences: data ?? {
      city_id: req.authUser!.profile.city_id,
      area_id: req.authUser!.profile.area_id,
      radius_meters: 2500,
      category_codes: [],
      min_severity: 1,
      notify_nearby_issues: true,
      notify_critical_hazards: true,
      notify_status_changes: true,
      notify_verified_repairs: true,
    },
  });
});

citizenRouter.put('/preferences/alerts', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = alertPreferencesSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid alert preferences.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data, error } = await admin
    .from('user_location_preferences')
    .upsert({ user_id: req.authUser!.id, ...parsed.data }, { onConflict: 'user_id' })
    .select('*')
    .single();

  if (error) return res.status(500).json({ error: 'Could not save alert preferences.' });
  return res.json({ preferences: data });
});

citizenRouter.get('/alerts/nearby', requireAuth, async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });

  const { data: prefs } = await admin
    .from('user_location_preferences')
    .select('*')
    .eq('user_id', req.authUser!.id)
    .maybeSingle();

  if (!prefs || (!prefs.city_id && !prefs.area_id)) {
    return res.json({ items: [], message: 'Choose a preferred city or area to see nearby alerts.' });
  }

  let preferredArea: Pick<Area, 'center_lat' | 'center_lng'> | null = null;
  if (prefs.area_id) {
    const { data: area } = await admin.from('areas').select('center_lat,center_lng').eq('id', prefs.area_id).maybeSingle();
    preferredArea = area;
  }

  const { data: publicCases } = await admin
    .from('public_cases_view')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(150);

  const matched = ((publicCases ?? []) as PublicCase[]).filter((item) =>
    matchesAlertPreferences(item, prefs, preferredArea)
  );
  return res.json({ items: matched.slice(0, 20) });
});
