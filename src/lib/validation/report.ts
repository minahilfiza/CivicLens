// Zod validation schemas for civic issue submission, location preferences, and officer actions.

import { z } from 'zod';
import { CASE_STATUSES, CATEGORY_CODES } from '../../types/database';

export const createReportSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters.').max(120),
  description: z.string().trim().min(15, 'Description must be at least 15 characters.').max(2000),
  category_code: z.enum(CATEGORY_CODES),
  severity: z.number().int().min(1).max(5),
  city_id: z.string().uuid('Please select a valid city.'),
  area_id: z.string().uuid('Please select a valid area.'),
  lat: z.number().min(23).max(38, 'Please select a location inside Pakistan.'),
  lng: z.number().min(60).max(78, 'Please select a location inside Pakistan.'),
  location_label: z.string().trim().max(240).default(''),
  photo_path: z.string().trim().min(1, 'Please upload a photo of the issue.'),
  is_anonymous: z.boolean().default(false),
  ai_raw_response: z.unknown().nullable().optional(),
  ai_model: z.string().max(100).nullable().optional(),
  ai_analyzed_at: z.string().nullable().optional(),
  ai_overridden: z.boolean().default(false),
  idempotency_key: z.string().trim().min(8).max(120).optional(),
});

export const duplicateCheckSchema = z.object({
  category_code: z.enum(CATEGORY_CODES),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const alertPreferencesSchema = z.object({
  city_id: z.string().uuid().nullable(),
  area_id: z.string().uuid().nullable(),
  radius_meters: z.number().int().min(250).max(25000),
  category_codes: z.array(z.enum(CATEGORY_CODES)),
  min_severity: z.number().int().min(1).max(5),
  notify_nearby_issues: z.boolean(),
  notify_critical_hazards: z.boolean(),
  notify_status_changes: z.boolean(),
  notify_verified_repairs: z.boolean(),
});

export const officerStatusUpdateSchema = z.object({
  status: z.enum(CASE_STATUSES),
  remarks: z.string().trim().max(1000).default(''),
  is_internal: z.boolean().default(false),
});

export const officerInspectionSchema = z.object({
  inspection_scheduled_at: z.string().nullable().optional(),
  inspection_notes: z.string().trim().min(5, 'Add brief inspection notes.').max(1500),
  is_internal: z.boolean().default(false),
});

export const citizenVerificationSchema = z.object({
  decision: z.enum(['verified_fixed', 'reopened']),
  feedback: z.string().trim().max(1000).default(''),
});
