import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

type NoticeTone = 'info' | 'neutral' | 'warning' | 'danger' | 'success';

const TONES: Record<NoticeTone, { box: string; icon: ReactNode }> = {
  info: { box: 'border-line bg-surface-2 text-ink', icon: <Info className="h-4 w-4 text-ink-3" aria-hidden="true" /> },
  neutral: { box: 'border-line bg-surface-2 text-ink', icon: <Info className="h-4 w-4 text-ink-3" aria-hidden="true" /> },
  warning: { box: 'border-brand-line bg-brand-soft text-ink', icon: <AlertTriangle className="h-4 w-4 text-brand-strong" aria-hidden="true" /> },
  danger: { box: 'border-danger-line bg-danger-soft text-danger', icon: <AlertCircle className="h-4 w-4" aria-hidden="true" /> },
  success: { box: 'border-ok-line bg-ok-soft text-ok', icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> },
};

export function Notice({
  tone = 'info',
  title,
  children,
  className = '',
  role,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  role?: 'status' | 'alert';
}) {
  const { box, icon } = TONES[tone];
  return (
    <div role={role} className={`flex items-start gap-2.5 rounded-control border px-4 py-3 text-sm leading-6 ${box} ${className}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}
