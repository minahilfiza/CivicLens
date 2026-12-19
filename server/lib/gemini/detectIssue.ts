// Server-side civic issue vision detection using @google/genai Interactions API and Zod validation.

import { CATEGORY_CODES, type AIDetectionResult, type CategoryCode } from '../../../src/types/database';
import { validateAIDetectionResponse } from '../../../src/lib/logic/aiValidation';
import { CIVICLENS_GEMINI_MODEL, getGeminiClient } from './client';

const DETECTION_TIMEOUT_MS = 25_000;

const SYSTEM_INSTRUCTION = `You are a civic infrastructure hazard detector for Pakistan.
Analyze ONLY the visible physical public infrastructure in the image.
Rules:
1. Never identify people, faces, license plates, or personal attributes.
2. Never claim to know the exact GPS location or city from the image.
3. Never invent issues that are not clearly visible. If uncertain or if no civic issue is visible, set is_civic_issue=false and hazards=[].
4. Use ONLY these exact category codes: ${CATEGORY_CODES.join(', ')}.
5. Support multiple distinct hazards if present (up to 10).
6. For each hazard, provide box_2d as [ymin, xmin, ymax, xmax] scaled strictly 0 to 1000.
7. Severity scale: 1 Cosmetic, 2 Minor, 3 Moderate, 4 Serious, 5 Critical safety hazard.
8. Keep reason concise, objective, and transparent about uncertainty.`;

const DETECTION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    is_civic_issue: { type: 'boolean' },
    summary: { type: 'string' },
    hazards: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: [...CATEGORY_CODES] },
          confidence: { type: 'number' },
          severity: { type: 'integer' },
          box_2d: {
            type: 'array',
            items: { type: 'number' },
          },
          reason: { type: 'string' },
        },
        required: ['category', 'confidence', 'severity', 'box_2d', 'reason'],
      },
    },
  },
  required: ['is_civic_issue', 'hazards', 'summary'],
};

export async function detectCivicIssuesFromImage(input: {
  base64Data: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  categoryMinOverrides?: Partial<Record<CategoryCode, number>>;
}): Promise<
  | { ok: true; detection: AIDetectionResult; raw: unknown }
  | { ok: false; code: 'not_configured' | 'timeout' | 'invalid_response' | 'upstream_error'; error: string }
> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      code: 'not_configured',
      error: 'Gemini AI detection is not configured on the server. Please select the issue category manually.',
    };
  }

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), DETECTION_TIMEOUT_MS);
    });

    const interactionPromise = ai.interactions.create({
      model: CIVICLENS_GEMINI_MODEL,
      system_instruction: SYSTEM_INSTRUCTION,
      input: [
        {
          type: 'image',
          mime_type: input.mimeType,
          data: input.base64Data,
        },
        {
          type: 'text',
          text: 'Identify all visible civic infrastructure hazards in this image and return structured JSON.',
        },
      ],
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: DETECTION_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]);
    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return {
        ok: false,
        code: 'invalid_response',
        error: 'The AI service returned an empty response. You can continue by selecting the category manually.',
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return {
        ok: false,
        code: 'invalid_response',
        error: 'The AI service returned malformed JSON. Please continue manually.',
      };
    }

    const validated = validateAIDetectionResponse(parsedJson, input.categoryMinOverrides);
    if (!validated.ok) {
      return {
        ok: false,
        code: 'invalid_response',
        error: `AI detection output failed validation (${validated.error}). Please select the category manually.`,
      };
    }

    return {
      ok: true,
      raw: parsedJson,
      detection: {
        is_civic_issue: validated.data.is_civic_issue,
        hazards: validated.data.hazards,
        summary: validated.data.summary,
        model: CIVICLENS_GEMINI_MODEL,
        analyzed_at: new Date().toISOString(),
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'GEMINI_TIMEOUT') {
      return {
        ok: false,
        code: 'timeout',
        error: 'AI detection timed out. Please retry or select the issue category manually.',
      };
    }
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      ok: false,
      code: 'upstream_error',
      error: `AI detection is temporarily unavailable (${message}). You can proceed with manual selection.`,
    };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}
