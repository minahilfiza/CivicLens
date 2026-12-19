// Role constants and post-login redirect helpers for Citizen, Officer, and Admin portals.

import type { UserRole } from '../../types/database';

export const USER_ROLES: readonly UserRole[] = ['citizen', 'officer', 'admin'] as const;

export function getPortalHome(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'officer':
      return '/officer';
    case 'citizen':
    default:
      return '/citizen';
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Administrator';
    case 'officer':
      return 'Government Officer';
    case 'citizen':
    default:
      return 'Citizen';
  }
}

export function isValidRole(value: unknown): value is UserRole {
  return value === 'citizen' || value === 'officer' || value === 'admin';
}
