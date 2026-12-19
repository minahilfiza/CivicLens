// Vitest suite testing AI validation, categories, severity, tracking codes, Haversine, duplicates, routing, status transitions, permissions, support, and verification.

import { describe, expect, it } from 'vitest';
import { canAccessPortal, canOfficerManageCase, canReadPrivateCase } from '../src/lib/auth/permissions';
import { getPortalHome } from '../src/lib/auth/roles';
import { validateAIDetectionResponse } from '../src/lib/logic/aiValidation';
import { computeAverageResolutionHours, computeGroupCounts, computeMonthlyVolume } from '../src/lib/logic/analytics';
import { findDuplicateMatches } from '../src/lib/logic/duplicates';
import { haversineDistanceMeters } from '../src/lib/logic/haversine';
import { computeAreaFactualMetrics } from '../src/lib/logic/infrastructureHealth';
import { matchesAlertPreferences, roundPublicCoordinate } from '../src/lib/logic/publicFilters';
import { findRoutingRuleConflicts, resolveRoutingDepartment } from '../src/lib/logic/routing';
import { calculateCasePriority, enforceMinimumSeverity } from '../src/lib/logic/severity';
import { isValidStatusTransition, requiresRepairEvidence } from '../src/lib/logic/status';
import { abuseReportSchema, canAddSupport, feedbackSchema, redactBasicPII } from '../src/lib/logic/support';
import { generateCryptoTrackingCode, isValidTrackingCode } from '../src/lib/logic/trackingCode';
import { getClosureLabel, getVerificationDeadline, isVerificationExpired } from '../src/lib/logic/verification';
import { CATEGORY_CODES, type Profile, type PublicCase, type RoutingRule } from '../src/types/database';

describe('AI Detection & Exact 11 Categories', () => {
  it('defines all 11 required category codes', () => {
    expect(CATEGORY_CODES).toEqual([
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
    ]);
  });

  it('validates multi-hazard output and applies category minimum severity', () => {
    const res = validateAIDetectionResponse({
      is_civic_issue: true,
      summary: 'Two hazards visible on the street.',
      hazards: [
        { category: 'OPEN_MANHOLE', confidence: 0.91, severity: 2, box_2d: [200, 100, 500, 450], reason: 'Uncovered manhole.' },
        { category: 'GARBAGE_OVERFLOW', confidence: 0.78, severity: 3, box_2d: [500, 500, 800, 900], reason: 'Overflowing bin.' },
      ],
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.hazards).toHaveLength(2);
      expect(res.data.hazards[0].severity).toBe(5); // Open manhole minimum floor = 5
      expect(res.data.hazards[1].severity).toBe(3);
    }
  });

  it('rejects invalid category codes and malformed bounding boxes', () => {
    const badCat = validateAIDetectionResponse({
      is_civic_issue: true,
      summary: 'bad',
      hazards: [{ category: 'ALIEN_SHIP', confidence: 0.5, severity: 3, box_2d: [0, 0, 100, 100], reason: 'nope' }],
    });
    expect(badCat.ok).toBe(false);

    const badBox = validateAIDetectionResponse({
      is_civic_issue: true,
      summary: 'bad',
      hazards: [{ category: 'GARBAGE_OVERFLOW', confidence: 0.5, severity: 2, box_2d: [500, 100, 200, 300], reason: 'inverted box' }],
    });
    expect(badBox.ok).toBe(false);
  });
});

describe('Severity, Priority & Tracking Codes', () => {
  it('enforces minimum severity and calculates documented queue priority', () => {
    expect(enforceMinimumSeverity('OPEN_MANHOLE', 1)).toBe(5);
    expect(enforceMinimumSeverity('DAMAGED_PARK_PLAYGROUND', 2)).toBe(2);
    const score = calculateCasePriority({
      severity: 5,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      supportCount: 10,
      now: new Date('2026-01-11T00:00:00Z'),
    });
    expect(score).toBe(150); // 100 + 20 + 30
  });

  it('generates valid CL-{CITY}-{YEAR}-{6 DIGITS} tracking codes', () => {
    const code = generateCryptoTrackingCode('isb', 2026);
    expect(code).toMatch(/^CL-ISB-2026-\d{6}$/);
    expect(isValidTrackingCode(code)).toBe(true);
    expect(isValidTrackingCode('BAD-123')).toBe(false);
  });
});

