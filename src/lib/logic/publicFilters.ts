// Public coordinate rounding, report filtering, map marker formatting, and neighbourhood alert matching.

import type { Area, CaseStatus, CategoryCode, PublicCase } from '../../types/database';
import { SEVERITY_LEVELS } from '../constants/civic';
import { haversineDistanceMeters } from './haversine';

// Rounds coordinates to ~110 m precision for public map privacy.
export function roundPublicCoordinate(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function getMarkerColor(severity: number, status: CaseStatus): string {
  if (status === 'closed' || status === 'closed_without_citizen_confirmation') return '#218653';
  if (status === 'citizen_verification' || status === 'repair_completed') return '#218653';
  if (severity >= 5) return '#D94841';
  if (severity === 4) return '#F47721';
  if (severity === 3) return '#E9A23B';
  return '#14243B';
}

export function formatMarkerPopupData(item: PublicCase) {
  return {
    id: item.id,
    trackingCode: item.tracking_code,
    title: item.title,
    categoryName: item.category_name,
    severityLabel: `Level ${item.severity} · ${SEVERITY_LEVELS[item.severity]?.name ?? 'Unknown'}`,
    status: item.status,
    location: `${item.area_name}, ${item.city_name}`,
    supportCount: item.support_count,
    photoUrl: item.primary_photo_path,
    createdAt: item.created_at,
  };
}

export interface AlertPreferenceInput {
  city_id: string | null;
  area_id: string | null;
  radius_meters: number;
  category_codes: string[];
  min_severity: number;
}

export function matchesAlertPreferences(
  item: {
    city_id: string;
    area_id: string;
    category_code: CategoryCode | string;
    severity: number;
    public_lat: number;
    public_lng: number;
  },
  prefs: AlertPreferenceInput,
  preferredArea?: Pick<Area, 'center_lat' | 'center_lng'> | null
): boolean {
  if (item.severity < prefs.min_severity) return false;
  if (prefs.category_codes.length > 0 && !prefs.category_codes.includes(item.category_code)) {
    return false;
  }
  if (prefs.area_id && item.area_id === prefs.area_id) return true;
  if (
    preferredArea?.center_lat != null &&
    preferredArea?.center_lng != null &&
    haversineDistanceMeters(
      preferredArea.center_lat,
      preferredArea.center_lng,
      item.public_lat,
      item.public_lng
    ) <= prefs.radius_meters
  ) {
    return true;
  }
  return Boolean(prefs.city_id && !prefs.area_id && item.city_id === prefs.city_id);
}

export function clampPagination(pageRaw: unknown, pageSizeRaw: unknown): { page: number; pageSize: number; from: number; to: number } {
  const page = Math.max(1, Number.parseInt(String(pageRaw ?? '1'), 10) || 1);
  const pageSize = Math.min(50, Math.max(1, Number.parseInt(String(pageSizeRaw ?? '12'), 10) || 12));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  return { page, pageSize, from, to };
}
