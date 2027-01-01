import type { SelectHTMLAttributes } from 'react';

export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`h-12 w-full rounded-control border border-line-2 bg-surface px-3.5 text-base text-ink transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-55 ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
