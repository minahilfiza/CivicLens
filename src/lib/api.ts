// Typed fetch helper attaching Supabase Bearer access tokens to CivicLens Express API calls.

import { getBrowserSupabase } from './supabase/client';

export async function apiRequest<T = Record<string, unknown>>(
  path: string,
  options: RequestInit = {}
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const supabase = await getBrowserSupabase();
  let token: string | undefined;
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    token = data.session?.access_token;
  }

  const headers = new Headers(options.headers ?? {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  try {
    const res = await fetch(path, { ...options, headers });
    const text = await res.text();
    let json: unknown = {};
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = { error: text };
      }
    }
    if (!res.ok) {
      const errMsg = (json as { error?: string })?.error || `Request failed (${res.status}).`;
      return { ok: false, status: res.status, error: errMsg };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, status: 0, error: 'Network error. Please check your connection and try again.' };
  }
}
