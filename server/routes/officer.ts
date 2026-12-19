// Government Officer Portal API routes strictly scoped by verified department and jurisdiction.

import { randomUUID } from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { canOfficerManageCase } from '../../src/lib/auth/permissions';
import { ALLOWED_IMAGE_MIMES, MAX_IMAGE_BYTES } from '../../src/lib/constants/civic';
import { calculateCasePriority } from '../../src/lib/logic/severity';
import { isValidStatusTransition, requiresRepairEvidence } from '../../src/lib/logic/status';
import { getVerificationDeadline } from '../../src/lib/logic/verification';
import { officerInspectionSchema, officerStatusUpdateSchema } from '../../src/lib/validation/report';
import type { CaseStatus } from '../../src/types/database';
import { recordAuditLog } from '../lib/audit';
import { getSupabaseAdmin } from '../lib/supabase/server';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth';

export const officerRouter = Router();

officerRouter.use('/officer', requireAuth, requireRole('officer', 'admin'));

async function loadScopedCase(req: AuthenticatedRequest, caseId: string) {
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false as const, status: 503, error: 'Supabase is not configured.' };

  const { data: c } = await admin.from('cases').select('*').eq('id', caseId).maybeSingle();
  if (!c) return { ok: false as const, status: 404, error: 'Case not found.' };

  if (req.authUser!.profile.role !== 'admin' && !canOfficerManageCase(req.authUser!.profile, c)) {
    return { ok: false as const, status: 403, error: 'This case is outside your assigned department or jurisdiction.' };
  }
  return { ok: true as const, admin, c };
}

officerRouter.get('/officer/summary', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.' });

  const profile = req.authUser!.profile;
  let query = admin.from('cases').select('id,status,severity,support_count,created_at,city_id,area_id');
  if (profile.role !== 'admin') {
    query = query.eq('department_id', profile.department_id);
    if (profile.assigned_city_id) query = query.eq('city_id', profile.assigned_city_id);
  }
  const { data } = await query;
  const rows = (data ?? []).filter((r) =>
    profile.role === 'admin' || profile.assigned_area_ids.length === 0 || profile.assigned_area_ids.includes(r.area_id)
  );

  const { data: department } = profile.department_id
    ? await admin.from('departments').select('*').eq('id', profile.department_id).maybeSingle()
    : { data: null };

  return res.json({
    department,
    stats: {
      total: rows.length,
      newAssigned: rows.filter((r) => r.status === 'assigned').length,
      pendingInspection: rows.filter((r) => r.status === 'accepted' || r.status === 'pending_inspection').length,
      inProgress: rows.filter((r) => r.status === 'inspection' || r.status === 'work_started').length,
      resolved: rows.filter((r) => ['repair_completed', 'citizen_verification', 'closed', 'closed_without_citizen_confirmation'].includes(r.status)).length,
      reopened: rows.filter((r) => r.status === 'reopened').length,
      priority: rows.filter((r) => r.severity >= 4 && !['closed', 'closed_without_citizen_confirmation'].includes(r.status)).length,
    },
  });
});

officerRouter.get('/officer/cases', async (req: AuthenticatedRequest, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'Supabase is not configured.', items: [] });

  const profile = req.authUser!.profile;
  let query = admin.from('public_cases_view').select('*');
  if (profile.role !== 'admin') {
    query = query.eq('department_id', profile.department_id);
    if (profile.assigned_city_id) query = query.eq('city_id', profile.assigned_city_id);
  }
  if (req.query.status) query = query.eq('status', String(req.query.status));
  if (req.query.category_code) query = query.eq('category_code', String(req.query.category_code));
  if (req.query.severity) query = query.eq('severity', Number(req.query.severity));
  if (req.query.city_id) query = query.eq('city_id', String(req.query.city_id));
  if (req.query.area_id) query = query.eq('area_id', String(req.query.area_id));

  const { data, error } = await query.order('created_at', { ascending: false }).limit(200);
  if (error) return res.status(500).json({ error: 'Could not load department cases.' });

  const q = String(req.query.q ?? '').trim().toLowerCase();
  let items = (data ?? [])
    .filter((r) => profile.role === 'admin' || profile.assigned_area_ids.length === 0 || profile.assigned_area_ids.includes(r.area_id))
    .filter((r) => !q || r.tracking_code.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || r.area_name.toLowerCase().includes(q))
    .map((r) => ({
      ...r,
      priority_score: calculateCasePriority({ severity: r.severity, createdAt: r.created_at, supportCount: r.support_count }),
    }));

  const sort = String(req.query.sort ?? 'priority');
  if (sort === 'oldest') items.sort((a, b) => a.created_at.localeCompare(b.created_at));
  else if (sort === 'newest') items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  else items.sort((a, b) => b.priority_score - a.priority_score);

  return res.json({ items });
});

