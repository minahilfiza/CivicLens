// Administrator Portal API routes covering all 16 management sections with strict server-side role checks.

import { Router } from 'express';
import { z } from 'zod';
import { computeAverageResolutionHours, computeGroupCounts, computeMonthlyVolume } from '../../src/lib/logic/analytics';
import { computeAreaFactualMetrics } from '../../src/lib/logic/infrastructureHealth';
import { SOURCE_BADGES, type PublicCase } from '../../src/types/database';
import { recordAuditLog } from '../lib/audit';
import { getSupabaseAdmin } from '../lib/supabase/server';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth';

export const adminRouter = Router();

adminRouter.use('/admin', requireAuth, requireRole('admin'));

adminRouter.get('/admin/overview', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const [casesRes, profilesRes, departmentsRes, abuseRes, auditsRes] = await Promise.all([
    admin.from('public_cases_view').select('*'),
    admin.from('profiles').select('role,account_status'),
    admin.from('departments').select('id,name,is_active'),
    admin.from('abuse_reports').select('id', { count: 'exact', head: true }).eq('moderation_status', 'pending'),
    admin.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(12),
  ]);

  const cases = (casesRes.data ?? []) as PublicCase[];
  const profiles = profilesRes.data ?? [];
  const openStatuses = new Set(['submitted', 'needs_routing', 'assigned', 'accepted', 'pending_inspection', 'inspection', 'work_started', 'reopened']);

  return res.json({
    stats: {
      totalReports: cases.length,
      openCases: cases.filter((c) => openStatuses.has(c.status)).length,
      resolvedCases: cases.filter((c) => ['repair_completed', 'citizen_verification', 'closed', 'closed_without_citizen_confirmation'].includes(c.status)).length,
      reopenedCases: cases.filter((c) => c.status === 'reopened').length,
      pendingRouting: cases.filter((c) => c.status === 'needs_routing').length,
      activeCitizens: profiles.filter((p) => p.role === 'citizen' && p.account_status === 'active').length,
      registeredOfficers: profiles.filter((p) => p.role === 'officer').length,
      pendingModeration: abuseRes.count ?? 0,
      departmentsCount: departmentsRes.data?.length ?? 0,
    },
    recentActivity: auditsRes.data ?? [],
  });
});

adminRouter.get('/admin/reports', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });

  const { data } = await admin.from('public_cases_view').select('*').order('created_at', { ascending: false }).limit(300);
  return res.json({ items: data ?? [] });
});

adminRouter.post('/admin/reports/:id/assign', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({ department_id: z.string().uuid(), remarks: z.string().trim().max(400).default('') });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid department_id required.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data: existing } = await admin.from('cases').select('status,department_id').eq('id', req.params.id).maybeSingle();
  if (!existing) return res.status(404).json({ error: 'Case not found.' });

  await admin.from('cases').update({ department_id: parsed.data.department_id, status: 'assigned' }).eq('id', req.params.id);
  await admin.from('case_events').insert({
    case_id: req.params.id,
    actor_id: req.authUser!.id,
    actor_role: 'admin',
    previous_status: existing.status,
    new_status: 'assigned',
    remarks: parsed.data.remarks || 'Department assigned by administrator.',
    is_internal: false,
  });

  await recordAuditLog({
    actorId: req.authUser!.id,
    actorRole: 'admin',
    action: 'admin_assign_department',
    targetTable: 'cases',
    targetId: req.params.id,
    metadata: { department_id: parsed.data.department_id },
  });
  return res.json({ ok: true });
});

adminRouter.get('/admin/users', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });

  let query = admin.from('profiles').select('id,full_name,email,role,city_id,area_id,department_id,officer_verified,account_status,suspension_reason,created_at');
  if (req.query.role) query = query.eq('role', String(req.query.role));
  const { data } = await query.order('created_at', { ascending: false });
  return res.json({ items: data ?? [] });
});

adminRouter.patch('/admin/users/:id/status', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    account_status: z.enum(['active', 'suspended', 'deactivated']),
    reason: z.string().trim().min(3).max(400),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Status and reason are required.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  await admin
    .from('profiles')
    .update({ account_status: parsed.data.account_status, suspension_reason: parsed.data.reason })
    .eq('id', req.params.id);

  await recordAuditLog({
    actorId: req.authUser!.id,
    actorRole: 'admin',
    action: 'admin_update_account_status',
    targetTable: 'profiles',
    targetId: req.params.id,
    metadata: parsed.data,
  });
  return res.json({ ok: true });
});

