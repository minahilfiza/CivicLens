// Server-side helper to write append-only security and administration entries to audit_logs.

import { getSupabaseAdmin } from './supabase/server';

export async function recordAuditLog(entry: {
  actorId: string | null;
  actorRole: string;
  action: string;
  targetTable: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  try {
    await admin.from('audit_logs').insert({
      actor_id: entry.actorId,
      actor_role: entry.actorRole,
      action: entry.action,
      target_table: entry.targetTable,
      target_id: entry.targetId ?? null,
      metadata: entry.metadata ?? {},
    });
  } catch {
    // Non-blocking audit logging failure should not crash the response after committed mutation.
  }
}
