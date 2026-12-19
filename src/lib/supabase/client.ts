// Browser-safe Supabase client loaded from Vite env or /api/config/public (anon/publishable key only).

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface PublicRuntimeConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseConfigured: boolean;
  supabaseAdminConfigured: boolean;
  geminiConfigured: boolean;
  geminiModel: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfig: PublicRuntimeConfig | null = null;

export async function loadPublicConfig(): Promise<PublicRuntimeConfig> {
  if (cachedConfig?.supabaseConfigured) return cachedConfig;

  const envUrl = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const envKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

  try {
    const res = await fetch('/api/config/public', { cache: 'no-store' });
    if (res.ok) {
      const serverCfg = (await res.json()) as PublicRuntimeConfig;
      const merged: PublicRuntimeConfig = {
        ...serverCfg,
        supabaseUrl: serverCfg.supabaseUrl || envUrl,
        supabaseAnonKey: serverCfg.supabaseAnonKey || envKey,
        supabaseConfigured: Boolean((serverCfg.supabaseUrl || envUrl) && (serverCfg.supabaseAnonKey || envKey)),
      };
      if (merged.supabaseConfigured) {
        cachedConfig = merged;
      }
      return merged;
    }
  } catch {
    // Fall back to Vite env vars if config route is temporarily unreachable.
  }

  return {
    supabaseUrl: envUrl,
    supabaseAnonKey: envKey,
    supabaseConfigured: Boolean(envUrl && envKey),
    supabaseAdminConfigured: false,
    geminiConfigured: false,
    geminiModel: 'gemini-4-hydrogen',
  };
}

export async function getBrowserSupabase(): Promise<SupabaseClient | null> {
  if (cachedClient) return cachedClient;
  const cfg = await loadPublicConfig();
  if (!cfg.supabaseConfigured) return null;

  cachedClient = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}
