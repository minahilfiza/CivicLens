// Zod schemas for validating Gemini AI civic issue detection responses and bounding boxes.

import { z } from 'zod';
import { CATEGORY_CODES, type CategoryCode } from '../../types/database';
import { CATEGORY_DEFAULT_MIN_SEVERITY } from '../constants/civic';

export const box2dSchema = z
  .tuple([z.number(), z.number(), z.number(), z.number()])
  .refine(
    ([ymin, xmin, ymax, xmax]) =>
      [ymin, xmin, ymax, xmax].every((n) => Number.isFinite(n) && n >= 0 && n <= 1000) &&
      ymax > ymin &&
      xmax > xmin,
    { message: 'Bounding box must be [ymin, xmin, ymax, xmax] on a 0–1000 scale with ymax > ymin and xmax > xmin.' }
  );

export const aiHazardSchema = z.object({
  category: z.enum(CATEGORY_CODES),
  confidence: z.number().min(0).max(1),
  severity: z.number().int().min(1).max(5),
  box_2d: box2dSchema,
  reason: z.string().min(3).max(400),
});

export const aiDetectionRawSchema = z.object({
  is_civic_issue: z.boolean(),
  hazards: z.array(aiHazardSchema).max(10),
  summary: z.string().min(1).max(600).default('Analysis completed.'),
});

export type ValidatedAIDetection = z.infer<typeof aiDetectionRawSchema>;

export function applyMinSeverityToHazards(
  detection: ValidatedAIDetection,
  categoryMinOverrides?: Partial<Record<CategoryCode, number>>
): ValidatedAIDetection {
  const adjustedHazards = detection.hazards.map((hazard) => {
    const minSev =
      categoryMinOverrides?.[hazard.category] ??
      CATEGORY_DEFAULT_MIN_SEVERITY[hazard.category] ??
      1;
    return {
      ...hazard,
      severity: Math.max(hazard.severity, minSev),
    };
  });
  return {
    ...detection,
    hazards: adjustedHazards,
  };
}

export function validateAIDetectionResponse(
  raw: unknown,
  categoryMinOverrides?: Partial<Record<CategoryCode, number>>
): { ok: true; data: ValidatedAIDetection } | { ok: false; error: string } {
  const parsed = aiDetectionRawSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`).join('; '),
    };
  }
  return {
    ok: true,
    data: applyMinSeverityToHazards(parsed.data, categoryMinOverrides),
  };
}
