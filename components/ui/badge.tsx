import type { ReactNode } from 'react';

type Tone = 'settled' | 'partial' | 'pending' | 'error' | 'neutral';

export function Badge({ tone = 'neutral', className = '', children }: { tone?: Tone; className?: string; children: ReactNode }) {
  const tones: Record<Tone, string> = {
    settled: 'border-ok-line bg-ok-soft text-ok',
    partial: 'border-brand-line bg-brand-soft text-brand-strong',
    pending: 'border-line bg-surface-2 text-ink-2',
    error: 'border-danger-line bg-danger-soft text-danger',
    neutral: 'border-line bg-surface-2 text-ink-2',
  };
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-pill border px-2.5 py-1 text-xs font-semibold leading-none ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}
