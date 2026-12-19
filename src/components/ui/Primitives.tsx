// Accessible, reusable CivicLens UI primitives adhering to the navy/orange/grey design system.

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { SEVERITY_LEVELS, STATUS_META } from '../../lib/constants/civic';
import type { CaseStatus } from '../../types/database';

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'navy' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-sm',
  }[size];
  const styles = {
    primary: 'bg-[#F47721] text-white hover:bg-[#D96314]',
    navy: 'bg-[#14243B] text-white hover:bg-[#1E3352]',
    secondary: 'bg-white text-[#14243B] border border-[#E2E7EE] hover:bg-[#F4F6F8]',
    danger: 'bg-[#D94841] text-white hover:bg-[#B93933]',
    ghost: 'text-[#657184] hover:text-[#14243B] hover:bg-[#F4F6F8]',
  }[variant];

  return (
    <button {...props} disabled={disabled || loading} className={`${base} ${sizes} ${styles} ${className}`}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`bg-white border border-[#E2E7EE] rounded-xl p-5 sm:p-6 ${className}`}>{children}</div>;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-[#D4DCE6] bg-white px-3.5 py-2.5 text-sm text-[#14243B] placeholder:text-[#8A96A8] focus:border-[#F47721] focus:outline-none ${props.className ?? ''}`}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full rounded-lg border border-[#D4DCE6] bg-white px-3.5 py-2.5 text-sm text-[#14243B] focus:border-[#F47721] focus:outline-none ${props.className ?? ''}`}
    />
  );
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-lg border border-[#D4DCE6] bg-white px-3.5 py-2.5 text-sm text-[#14243B] placeholder:text-[#8A96A8] focus:border-[#F47721] focus:outline-none ${props.className ?? ''}`}
    />
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-[#14243B]">{label}</span>
      {children}
      {hint && !error && <span className="block text-xs text-[#657184]">{hint}</span>}
      {error && <span className="block text-xs font-medium text-[#D94841]">{error}</span>}
    </label>
  );
}

export function StatusText({ status }: { status: CaseStatus | string }) {
  const meta = STATUS_META[status as CaseStatus] ?? { label: status.replace(/_/g, ' '), color: '#657184' };
  return (
    <span className="inline-flex items-center text-xs font-semibold" style={{ color: meta.color }}>
      {meta.label}
    </span>
  );
}

export function SeverityText({ level }: { level: number }) {
  const meta = SEVERITY_LEVELS[level] ?? { name: 'Unknown', color: '#657184' };
  return (
    <span className="inline-flex items-center text-xs font-semibold tabular-nums" style={{ color: meta.color }}>
      L{level} · {meta.name}
    </span>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-[#657184]">
      <Loader2 className="h-4 w-4 animate-spin text-[#F47721]" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="border border-dashed border-[#D4DCE6] rounded-xl bg-white px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-[#14243B]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#657184] max-w-md mx-auto">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-[#F1C4C1] bg-[#FDF3F2] px-4 py-3 text-sm text-[#9B2C26]">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="text-xs font-semibold underline shrink-0 cursor-pointer">
          Retry
        </button>
      )}
    </div>
  );
}

export function ConfigNotice({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-xl border border-[#F3D7B3] bg-[#FFF8EE] px-5 py-4 text-sm text-[#7A4A0B]">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-[#7A4A0B]/90">{message}</p>
    </div>
  );
}
