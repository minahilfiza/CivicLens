// Reusable CivicLens brand logo component wrapping the original generated SVG assets.

interface CivicLensLogoProps {
  variant?: 'horizontal' | 'icon' | 'compact' | 'white';
  className?: string;
}

export function CivicLensLogo({ variant = 'horizontal', className = '' }: CivicLensLogoProps) {
  if (variant === 'icon') {
    return (
      <img
        src="/images/civiclens-logo-icon.svg"
        alt="CivicLens"
        className={`h-9 w-9 shrink-0 ${className}`}
      />
    );
  }

  if (variant === 'white') {
    return (
      <img
        src="/images/civiclens-logo-white.svg"
        alt="CivicLens"
        className={`h-8 w-auto shrink-0 ${className}`}
      />
    );
  }

  return (
    <img
      src="/images/civiclens-logo.svg"
      alt="CivicLens"
      className={`${variant === 'compact' ? 'h-7' : 'h-9'} w-auto shrink-0 ${className}`}
    />
  );
}
