import type { ReactNode } from 'react';

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-4 sm:p-6 ${className}`}>
      {children}
    </div>
  );
}
