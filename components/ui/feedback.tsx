import type { ReactNode } from 'react';
import { ArrowLeft, Inbox, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from './button';
import { Card } from './card';
import { Notice } from './notice';

export function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  back,
  actions,
}: {
  eyebrow?: ReactNode;
  title: string;
  description?: ReactNode;
  back?: { label: string; onClick: () => void };
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4">
      {back && <BackLink label={back.label} onClick={back.onClick} />}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <div className="text-sm text-ink-2">{eyebrow}</div>}
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">{title}</h1>
          {description && <p className="mt-1.5 text-sm leading-6 text-pretty text-ink-2 sm:text-base">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-col gap-2 sm:flex-row">{actions}</div>}
      </div>
    </header>
  );
}

export function LoadingCard({ label, rows = 1 }: { label: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-card border border-line bg-surface" aria-hidden="true" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  icon,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-2 p-8 text-center">
      <span className="grid h-10 w-10 place-items-center rounded-pill bg-surface-2 text-ink-3" aria-hidden="true">
        {icon ?? <Inbox className="h-5 w-5" />}
      </span>
      <p className="text-base font-semibold text-ink">{title}</p>
      {children && <p className="max-w-md text-sm leading-6 text-pretty text-ink-2">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

export function ErrorNotice({
  message,
  onRetry,
  retryLabel = 'Try again',
  title = 'We could not load this',
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  title?: string;
}) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-control border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger">
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 leading-6">{message}</p>
      </div>
      {onRetry && (
        <div>
          <Button type="button" variant="secondary" onClick={onRetry} className="border-danger-line bg-surface">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export function PermissionNotice({
  title,
  children,
  back,
  action,
}: {
  title: string;
  children: ReactNode;
  back?: { label: string; onClick: () => void };
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5">
      {back && <BackLink label={back.label} onClick={back.onClick} />}
      <Card className="flex flex-col items-start gap-3 p-6 sm:p-8">
        <span className="grid h-10 w-10 place-items-center rounded-pill bg-surface-2 text-ink-3" aria-hidden="true">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <h1 className="text-xl font-semibold tracking-tight text-balance text-ink sm:text-2xl">{title}</h1>
        <p className="max-w-xl text-sm leading-6 text-pretty text-ink-2">{children}</p>
        {action && <div className="mt-1">{action}</div>}
      </Card>
    </div>
  );
}

export function InlineNotice({ tone = 'neutral', title, children }: { tone?: 'neutral' | 'warning' | 'success' | 'danger'; title?: string; children?: ReactNode }) {
  return (
    <Notice tone={tone} title={title} role={tone === 'danger' ? 'alert' : 'status'}>
      {children}
    </Notice>
  );
}
