import type { ReactNode } from 'react';

export function PageShell({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <main className={`mx-auto min-h-screen w-full max-w-[1200px] bg-canvas px-4 py-6 text-ink sm:px-6 sm:py-8 lg:px-8 lg:py-10 ${className}`}>
      {children}
    </main>
  );
}

export function Section({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col gap-4 ${className}`}>
      {title && <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>}
      {children}
    </section>
  );
}
