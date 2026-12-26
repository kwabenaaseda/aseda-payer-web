import type { ReactNode } from 'react';

export function PageShell({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <main className={`min-h-screen bg-[var(--surface)] text-[var(--on-surface)] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10 max-w-[1200px] mx-auto ${className}`}>
      {children}
    </main>
  );
}

export function Section({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`space-y-4 ${className}`}>
      {title && <h2 className="text-lg font-semibold text-[var(--on-surface)]">{title}</h2>}
      {children}
    </section>
  );
}
