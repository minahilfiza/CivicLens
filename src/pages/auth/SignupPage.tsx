// Public Citizen registration page (always creates Citizen accounts only; DB-loaded cities/areas).

import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CivicLensLogo } from '../../components/brand/CivicLensLogo';
import { Button, ConfigNotice, ErrorBanner, Field, Input, Select } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { getBrowserSupabase } from '../../lib/supabase/client';
import { signupSchema } from '../../lib/validation/auth';
import type { ReferenceData } from '../../types/database';

export function SignupPage() {
  const { config } = useAuth();
  const [refData, setRefData] = useState<ReferenceData | null>(null);
  const [refError, setRefError] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cityId, setCityId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    void apiRequest<ReferenceData>('/api/reference').then((res) => {
      if (res.ok) {
        setRefData(res.data);
        if ((res.data.cities ?? []).length === 0) {
          setRefError('No cities found yet. Run supabase/seed.sql in your Supabase SQL Editor to load cities and areas.');
        } else {
          setRefError(null);
        }
      } else {
        setRefError(res.error);
      }
    });
  }, []);

  const areasForCity = (refData?.areas ?? []).filter((a) => a.city_id === cityId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = signupSchema.safeParse({
      full_name: fullName,
      email,
      password,
      confirm_password: confirmPassword,
      city_id: cityId,
      area_id: areaId,
      accept_terms: acceptTerms,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please review the highlighted fields.');
      return;
    }

    const supabase = await getBrowserSupabase();
    if (!supabase) {
      setError('Supabase is not configured yet. Please add credentials before registering.');
      return;
    }

    setBusy(true);
    const { error: authErr } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          full_name: parsed.data.full_name,
          city_id: parsed.data.city_id,
          area_id: parsed.data.area_id,
          // Role is NEVER trusted from client metadata; DB trigger strictly enforces 'citizen'.
        },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    setBusy(false);

    if (authErr) {
      setError(authErr.message);
      return;
    }

    setSuccess('Citizen account created. Please check your email to confirm your account, then sign in.');
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <Link to="/">
            <CivicLensLogo />
          </Link>
          <p className="text-sm text-[#657184]">Public registration creates Citizen accounts only.</p>
        </div>

        {config && !config.supabaseConfigured && (
          <ConfigNotice
            title="Supabase connection required"
            message="Connect your Supabase project and run the SQL migrations/seed so cities, areas, and live registration are available."
          />
        )}

        {config?.supabaseConfigured && refError && (
          <ConfigNotice
            title="Database setup required"
            message={refError}
          />
        )}

        <form onSubmit={handleSubmit} className="bg-white border border-[#E2E7EE] rounded-xl p-6 sm:p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#14243B]">Create Citizen Account</h1>
          {error && <ErrorBanner message={error} />}
          {success && (
            <div className="rounded-lg border border-[#BFE3CE] bg-[#F1F9F4] px-4 py-3 text-sm text-[#1E6A43]">
              {success}
            </div>
          )}

          <Field label="Full name">
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" required />
          </Field>

          <Field label="Email address">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required />
          </Field>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Password" hint="Min 8 chars with letter & number.">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            <Field label="Confirm password">
              <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </Field>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="City">
              <Select
                value={cityId}
                onChange={(e) => {
                  setCityId(e.target.value);
                  setAreaId('');
                }}
                required
              >
                <option value="">Select city</option>
                {(refData?.cities ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>

            <Field label="Area / Neighbourhood">
              <Select value={areaId} onChange={(e) => setAreaId(e.target.value)} disabled={!cityId} required>
                <option value="">Select area</option>
                {areasForCity.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </Field>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#657184] pt-1">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 accent-[#F47721]"
            />
            <span>
              I acknowledge the{' '}
              <Link to="/privacy" className="font-semibold text-[#14243B] underline">
                Security & Privacy Policy
              </Link>
              . CivicLens never requests CNIC or unnecessary personal details.
            </span>
          </label>

          <Button type="submit" loading={busy} className="w-full">Create Account</Button>

          <p className="text-center text-sm text-[#657184] pt-1">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#14243B] hover:underline">Sign In</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
