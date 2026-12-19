// Reset password page reached from Supabase Auth recovery email link.

import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CivicLensLogo } from '../../components/brand/CivicLensLogo';
import { Button, ErrorBanner, Field, Input } from '../../components/ui/Primitives';
import { getBrowserSupabase } from '../../lib/supabase/client';
import { resetPasswordSchema } from '../../lib/validation/auth';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = resetPasswordSchema.safeParse({ password, confirm_password: confirmPassword });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Invalid password.');

    const supabase = await getBrowserSupabase();
    if (!supabase) return setError('Supabase is not configured yet.');

    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password: parsed.data.password });
    setBusy(false);

    if (err) return setError(err.message);
    setDone(true);
    setTimeout(() => navigate('/login'), 1500);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center"><Link to="/"><CivicLensLogo /></Link></div>
        <form onSubmit={handleSubmit} className="bg-white border border-[#E2E7EE] rounded-xl p-6 sm:p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#14243B]">Set New Password</h1>
          {error && <ErrorBanner message={error} />}
          {done && (
            <div className="rounded-lg border border-[#BFE3CE] bg-[#F1F9F4] px-4 py-3 text-sm text-[#1E6A43]">
              Password updated. Redirecting to sign in...
            </div>
          )}
          <Field label="New password" hint="Min 8 chars with letter & number.">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <Field label="Confirm new password">
            <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          </Field>
          <Button type="submit" loading={busy} className="w-full">Update Password</Button>
        </form>
      </div>
    </div>
  );
}
