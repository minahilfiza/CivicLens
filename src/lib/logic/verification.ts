// Seven-day citizen repair verification deadline and closure status helper rules.

import { VERIFICATION_TIMEOUT_DAYS } from '../constants/civic';

export function getVerificationDeadline(fromDate = new Date()): Date {
  return new Date(fromDate.getTime() + VERIFICATION_TIMEOUT_DAYS * 24 * 60 * 60 * 1000);
}

export function isVerificationExpired(dueAt: string | Date | null, now = new Date()): boolean {
  if (!dueAt) return false;
  const due = dueAt instanceof Date ? dueAt : new Date(dueAt);
  return Number.isFinite(due.getTime()) && now.getTime() >= due.getTime();
}

export function getClosureLabel(reason: string | null): string {
  switch (reason) {
    case 'citizen_verified':
      return 'Citizen Verified';
    case 'closed_without_citizen_confirmation':
      return 'Closed without citizen confirmation';
    case 'admin_closed':
      return 'Closed by Administrator';
    default:
      return 'Pending';
  }
}
