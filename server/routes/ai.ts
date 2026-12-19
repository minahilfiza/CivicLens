// Server-side AI civic issue detection route validating uploads and invoking Gemini securely.

import { Router } from 'express';
import { z } from 'zod';
import { ALLOWED_IMAGE_MIMES, MAX_IMAGE_BYTES } from '../../src/lib/constants/civic';
import type { CategoryCode } from '../../src/types/database';
import { detectCivicIssuesFromImage } from '../lib/gemini/detectIssue';
import { getSupabaseAdmin } from '../lib/supabase/server';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';

export const aiRouter = Router();

const detectBodySchema = z.object({
  imageBase64: z.string().min(20),
  mimeType: z.enum(ALLOWED_IMAGE_MIMES),
});

aiRouter.post('/ai/detect', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = detectBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please provide a valid JPEG, PNG, or WebP image.' });
  }

  const rawBase64 = parsed.data.imageBase64.includes(',')
    ? parsed.data.imageBase64.split(',')[1]
    : parsed.data.imageBase64;
  const approxBytes = Math.ceil((rawBase64.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    return res.status(400).json({ error: 'Image exceeds the 5 MB maximum upload size.' });
  }

  // Load DB-configured minimum severity overrides when Supabase is available.
  let categoryMinOverrides: Partial<Record<CategoryCode, number>> | undefined;
  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: cats } = await admin.from('categories').select('code,min_severity');
    if (cats) {
      categoryMinOverrides = {};
      for (const c of cats) {
        categoryMinOverrides[c.code as CategoryCode] = c.min_severity;
      }
    }
  }

  // Zero personal information is sent to Gemini — only image bytes & mimeType.
  const result = await detectCivicIssuesFromImage({
    base64Data: rawBase64,
    mimeType: parsed.data.mimeType,
    categoryMinOverrides,
  });

  if (!result.ok) {
    const status = result.code === 'not_configured' ? 503 : result.code === 'timeout' ? 504 : 502;
    return res.status(status).json({ error: result.error, code: result.code });
  }

  return res.json({
    detection: result.detection,
    raw: result.raw,
  });
});