describe('Haversine, Duplicates & Neighbourhood Alerts', () => {
  it('calculates near-zero distance for identical points and realistic Islamabad distances', () => {
    expect(haversineDistanceMeters(33.6913, 73.0125, 33.6913, 73.0125)).toBeCloseTo(0, 3);
    const d = haversineDistanceMeters(33.6913, 73.0125, 33.6922, 73.0125);
    expect(d).toBeGreaterThan(95);
    expect(d).toBeLessThan(105);
  });

  it('matches only open same-category reports inside radius and 30-day window', () => {
    const now = new Date('2026-06-15T00:00:00Z');
    const matches = findDuplicateMatches(
      { categoryId: 'cat-1', lat: 33.6913, lng: 73.0125, radiusMeters: 150, now },
      [
        { id: '1', tracking_code: 'CL-ISB-2026-000001', category_id: 'cat-1', status: 'assigned', title: 'Nearby', severity: 3, support_count: 2, exact_lat: 33.6918, exact_lng: 73.0125, public_lat: 33.692, public_lng: 73.013, primary_photo_path: null, created_at: '2026-06-10T00:00:00Z' },
        { id: '2', tracking_code: 'CL-ISB-2026-000002', category_id: 'cat-1', status: 'closed', title: 'Closed', severity: 3, support_count: 0, exact_lat: 33.6914, exact_lng: 73.0125, public_lat: 33.691, public_lng: 73.013, primary_photo_path: null, created_at: '2026-06-10T00:00:00Z' },
        { id: '3', tracking_code: 'CL-ISB-2026-000003', category_id: 'cat-1', status: 'submitted', title: 'Old', severity: 3, support_count: 0, exact_lat: 33.6914, exact_lng: 73.0125, public_lat: 33.691, public_lng: 73.013, primary_photo_path: null, created_at: '2026-04-01T00:00:00Z' },
        { id: '4', tracking_code: 'CL-ISB-2026-000004', category_id: 'cat-2', status: 'submitted', title: 'Diff Cat', severity: 3, support_count: 0, exact_lat: 33.6914, exact_lng: 73.0125, public_lat: 33.691, public_lng: 73.013, primary_photo_path: null, created_at: '2026-06-12T00:00:00Z' },
      ]
    );
    expect(matches.map((m) => m.candidate.id)).toEqual(['1']);
  });

  it('rounds public coordinates and matches F-10 neighbourhood alert preferences', () => {
    expect(roundPublicCoordinate(33.691345)).toBe(33.691);
    const matched = matchesAlertPreferences(
      { city_id: 'isb', area_id: 'f10', category_code: 'OPEN_MANHOLE', severity: 5, public_lat: 33.691, public_lng: 73.013 },
      { city_id: 'isb', area_id: 'f10', radius_meters: 2000, category_codes: [], min_severity: 3 },
      { center_lat: 33.6913, center_lng: 73.0125 }
    );
    expect(matched).toBe(true);
  });
});

describe('Routing Rules, Status Transitions & 7-Day Verification', () => {
  it('prefers area-specific rules, detects conflicts, and falls back to needs_routing', () => {
    const rules: RoutingRule[] = [
      { id: 'r1', city_id: 'isb', area_id: null, category_id: 'water', department_id: 'wasa', priority: 100, notes: null, is_active: true },
      { id: 'r2', city_id: 'isb', area_id: 'f10', category_id: 'water', department_id: 'f10-unit', priority: 100, notes: null, is_active: true },
      { id: 'r3', city_id: 'isb', area_id: 'f10', category_id: 'water', department_id: 'other-unit', priority: 100, notes: null, is_active: true },
    ];
    expect(resolveRoutingDepartment({ cityId: 'isb', areaId: 'f10', categoryId: 'water' }, rules).departmentId).toBe('f10-unit');
    expect(resolveRoutingDepartment({ cityId: 'khi', areaId: 'dha', categoryId: 'water' }, rules).status).toBe('needs_routing');
    expect(findRoutingRuleConflicts(rules)).toHaveLength(1);
  });

  it('enforces valid status transitions and mandatory after-repair evidence', () => {
    expect(isValidStatusTransition('assigned', 'accepted')).toBe(true);
    expect(isValidStatusTransition('submitted', 'closed')).toBe(false);
    expect(requiresRepairEvidence('repair_completed')).toBe(true);
    expect(requiresRepairEvidence('work_started')).toBe(false);
  });

  it('computes 7-day verification expiry and honest closure labels', () => {
    const start = new Date('2026-06-01T00:00:00Z');
    const due = getVerificationDeadline(start);
    expect(isVerificationExpired(due, new Date('2026-06-07T00:00:00Z'))).toBe(false);
    expect(isVerificationExpired(due, new Date('2026-06-08T00:00:00Z'))).toBe(true);
    expect(getClosureLabel('closed_without_citizen_confirmation')).toBe('Closed without citizen confirmation');
    expect(getClosureLabel('citizen_verified')).toBe('Citizen Verified');
  });
});

