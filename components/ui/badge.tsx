import type { ReactNode } from 'react';

type Tone = 'settled' | 'partial' | 'pending' | 'error' | 'neutral';

export function Badge({ tone = 'neutral', className = '', children }: { tone?: Tone; className?: string; children: ReactNode }) {
  const tones: Record<Tone, string> = {
    settled: 'bg-emerald-50 text-emerald-700',
    partial: 'bg-amber-50 text-amber-800',
    pending: 'bg-amber-50 text-amber-800',
    error: 'bg-red-50 text-red-700',
    neutral: 'bg-[var(--surface-container-low)] text-[var(--on-surface-variant)]',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}
