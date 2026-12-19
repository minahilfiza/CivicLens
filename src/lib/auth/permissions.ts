// Reusable authorization checks for role, department, and jurisdiction access control.

import type { Profile, UserRole } from '../../types/database';

export function hasRole(profile: Pick<Profile, 'role' | 'account_status'> | null, allowed: UserRole[]): boolean {
  if (!profile || profile.account_status !== 'active') return false;
  return allowed.includes(profile.role);
}

export function canAccessPortal(profile: Profile | null, portal: UserRole): boolean {
  if (!profile || profile.account_status !== 'active') return false;
  if (portal === 'officer') {
    return profile.role === 'officer' && profile.officer_verified && Boolean(profile.department_id);
  }
  return profile.role === portal;
}

export function canOfficerManageCase(
  officer: Pick<Profile, 'role' | 'officer_verified' | 'account_status' | 'department_id' | 'assigned_city_id' | 'assigned_area_ids'>,
  targetCase: { department_id: string | null; city_id: string; area_id: string }
): boolean {
  if (officer.account_status !== 'active' || officer.role !== 'officer' || !officer.officer_verified) {
    return false;
  }
  if (!officer.department_id || officer.department_id !== targetCase.department_id) {
    return false;
  }
  if (officer.assigned_city_id && officer.assigned_city_id !== targetCase.city_id) {
    return false;
  }
  if (officer.assigned_area_ids.length > 0 && !officer.assigned_area_ids.includes(targetCase.area_id)) {
    return false;
  }
  return true;
}

export function canReadPrivateCase(
  viewer: Pick<Profile, 'id' | 'role' | 'officer_verified' | 'account_status' | 'department_id' | 'assigned_city_id' | 'assigned_area_ids'> | null,
  targetCase: { reporter_id: string | null; department_id: string | null; city_id: string; area_id: string }
): boolean {
  if (!viewer || viewer.account_status !== 'active') return false;
  if (viewer.role === 'admin') return true;
  if (targetCase.reporter_id && viewer.id === targetCase.reporter_id) return true;
  if (viewer.role === 'officer') return canOfficerManageCase(viewer, targetCase);
  return false;
}
