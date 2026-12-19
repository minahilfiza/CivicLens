// Department routing rule matcher (area-specific rules override city-wide; unmatched -> Needs Routing).

import type { RoutingRule } from '../../types/database';

export interface RoutingDecision {
  departmentId: string | null;
  status: 'assigned' | 'needs_routing';
  matchedRuleId: string | null;
  reason: string;
}

export function resolveRoutingDepartment(
  input: { cityId: string; areaId: string; categoryId: string },
  rules: RoutingRule[]
): RoutingDecision {
  const active = rules.filter(
    (r) =>
      r.is_active &&
      r.city_id === input.cityId &&
      r.category_id === input.categoryId &&
      (r.area_id === null || r.area_id === input.areaId)
  );

  if (active.length === 0) {
    return {
      departmentId: null,
      status: 'needs_routing',
      matchedRuleId: null,
      reason: 'No active routing rule matches this city, area, and category.',
    };
  }

  // Exact area match ranks ahead of city-wide fallback; then lower numeric priority wins.
  active.sort((a, b) => {
    const aArea = a.area_id === input.areaId ? 0 : 1;
    const bArea = b.area_id === input.areaId ? 0 : 1;
    if (aArea !== bArea) return aArea - bArea;
    return a.priority - b.priority;
  });

  const best = active[0];
  return {
    departmentId: best.department_id,
    status: 'assigned',
    matchedRuleId: best.id,
    reason: best.area_id
      ? 'Matched area-specific department routing rule.'
      : 'Matched city-wide department routing rule.',
  };
}

export function findRoutingRuleConflicts(rules: RoutingRule[]): Array<[RoutingRule, RoutingRule]> {
  const conflicts: Array<[RoutingRule, RoutingRule]> = [];
  const active = rules.filter((r) => r.is_active);
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      if (
        a.city_id === b.city_id &&
        a.area_id === b.area_id &&
        a.category_id === b.category_id &&
        a.priority === b.priority &&
        a.department_id !== b.department_id
      ) {
        conflicts.push([a, b]);
      }
    }
  }
  return conflicts;
}
