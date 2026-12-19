// Community participation validation, PII masking, and duplicate-support protection helpers.

import { z } from 'zod';

export const feedbackSchema = z.object({
  comment: z
    .string()
    .trim()
    .min(5, 'Feedback must be at least 5 characters.')
    .max(1000, 'Feedback must be 1000 characters or fewer.'),
  is_anonymous: z.boolean().default(false),
});

export const abuseReportSchema = z.object({
  reason_type: z.enum(['misleading', 'inappropriate', 'duplicate', 'wrong_category', 'spam', 'other']),
  details: z.string().trim().max(600, 'Details must be 600 characters or fewer.').default(''),
});

// Masks common Pakistan mobile numbers and emails inside public community comments.
export function redactBasicPII(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email hidden]')
    .replace(/(?:\+92|0)3\d{2}[\s-]?\d{7}/g, '[phone hidden]')
    .replace(/\b\d{5}-\d{7}-\d\b/g, '[id hidden]');
}

export function canAddSupport(existingSupportUserIds: string[], userId: string): boolean {
  return !existingSupportUserIds.includes(userId);
}
