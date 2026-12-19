// Password reset request page using Supabase Auth resetPasswordForEmail.

import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CivicLensLogo } from '../../components/brand/CivicLensLogo';
import { Button, ErrorBanner, Field, Input } from '../../components/ui/Primitives';
import { getBrowserSupabase } from '../../lib/supabase/client';
import { forgotPasswordSchema } from '../../lib/validation/auth';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Invalid email.');

    const supabase = await getBrowserSupabase();
    if (!supabase) return setError('Supabase is not configured yet.');

    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);

    if (err) return setError(err.message);
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center"><Link to="/"><CivicLensLogo /></Link></div>
        <form onSubmit={handleSubmit} className="bg-white border border-[#E2E7EE] rounded-xl p-6 sm:p-8 space-y-4">
          <h1 className="text-xl font-bold text-[#14243B]">Forgot Password</h1>
          <p className="text-sm text-[#657184]">Enter your email address and we will send a password reset link if your account exists.</p>
          {error && <ErrorBanner message={error} />}
          {sent && (
            <div className="rounded-lg border border-[#BFE3CE] bg-[#F1F9F4] px-4 py-3 text-sm text-[#1E6A43]">
              Reset instructions sent. Check your inbox (requires email/SMTP configured in Supabase).
            </div>
          )}
          <Field label="Email address">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Button type="submit" loading={busy} className="w-full">Send Reset Link</Button>
          <p className="text-center text-sm text-[#657184]">
            <Link to="/login" className="font-semibold text-[#14243B] hover:underline">Back to Sign In</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
