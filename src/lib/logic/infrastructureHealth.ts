// Factual area-level infrastructure metrics (no invented composite health formula).

import { OPEN_CASE_STATUSES, type PublicCase } from '../../types/database';

export interface AreaFactualMetrics {
  areaId: string;
  areaName: string;
  cityName: string;
  totalReports: number;
  openReports: number;
  resolvedReports: number;
  avgSeverity: number;
  avgDaysOpen: number;
  topRecurringCategory: string;
  hotspotFlag: boolean;
}

/**
 * Computes transparent raw indicators directly from real cases.
 * Per docs/CIVICLENS_SPEC.md Section 19, no unapproved numeric "health score"
 * formula is invented here.
 */
export function computeAreaFactualMetrics(cases: PublicCase[], now = new Date()): AreaFactualMetrics[] {
  const groups = new Map<string, PublicCase[]>();
  for (const c of cases) {
    const existing = groups.get(c.area_id) ?? [];
    existing.push(c);
    groups.set(c.area_id, existing);
  }

  return Array.from(groups.entries())
    .map(([areaId, items]) => {
      const openItems = items.filter((i) => OPEN_CASE_STATUSES.has(i.status));
      const resolvedItems = items.length - openItems.length;
      const avgSeverity =
        items.length > 0
          ? Math.round((items.reduce((acc, i) => acc + i.severity, 0) / items.length) * 10) / 10
          : 0;
      const avgDaysOpen =
        openItems.length > 0
          ? Math.round(
              (openItems.reduce((acc, i) => acc + Math.max(0, now.getTime() - new Date(i.created_at).getTime()), 0) /
                openItems.length /
                (1000 * 60 * 60 * 24)) *
                10
            ) / 10
          : 0;

      const catCounts = new Map<string, number>();
      for (const i of items) {
        catCounts.set(i.category_name, (catCounts.get(i.category_name) ?? 0) + 1);
      }
      const sortedCats = Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1]);
      const topRecurringCategory = sortedCats[0]?.[0] ?? 'None';
      const hasRecurring = (sortedCats[0]?.[1] ?? 0) >= 3;

      return {
        areaId,
        areaName: items[0].area_name,
        cityName: items[0].city_name,
        totalReports: items.length,
        openReports: openItems.length,
        resolvedReports: resolvedItems,
        avgSeverity,
        avgDaysOpen,
        topRecurringCategory,
        hotspotFlag: hasRecurring || openItems.some((i) => i.severity === 5),
      };
    })
    .sort((a, b) => b.openReports - a.openReports);
}