adminRouter.post('/admin/officers/invite', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    full_name: z.string().trim().min(2).max(120),
    department_id: z.string().uuid(),
    assigned_city_id: z.string().uuid().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid officer details.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  // Uses Supabase Auth invite flow — admin never sees or stores officer passwords.
  const { data: invite, error } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
    data: { full_name: parsed.data.full_name },
  });
  if (error || !invite.user) return res.status(400).json({ error: error?.message ?? 'Could not invite officer.' });

  await admin.from('profiles').upsert({
    id: invite.user.id,
    email: parsed.data.email,
    full_name: parsed.data.full_name,
    role: 'officer',
    department_id: parsed.data.department_id,
    assigned_city_id: parsed.data.assigned_city_id ?? null,
    officer_verified: true,
    account_status: 'active',
  });

  await recordAuditLog({
    actorId: req.authUser!.id,
    actorRole: 'admin',
    action: 'admin_invite_officer',
    targetTable: 'profiles',
    targetId: invite.user.id,
    metadata: { department_id: parsed.data.department_id },
  });
  return res.status(201).json({ officerId: invite.user.id });
});

adminRouter.get('/admin/departments', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });
  const { data } = await admin.from('departments').select('*').order('name');
  return res.json({ items: data ?? [] });
});

adminRouter.post('/admin/departments', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    code: z.string().trim().min(2).max(24).transform((s) => s.toUpperCase()),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(400).default(''),
    contact_email: z.string().trim().email().nullable().optional(),
    contact_phone: z.string().trim().max(40).nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid department.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data, error } = await admin.from('departments').insert({ ...parsed.data, is_officially_connected: false }).select('*').single();
  if (error) return res.status(400).json({ error: error.message });

  await recordAuditLog({ actorId: req.authUser!.id, actorRole: 'admin', action: 'admin_create_department', targetTable: 'departments', targetId: data.id });
  return res.status(201).json({ item: data });
});

adminRouter.get('/admin/routing-rules', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });
  const { data } = await admin
    .from('routing_rules')
    .select('*,cities(name),areas(name),categories(code,name),departments(name)')
    .order('priority', { ascending: true });
  return res.json({ items: data ?? [] });
});

adminRouter.post('/admin/routing-rules', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    city_id: z.string().uuid(),
    area_id: z.string().uuid().nullable().optional(),
    category_id: z.string().uuid(),
    department_id: z.string().uuid(),
    priority: z.number().int().min(1).max(1000).default(100),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid routing rule.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data, error } = await admin.from('routing_rules').insert({ ...parsed.data, area_id: parsed.data.area_id ?? null }).select('*').single();
  if (error) return res.status(400).json({ error: error.message });

  await recordAuditLog({ actorId: req.authUser!.id, actorRole: 'admin', action: 'admin_create_routing_rule', targetTable: 'routing_rules', targetId: data.id });
  return res.status(201).json({ item: data });
});

adminRouter.patch('/admin/categories/:id', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    description: z.string().trim().max(400).optional(),
    min_severity: z.number().int().min(1).max(5).optional(),
    duplicate_radius_m: z.number().int().min(10).max(5000).optional(),
    is_active: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid category update.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data, error } = await admin.from('categories').update(parsed.data).eq('id', req.params.id).select('*').single();
  if (error) return res.status(400).json({ error: error.message });

  await recordAuditLog({ actorId: req.authUser!.id, actorRole: 'admin', action: 'admin_update_category', targetTable: 'categories', targetId: req.params.id, metadata: parsed.data });
  return res.json({ item: data });
});

adminRouter.get('/admin/moderation', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', abuseReports: [], feedback: [] });

  const [abuseRes, feedbackRes] = await Promise.all([
    admin.from('abuse_reports').select('*,cases(tracking_code,title)').order('created_at', { ascending: false }).limit(100),
    admin.from('case_feedback').select('*,cases(tracking_code,title)').order('created_at', { ascending: false }).limit(100),
  ]);
  return res.json({ abuseReports: abuseRes.data ?? [], feedback: feedbackRes.data ?? [] });
});

adminRouter.patch('/admin/moderation/:id', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    moderation_status: z.enum(['dismissed', 'confirmed', 'escalated']),
    moderation_reason: z.string().trim().min(3).max(400),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Status and reason are required.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  await admin
    .from('abuse_reports')
    .update({ ...parsed.data, reviewed_by: req.authUser!.id, reviewed_at: new Date().toISOString() })
    .eq('id', req.params.id);

  await recordAuditLog({ actorId: req.authUser!.id, actorRole: 'admin', action: 'admin_moderate_abuse_report', targetTable: 'abuse_reports', targetId: req.params.id, metadata: parsed.data });
  return res.json({ ok: true });
});

