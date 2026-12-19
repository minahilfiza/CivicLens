// Duplicate report detection using category, open status, Haversine radius, and 30-day window.

import { OPEN_CASE_STATUSES, type CaseStatus } from '../../types/database';
import { DUPLICATE_WINDOW_DAYS } from '../constants/civic';
import { haversineDistanceMeters } from './haversine';

export interface DuplicateCandidate {
  id: string;
  tracking_code: string;
  category_id: string;
  status: CaseStatus;
  title: string;
  area_name?: string;
  severity: number;
  support_count: number;
  exact_lat: number;
  exact_lng: number;
  public_lat: number;
  public_lng: number;
  primary_photo_path: string | null;
  created_at: string;
}

export interface DuplicateMatch {
  candidate: DuplicateCandidate;
  distanceMeters: number;
}

export function findDuplicateMatches(
  input: {
    categoryId: string;
    lat: number;
    lng: number;
    radiusMeters: number;
    windowDays?: number;
    now?: Date;
  },
  candidates: DuplicateCandidate[]
): DuplicateMatch[] {
  const now = input.now ?? new Date();
  const windowDays = input.windowDays ?? DUPLICATE_WINDOW_DAYS;
  const cutoffMs = now.getTime() - windowDays * 24 * 60 * 60 * 1000;

  return candidates
    .filter((c) => {
      if (c.category_id !== input.categoryId) return false;
      if (!OPEN_CASE_STATUSES.has(c.status)) return false;
      const createdMs = new Date(c.created_at).getTime();
      if (!Number.isFinite(createdMs) || createdMs < cutoffMs) return false;
      return true;
    })
    .map((candidate) => ({
      candidate,
      distanceMeters: haversineDistanceMeters(input.lat, input.lng, candidate.exact_lat, candidate.exact_lng),
    }))
    .filter((m) => m.distanceMeters <= input.radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}
