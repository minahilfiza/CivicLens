// Login page with CivicLens branding, show/hide password, session persistence, and honest setup state.

import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { CivicLensLogo } from '../../components/brand/CivicLensLogo';
import { Button, ConfigNotice, ErrorBanner, Field, Input } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { getPortalHome } from '../../lib/auth/roles';
import { getBrowserSupabase } from '../../lib/supabase/client';
import { loginSchema } from '../../lib/validation/auth';
import type { Profile } from '../../types/database';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { config, refreshProfile } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your credentials.');
      return;
    }

    const supabase = await getBrowserSupabase();
    if (!supabase) {
      setError('Supabase is not configured yet. Add your Supabase URL and keys in environment secrets to sign in.');
      return;
    }

    setBusy(true);
    const { data, error: authErr } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setBusy(false);

    if (authErr || !data.user) {
      setError(authErr?.message || 'Invalid email or password.');
      return;
    }

    await refreshProfile();
    const { data: prof } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    const role = (prof as Pick<Profile, 'role'> | null)?.role ?? 'citizen';
    const intended = (location.state as { from?: string } | null)?.from;
    navigate(intended && intended.startsWith(`/${role}`) ? intended : getPortalHome(role), { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <Link to="/">
            <CivicLensLogo />
          </Link>
          <p className="text-sm text-[#657184]">Sign in to access your CivicLens portal.</p>
        </div>

        {config && !config.supabaseConfigured && (
          <ConfigNotice
            title="Supabase connection required"
            message="Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in Secrets, then run supabase/migrations and supabase/seed.sql to enable live sign-in."
          />
        )}

        <form onSubmit={handleSubmit} className="bg-white border border-[#E2E7EE] rounded-xl p-6 sm:p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#14243B]">Sign In</h1>
          {error && <ErrorBanner message={error} />}

          <Field label="Email address">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              autoComplete="email"
              required
            />
          </Field>

          <Field label="Password">
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#657184] hover:text-[#14243B] cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <div className="flex items-center justify-end">
            <Link to="/forgot-password" className="text-xs font-medium text-[#F47721] hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" loading={busy} className="w-full">Sign In</Button>

          <p className="text-center text-sm text-[#657184] pt-2">
            New to CivicLens?{' '}
            <Link to="/signup" className="font-semibold text-[#14243B] hover:underline">
              Create a citizen account
            </Link>
          </p>

          <div className="border-t border-[#E2E7EE] pt-3 text-center">
            <Link to="/citizen" className="text-xs font-semibold text-[#F47721] hover:underline">
              Preview Citizen Portal without an account →
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
