// Severity clamping and documented operational priority calculation for CivicLens cases.

import type { CategoryCode } from '../../types/database';
import { CATEGORY_DEFAULT_MIN_SEVERITY } from '../constants/civic';

export function enforceMinimumSeverity(
  categoryCode: CategoryCode,
  requestedSeverity: number,
  dbMinSeverity?: number
): number {
  const minSev = Math.max(1, Math.min(5, dbMinSeverity ?? CATEGORY_DEFAULT_MIN_SEVERITY[categoryCode] ?? 1));
  const clamped = Math.max(1, Math.min(5, Math.round(requestedSeverity)));
  return Math.max(clamped, minSev);
}

/**
 * Documented officer queue priority formula:
 * priority = (severity * 20) + min(daysOpen * 2, 40) + min(supportCount * 3, 30)
 * Higher score means higher queue urgency (range: 20 to 170).
 */
export function calculateCasePriority(input: {
  severity: number;
  createdAt: string | Date;
  supportCount: number;
  now?: Date;
}): number {
  const now = input.now ?? new Date();
  const created = input.createdAt instanceof Date ? input.createdAt : new Date(input.createdAt);
  const ageMs = Math.max(0, now.getTime() - created.getTime());
  const daysOpen = ageMs / (1000 * 60 * 60 * 24);

  const severityPart = Math.max(1, Math.min(5, input.severity)) * 20;
  const agePart = Math.min(daysOpen * 2, 40);
  const supportPart = Math.min(Math.max(0, input.supportCount) * 3, 30);

  return Math.round((severityPart + agePart + supportPart) * 100) / 100;
}
