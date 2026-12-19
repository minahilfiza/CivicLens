// Pure aggregation helpers computing real analytics strictly from database records.

import type { PublicCase } from '../../types/database';

export function computeMonthlyVolume(cases: Pick<PublicCase, 'created_at'>[]): Array<{ month: string; count: number }> {
  const map = new Map<string, number>();
  for (const item of cases) {
    const dt = new Date(item.created_at);
    if (!Number.isFinite(dt.getTime())) continue;
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));
}

export function computeGroupCounts<T extends Record<string, unknown>>(
  rows: T[],
  keyFn: (row: T) => string
): Array<{ name: string; count: number }> {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = keyFn(row) || 'Unassigned';
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

export function computeAverageResolutionHours(
  cases: Array<{ created_at: string; repair_completed_at: string | null }>
): number | null {
  const durations: number[] = [];
  for (const c of cases) {
    if (!c.repair_completed_at) continue;
    const diffMs = new Date(c.repair_completed_at).getTime() - new Date(c.created_at).getTime();
    if (Number.isFinite(diffMs) && diffMs >= 0) {
      durations.push(diffMs / (1000 * 60 * 60));
    }
  }
  if (durations.length === 0) return null;
  return Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10;
}