adminRouter.get('/admin/content', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', articles: [], announcements: [] });

  const [articlesRes, annRes] = await Promise.all([
    admin.from('articles').select('*').order('created_at', { ascending: false }),
    admin.from('announcements').select('*').order('created_at', { ascending: false }),
  ]);
  return res.json({ articles: articlesRes.data ?? [], announcements: annRes.data ?? [] });
});

adminRouter.post('/admin/announcements', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    title: z.string().trim().min(4).max(160),
    body: z.string().trim().min(10).max(2000),
    source_badge: z.enum(SOURCE_BADGES),
    priority: z.enum(['low', 'normal', 'high', 'critical']).default('normal'),
    status: z.enum(['draft', 'published', 'unpublished', 'withdrawn']).default('published'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid announcement.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data, error } = await admin.from('announcements').insert({ ...parsed.data, created_by: req.authUser!.id }).select('*').single();
  if (error) return res.status(400).json({ error: error.message });

  await recordAuditLog({ actorId: req.authUser!.id, actorRole: 'admin', action: 'admin_create_announcement', targetTable: 'announcements', targetId: data.id });
  return res.status(201).json({ item: data });
});

adminRouter.post('/admin/articles', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    headline: z.string().trim().min(4).max(180),
    description: z.string().trim().min(10).max(4000),
    article_category: z.string().trim().min(2).max(60),
    source_badge: z.enum(SOURCE_BADGES),
    source_url: z
      .string()
      .trim()
      .url()
      .refine((u) => u.startsWith('https://') || u.startsWith('http://'), 'Source URL must use http or https.')
      .nullable()
      .optional(),
    status: z.enum(['draft', 'published', 'unpublished', 'withdrawn']).default('published'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid article.' });

  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data, error } = await admin
    .from('articles')
    .insert({ ...parsed.data, created_by: req.authUser!.id, published_at: parsed.data.status === 'published' ? new Date().toISOString() : null })
    .select('*')
    .single();
  if (error) return res.status(400).json({ error: error.message });

  await recordAuditLog({ actorId: req.authUser!.id, actorRole: 'admin', action: 'admin_create_article', targetTable: 'articles', targetId: data.id });
  return res.status(201).json({ item: data });
});

adminRouter.get('/admin/analytics', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  let query = admin.from('public_cases_view').select('*');
  if (req.query.city_id) query = query.eq('city_id', String(req.query.city_id));
  if (req.query.category_code) query = query.eq('category_code', String(req.query.category_code));
  if (req.query.severity) query = query.eq('severity', Number(req.query.severity));

  const { data } = await query;
  const cases = (data ?? []) as PublicCase[];
  const openStatuses = new Set(['submitted', 'needs_routing', 'assigned', 'accepted', 'pending_inspection', 'inspection', 'work_started', 'reopened']);

  return res.json({
    totalCases: cases.length,
    openVsResolved: [
      { name: 'Open', count: cases.filter((c) => openStatuses.has(c.status)).length },
      { name: 'Resolved / Closed', count: cases.filter((c) => !openStatuses.has(c.status)).length },
    ],
    byCategory: computeGroupCounts(cases as unknown as Record<string, unknown>[], (r) => String(r.category_name)),
    byCity: computeGroupCounts(cases as unknown as Record<string, unknown>[], (r) => String(r.city_name)),
    bySeverity: computeGroupCounts(cases as unknown as Record<string, unknown>[], (r) => `Level ${String(r.severity)}`),
    byDepartment: computeGroupCounts(cases as unknown as Record<string, unknown>[], (r) => String(r.department_name || 'Needs Routing')),
    byMonth: computeMonthlyVolume(cases),
    avgResolutionHours: computeAverageResolutionHours(cases),
    areaHealthMetrics: computeAreaFactualMetrics(cases),
  });
});

adminRouter.get('/admin/audit-logs', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });
  const { data } = await admin.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200);
  return res.json({ items: data ?? [] });
});

adminRouter.get('/admin/settings', async (_req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });
  const { data } = await admin.from('system_settings').select('*').order('key');
  return res.json({ items: data ?? [] });
});

adminRouter.post('/admin/run-verification-sweep', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const { data, error } = await admin.rpc('close_expired_verifications');
  if (error) return res.status(500).json({ error: error.message });

  await recordAuditLog({ actorId: req.authUser!.id, actorRole: 'admin', action: 'admin_run_verification_sweep', targetTable: 'cases', metadata: { closedCount: data } });
  return res.json({ closedCount: Number(data ?? 0) });
});
