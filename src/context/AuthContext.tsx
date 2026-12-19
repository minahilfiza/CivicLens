// Authentication context managing Supabase session, server-verified profile, and runtime config state.

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getBrowserSupabase, loadPublicConfig, type PublicRuntimeConfig } from '../lib/supabase/client';
import { apiRequest } from '../lib/api';
import type { Profile } from '../types/database';

interface AuthContextValue {
  loading: boolean;
  config: PublicRuntimeConfig | null;
  profile: Profile | null;
  userEmail: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<PublicRuntimeConfig | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const refreshProfile = useCallback(async () => {
    const supabase = await getBrowserSupabase();
    if (!supabase) {
      setProfile(null);
      setUserEmail(null);
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setProfile(null);
      setUserEmail(null);
      return;
    }
    setUserEmail(sessionData.session.user.email ?? null);
    const res = await apiRequest<{ profile: Profile }>('/api/profile');
    if (res.ok) {
      setProfile(res.data.profile);
    } else {
      // Fallback read through RLS-protected browser client when service-role key isn't set yet.
      const { data: ownProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', sessionData.session.user.id)
        .maybeSingle();
      setProfile((ownProfile as Profile) ?? null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      const cfg = await loadPublicConfig();
      if (!active) return;
      setConfig(cfg);

      const supabase = await getBrowserSupabase();
      if (supabase) {
        await refreshProfile();
        const { data } = supabase.auth.onAuthStateChange(() => {
          void refreshProfile();
        });
        unsubscribe = () => data.subscription.unsubscribe();
      }
      if (active) setLoading(false);
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    const supabase = await getBrowserSupabase();
    if (supabase) await supabase.auth.signOut();
    setProfile(null);
    setUserEmail(null);
  }, []);

  return (
    <AuthContext.Provider value={{ loading, config, profile, userEmail, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