describe('Role Permissions, Community Validation & Analytics', () => {
  const baseProfile = (overrides: Partial<Profile>): Profile => ({
    id: 'u1',
    full_name: 'Test User',
    email: 't@example.com',
    role: 'citizen',
    city_id: null,
    area_id: null,
    department_id: null,
    assigned_city_id: null,
    assigned_area_ids: [],
    officer_verified: false,
    account_status: 'active',
    suspension_reason: null,
    avatar_url: null,
    created_at: '2026-06-01T00:00:00Z',
    updated_at: '2026-06-01T00:00:00Z',
    ...overrides,
  });

  it('enforces portal redirects, department boundaries, and private case ownership', () => {
    expect(getPortalHome('citizen')).toBe('/citizen');
    expect(getPortalHome('officer')).toBe('/officer');
    expect(getPortalHome('admin')).toBe('/admin');

    const citizen = baseProfile({ role: 'citizen' });
    expect(canAccessPortal(citizen, 'admin')).toBe(false);
    expect(canAccessPortal(citizen, 'officer')).toBe(false);

    const officer = baseProfile({ id: 'o1', role: 'officer', officer_verified: true, department_id: 'dept-a', assigned_city_id: 'isb' });
    expect(canOfficerManageCase(officer, { department_id: 'dept-a', city_id: 'isb', area_id: 'f10' })).toBe(true);
    expect(canOfficerManageCase(officer, { department_id: 'dept-b', city_id: 'isb', area_id: 'f10' })).toBe(false);
    expect(canReadPrivateCase(citizen, { reporter_id: 'u2', department_id: 'dept-a', city_id: 'isb', area_id: 'f10' })).toBe(false);
  });

  it('validates support uniqueness, feedback PII masking, abuse reports, and analytics math', () => {
    expect(canAddSupport(['u1', 'u2'], 'u1')).toBe(false);
    expect(canAddSupport(['u1', 'u2'], 'u3')).toBe(true);
    expect(redactBasicPII('Call 0300-1234567 or email ali@example.com')).toBe('Call [phone hidden] or email [email hidden]');
    expect(feedbackSchema.safeParse({ comment: 'Issue is still open near the park gate.' }).success).toBe(true);
    expect(abuseReportSchema.safeParse({ reason_type: 'misleading', details: 'Wrong image' }).success).toBe(true);

    const sampleCases: PublicCase[] = [
      { id: 'c1', tracking_code: 'CL-ISB-2026-000001', category_id: 'cat1', category_code: 'OPEN_MANHOLE', category_name: 'Open Manhole', city_id: 'isb', city_name: 'Islamabad', city_code: 'ISB', area_id: 'f10', area_name: 'F-10', department_id: 'd1', department_name: 'Sewerage Services', title: 'Test', description: 'Desc', severity: 5, status: 'closed', public_lat: 33.69, public_lng: 73.01, location_label: 'F-10', primary_photo_path: null, repair_photo_path: null, support_count: 2, confirmation_count: 1, is_anonymous: true, closure_reason: 'citizen_verified', repair_completed_at: '2026-06-02T00:00:00Z', created_at: '2026-06-01T00:00:00Z', updated_at: '2026-06-02T00:00:00Z' },
    ];
    expect(computeMonthlyVolume(sampleCases)).toEqual([{ month: '2026-06', count: 1 }]);
    expect(computeGroupCounts(sampleCases as unknown as Record<string, unknown>[], (r) => String(r.city_name))).toEqual([{ name: 'Islamabad', count: 1 }]);
    expect(computeAverageResolutionHours(sampleCases)).toBe(24);
    expect(computeAreaFactualMetrics(sampleCases)[0].areaName).toBe('F-10');
  });
});
