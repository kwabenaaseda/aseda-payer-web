import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; children: ReactNode }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed min-h-[44px]';
  const variants: Record<Variant, string> = {
    primary: 'bg-[var(--primary-container)] text-[var(--on-primary)] hover:bg-[var(--primary)] focus:ring-[var(--primary)]',
    secondary: 'bg-[var(--surface-container-lowest)] text-[var(--on-surface)] border border-[var(--outline-variant)] hover:bg-[var(--surface-container-low)] focus:ring-[var(--primary)]',
    ghost: 'bg-transparent text-[var(--primary)] hover:bg-[var(--surface-container-low)] focus:ring-[var(--primary)]',
  };
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
