// Controlled 8-stage civic status lifecycle and server-side transition validator.

import type { CaseStatus } from '../../types/database';

const ALLOWED_TRANSITIONS: Record<CaseStatus, ReadonlyArray<CaseStatus>> = {
  submitted: ['assigned', 'needs_routing', 'accepted'],
  needs_routing: ['assigned', 'closed'],
  assigned: ['accepted', 'needs_routing', 'pending_inspection', 'inspection'],
  accepted: ['pending_inspection', 'inspection', 'work_started', 'needs_routing'],
  pending_inspection: ['inspection', 'work_started', 'needs_routing'],
  inspection: ['work_started', 'needs_routing', 'repair_completed'],
  work_started: ['repair_completed', 'needs_routing'],
  repair_completed: ['citizen_verification', 'closed'],
  citizen_verification: ['closed', 'reopened', 'closed_without_citizen_confirmation'],
  reopened: ['accepted', 'inspection', 'work_started', 'assigned', 'needs_routing'],
  closed: ['reopened'],
  closed_without_citizen_confirmation: ['reopened'],
};

export function isValidStatusTransition(from: CaseStatus, to: CaseStatus): boolean {
  if (from === to) return true;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getAllowedNextStatuses(current: CaseStatus): ReadonlyArray<CaseStatus> {
  return ALLOWED_TRANSITIONS[current] ?? [];
}

export function requiresRepairEvidence(targetStatus: CaseStatus): boolean {
  return targetStatus === 'repair_completed' || targetStatus === 'citizen_verification';
}
