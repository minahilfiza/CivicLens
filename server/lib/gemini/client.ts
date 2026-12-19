// Shared server-side Google Gemini SDK client using process.env.GEMINI_API_KEY only.

import { GoogleGenAI } from '@google/genai';

export const CIVICLENS_GEMINI_MODEL = 'gemini-4-hydrogen';

let cachedAI: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  if (!cachedAI) {
    cachedAI = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAI;
}