officerRouter.get('/officer/cases/:id', async (req: AuthenticatedRequest, res) => {
  const scoped = await loadScopedCase(req, req.params.id);
  if (!scoped.ok) return res.status(scoped.status).json({ error: scoped.error });
  const { admin, c } = scoped;

  const [pubRes, reportRes, eventsRes, verRes] = await Promise.all([
    admin.from('public_cases_view').select('*').eq('id', c.id).single(),
    admin.from('reports').select('ai_raw_response,ai_model,ai_analyzed_at,ai_overridden,photo_path').eq('case_id', c.id).maybeSingle(),
    admin.from('case_events').select('*').eq('case_id', c.id).order('created_at', { ascending: true }),
    admin.from('verification_records').select('*').eq('case_id', c.id).order('created_at', { ascending: false }).limit(5),
  ]);

  return res.json({
    case: pubRes.data,
    aiMeta: reportRes.data,
    events: eventsRes.data ?? [],
    verifications: verRes.data ?? [],
    inspectionScheduledAt: c.inspection_scheduled_at,
    inspectionNotes: c.inspection_notes,
    verificationDueAt: c.verification_due_at,
  });
});

officerRouter.post('/officer/cases/:id/status', async (req: AuthenticatedRequest, res) => {
  const parsed = officerStatusUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid status update.' });

  const scoped = await loadScopedCase(req, req.params.id);
  if (!scoped.ok) return res.status(scoped.status).json({ error: scoped.error });
  const { admin, c } = scoped;

  if (!isValidStatusTransition(c.status as CaseStatus, parsed.data.status)) {
    return res.status(400).json({ error: `Cannot move case from "${c.status}" to "${parsed.data.status}".` });
  }
  if (requiresRepairEvidence(parsed.data.status) && !c.repair_photo_path) {
    return res.status(400).json({ error: 'An after-repair photograph must be uploaded before marking this case completed.' });
  }

  const updateFields: Record<string, unknown> = { status: parsed.data.status };
  if (parsed.data.status === 'accepted' || parsed.data.status === 'work_started') {
    updateFields.assigned_officer_id = req.authUser!.id;
  }
  if (parsed.data.status === 'citizen_verification') {
    updateFields.repair_completed_at = new Date().toISOString();
    updateFields.verification_due_at = getVerificationDeadline().toISOString();
  }

  await admin.from('cases').update(updateFields).eq('id', c.id);
  await admin.from('case_events').insert({
    case_id: c.id,
    actor_id: req.authUser!.id,
    actor_role: req.authUser!.profile.role,
    previous_status: c.status,
    new_status: parsed.data.status,
    remarks: parsed.data.remarks || `Status updated to ${parsed.data.status}.`,
    is_internal: parsed.data.is_internal,
  });

  if (c.reporter_id && !parsed.data.is_internal) {
    await admin.from('notifications').insert({
      user_id: c.reporter_id,
      case_id: c.id,
      type: parsed.data.status === 'citizen_verification' ? 'verification_requested' : 'inspection_update',
      title: parsed.data.status === 'citizen_verification' ? 'Please verify repair' : 'Report status updated',
      message: `Case ${c.tracking_code} moved to ${parsed.data.status.replace(/_/g, ' ')}.`,
      dedupe_key: `status:${c.id}:${parsed.data.status}:${Date.now()}`,
    });
  }

  await recordAuditLog({
    actorId: req.authUser!.id,
    actorRole: req.authUser!.profile.role,
    action: 'officer_status_update',
    targetTable: 'cases',
    targetId: c.id,
    metadata: { from: c.status, to: parsed.data.status, is_internal: parsed.data.is_internal },
  });

  return res.json({ status: parsed.data.status });
});

officerRouter.post('/officer/cases/:id/inspection', async (req: AuthenticatedRequest, res) => {
  const parsed = officerInspectionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid inspection data.' });

  const scoped = await loadScopedCase(req, req.params.id);
  if (!scoped.ok) return res.status(scoped.status).json({ error: scoped.error });
  const { admin, c } = scoped;

  await admin
    .from('cases')
    .update({
      status: 'inspection',
      inspection_scheduled_at: parsed.data.inspection_scheduled_at ?? c.inspection_scheduled_at,
      inspection_notes: parsed.data.inspection_notes,
      assigned_officer_id: req.authUser!.id,
    })
    .eq('id', c.id);

  await admin.from('case_events').insert({
    case_id: c.id,
    actor_id: req.authUser!.id,
    actor_role: req.authUser!.profile.role,
    previous_status: c.status,
    new_status: 'inspection',
    remarks: parsed.data.inspection_notes,
    is_internal: parsed.data.is_internal,
  });

  await recordAuditLog({
    actorId: req.authUser!.id,
    actorRole: req.authUser!.profile.role,
    action: 'officer_record_inspection',
    targetTable: 'cases',
    targetId: c.id,
  });

  return res.json({ status: 'inspection' });
});

