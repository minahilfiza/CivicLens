// Static civic metadata matching docs/CIVICLENS_SPEC.md (severity levels, categories, status labels).

import type { CaseStatus, CategoryCode } from '../../types/database';

export const SEVERITY_LEVELS: Record<number, { name: string; meaning: string; color: string; bg: string }> = {
  1: { name: 'Cosmetic', meaning: 'Minor visible issue', color: '#657184', bg: '#F4F6F8' },
  2: { name: 'Minor', meaning: 'Small problem', color: '#1E5FA6', bg: '#EFF5FC' },
  3: { name: 'Moderate', meaning: 'Needs attention', color: '#9C6A0B', bg: '#FDF6E7' },
  4: { name: 'Serious', meaning: 'Significant public concern', color: '#C05109', bg: '#FEF1E7' },
  5: { name: 'Critical', meaning: 'Urgent public safety concern', color: '#B42318', bg: '#FCECEB' },
};

export const CATEGORY_LABELS: Record<CategoryCode, string> = {
  OPEN_MANHOLE: 'Open Manhole',
  EXPOSED_ELECTRICAL_WIRES: 'Exposed Electrical Wires',
  FALLEN_TREE: 'Fallen Tree',
  UNSAFE_CONSTRUCTION_SITE: 'Unsafe Construction Site',
  WATER_PIPELINE_LEAKAGE: 'Water Pipeline Leakage',
  DAMAGED_ROAD_FOOTPATH: 'Damaged Road / Footpath',
  GARBAGE_OVERFLOW: 'Garbage Overflow',
  STREETLIGHT_FAILURE: 'Streetlight Failure',
  DAMAGED_TRAFFIC_SIGN: 'Damaged Traffic Sign',
  DAMAGED_BUS_STOP: 'Damaged Bus Stop',
  DAMAGED_PARK_PLAYGROUND: 'Damaged Park / Playground',
};

export const CATEGORY_DEFAULT_MIN_SEVERITY: Record<CategoryCode, number> = {
  OPEN_MANHOLE: 5,
  EXPOSED_ELECTRICAL_WIRES: 5,
  FALLEN_TREE: 4,
  UNSAFE_CONSTRUCTION_SITE: 4,
  WATER_PIPELINE_LEAKAGE: 3,
  DAMAGED_ROAD_FOOTPATH: 2,
  GARBAGE_OVERFLOW: 2,
  STREETLIGHT_FAILURE: 2,
  DAMAGED_TRAFFIC_SIGN: 2,
  DAMAGED_BUS_STOP: 2,
  DAMAGED_PARK_PLAYGROUND: 1,
};

export const STATUS_META: Record<CaseStatus, { label: string; color: string; stageIndex: number }> = {
  submitted: { label: 'Submitted', color: '#14243B', stageIndex: 0 },
  needs_routing: { label: 'Needs Routing', color: '#B42318', stageIndex: 1 },
  assigned: { label: 'Department Assigned', color: '#1E5FA6', stageIndex: 1 },
  accepted: { label: 'Accepted', color: '#1E5FA6', stageIndex: 2 },
  pending_inspection: { label: 'Pending Inspection', color: '#9C6A0B', stageIndex: 3 },
  inspection: { label: 'Inspection', color: '#9C6A0B', stageIndex: 3 },
  work_started: { label: 'Work Started', color: '#C05109', stageIndex: 4 },
  repair_completed: { label: 'Repair Completed', color: '#218653', stageIndex: 5 },
  citizen_verification: { label: 'Citizen Verification', color: '#F47721', stageIndex: 6 },
  reopened: { label: 'Reopened', color: '#D94841', stageIndex: 4 },
  closed: { label: 'Closed', color: '#218653', stageIndex: 7 },
  closed_without_citizen_confirmation: {
    label: 'Closed without citizen confirmation',
    color: '#657184',
    stageIndex: 7,
  },
};

export const EIGHT_STAGE_TIMELINE = [
  'Submitted',
  'Department assignment',
  'Accepted',
  'Inspection',
  'Work started',
  'Repair completed',
  'Citizen verification',
  'Closed',
] as const;

export const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const DEFAULT_DAILY_REPORT_LIMIT = 10;
export const DUPLICATE_WINDOW_DAYS = 30;
export const VERIFICATION_TIMEOUT_DAYS = 7;

// Default map center for Pakistan when no city/area is selected yet.
export const PAKISTAN_DEFAULT_CENTER: [number, number] = [33.6844, 73.0479];
