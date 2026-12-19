// Shared TypeScript interfaces for CivicLens database tables, roles, and API payloads.

export type UserRole = 'citizen' | 'officer' | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'deactivated';

export const CATEGORY_CODES = [
  'OPEN_MANHOLE',
  'EXPOSED_ELECTRICAL_WIRES',
  'FALLEN_TREE',
  'UNSAFE_CONSTRUCTION_SITE',
  'WATER_PIPELINE_LEAKAGE',
  'DAMAGED_ROAD_FOOTPATH',
  'GARBAGE_OVERFLOW',
  'STREETLIGHT_FAILURE',
  'DAMAGED_TRAFFIC_SIGN',
  'DAMAGED_BUS_STOP',
  'DAMAGED_PARK_PLAYGROUND',
] as const;

export type CategoryCode = (typeof CATEGORY_CODES)[number];

export const CASE_STATUSES = [
  'submitted',
  'needs_routing',
  'assigned',
  'accepted',
  'pending_inspection',
  'inspection',
  'work_started',
  'repair_completed',
  'citizen_verification',
  'reopened',
  'closed',
  'closed_without_citizen_confirmation',
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

export const OPEN_CASE_STATUSES: ReadonlySet<CaseStatus> = new Set([
  'submitted',
  'needs_routing',
  'assigned',
  'accepted',
  'pending_inspection',
  'inspection',
  'work_started',
  'reopened',
]);

export const SOURCE_BADGES = [
  'Verified Official Announcement',
  'CivicLens Community Update',
  'General Public Information',
] as const;

export type SourceBadge = (typeof SOURCE_BADGES)[number];

export interface City {
  id: string;
  code: string;
  name: string;
  center_lat: number;
  center_lng: number;
  is_active: boolean;
}

export interface Area {
  id: string;
  city_id: string;
  name: string;
  center_lat: number | null;
  center_lng: number | null;
  is_active: boolean;
}

export interface Category {
  id: string;
  code: CategoryCode;
  name: string;
  description: string;
  min_severity: number;
  duplicate_radius_m: number;
  is_active: boolean;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string;
  city_id: string | null;
  responsible_categories: string[];
  covered_area_ids: string[];
  contact_email: string | null;
  contact_phone: string | null;
  is_officially_connected: boolean;
  is_active: boolean;
}

export interface RoutingRule {
  id: string;
  city_id: string;
  area_id: string | null;
  category_id: string;
  department_id: string;
  priority: number;
  notes: string | null;
  is_active: boolean;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  city_id: string | null;
  area_id: string | null;
  department_id: string | null;
  assigned_city_id: string | null;
  assigned_area_ids: string[];
  officer_verified: boolean;
  account_status: AccountStatus;
  suspension_reason: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface AIHazard {
  category: CategoryCode;
  confidence: number;
  severity: number;
  box_2d: [number, number, number, number];
  reason: string;
}

export interface AIDetectionResult {
  is_civic_issue: boolean;
  hazards: AIHazard[];
  summary: string;
  model: string;
  analyzed_at: string;
}

export interface PublicCase {
  id: string;
  tracking_code: string;
  category_id: string;
  category_code: CategoryCode;
  category_name: string;
  city_id: string;
  city_name: string;
  city_code: string;
  area_id: string;
  area_name: string;
  department_id: string | null;
  department_name: string | null;
  title: string;
  description: string;
  severity: number;
  status: CaseStatus;
  public_lat: number;
  public_lng: number;
  location_label: string;
  primary_photo_path: string | null;
  repair_photo_path: string | null;
  support_count: number;
  confirmation_count: number;
  is_anonymous: boolean;
  closure_reason: string | null;
  repair_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CaseEvent {
  id: string;
  case_id: string;
  actor_id: string | null;
  actor_role: 'citizen' | 'officer' | 'admin' | 'system';
  previous_status: string | null;
  new_status: string;
  remarks: string;
  is_internal: boolean;
  created_at: string;
}

export interface ReferenceData {
  cities: City[];
  areas: Area[];
  categories: Category[];
  departments: Department[];
}