// Upload mandatory after-repair photo & move case into Citizen Verification
officerRouter.post('/officer/cases/:id/repair-evidence', async (req: AuthenticatedRequest, res) => {
  const scoped = await loadScopedCase(req, req.params.id);
  if (!scoped.ok) return res.status(scoped.status).json({ error: scoped.error });
  const { admin, c } = scoped;

  const { imageBase64, mimeType, remarks } = req.body ?? {};
  if (!ALLOWED_IMAGE_MIMES.includes(mimeType)) {
    return res.status(400).json({ error: 'After-repair evidence must be JPEG, PNG, or WebP.' });
  }
  const cleanBase64 = typeof imageBase64 === 'string' && imageBase64.includes(',') ? imageBase64.split(',')[1] : String(imageBase64 ?? '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return res.status(400).json({ error: 'After-repair photo must be at most 5 MB.' });
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${c.id}/repair-${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  const { error: uploadErr } = await admin.storage
    .from('repair-evidence')
    .upload(storagePath, buffer, { contentType: mimeType, upsert: false });

  if (uploadErr) return res.status(500).json({ error: `Failed to upload repair evidence: ${uploadErr.message}` });
  const { data: pub } = admin.storage.from('repair-evidence').getPublicUrl(storagePath);

  const dueAt = getVerificationDeadline().toISOString();
  await admin
    .from('cases')
    .update({
      repair_photo_path: pub.publicUrl,
      repair_completed_at: new Date().toISOString(),
      verification_due_at: dueAt,
      status: 'citizen_verification',
    })
    .eq('id', c.id);

  await admin.from('verification_records').insert({
    case_id: c.id,
    before_photo_path: c.primary_photo_path,
    after_photo_path: pub.publicUrl,
    submitted_by_officer_id: req.authUser!.id,
    decision: 'pending',
  });

  await admin.from('case_events').insert({
    case_id: c.id,
    actor_id: req.authUser!.id,
    actor_role: req.authUser!.profile.role,
    previous_status: c.status,
    new_status: 'citizen_verification',
    remarks: String(remarks || 'Repair evidence uploaded. Sent for citizen verification (7-day window).'),
    is_internal: false,
  });

  if (c.reporter_id) {
    await admin.from('notifications').insert({
      user_id: c.reporter_id,
      case_id: c.id,
      type: 'verification_requested',
      title: 'Verify completed repair',
      message: `After-repair evidence uploaded for ${c.tracking_code}. Please confirm whether the issue is fixed within 7 days.`,
      dedupe_key: `verify:${c.id}:${Date.now()}`,
    });
  }

  await recordAuditLog({
    actorId: req.authUser!.id,
    actorRole: req.authUser!.profile.role,
    action: 'officer_upload_repair_evidence',
    targetTable: 'cases',
    targetId: c.id,
  });

  return res.status(201).json({ repairPhotoUrl: pub.publicUrl, status: 'citizen_verification', verificationDueAt: dueAt });
});

officerRouter.post('/officer/cases/:id/flag-routing', async (req: AuthenticatedRequest, res) => {
  const schema = z.object({ reason: z.string().trim().min(5, 'Provide a reason for flagging this report.').max(500) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid reason.' });

  const scoped = await loadScopedCase(req, req.params.id);
  if (!scoped.ok) return res.status(scoped.status).json({ error: scoped.error });
  const { admin, c } = scoped;

  await admin
    .from('cases')
    .update({ status: 'needs_routing', department_id: null, assigned_officer_id: null, routing_flag_reason: parsed.data.reason })
    .eq('id', c.id);

  await admin.from('case_events').insert({
    case_id: c.id,
    actor_id: req.authUser!.id,
    actor_role: req.authUser!.profile.role,
    previous_status: c.status,
    new_status: 'needs_routing',
    remarks: `Flagged for routing review: ${parsed.data.reason}`,
    is_internal: true,
  });

  await recordAuditLog({
    actorId: req.authUser!.id,
    actorRole: req.authUser!.profile.role,
    action: 'officer_flag_needs_routing',
    targetTable: 'cases',
    targetId: c.id,
    metadata: { reason: parsed.data.reason },
  });

  return res.json({ status: 'needs_routing' });
});
