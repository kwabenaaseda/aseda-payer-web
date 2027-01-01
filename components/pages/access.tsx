'use client';

import { formatCalendarDate } from '@/lib/format';
import { accessStatusInfo } from '@/lib/status';
import type { PortalAccessRelationship } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorNotice, LoadingCard } from '@/components/ui/feedback';

export function AccessPage({
  accessList,
  loading,
  error,
  onRetry,
}: {
  accessList: PortalAccessRelationship[];
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Account &amp; access</h1>
        <p className="mt-1.5 text-sm text-ink-2 sm:text-base">The beneficiaries linked to your portal account.</p>
      </header>

      {error && <ErrorNotice title="Access details could not be loaded" message={error} onRetry={onRetry} />}

      {loading ? (
        <LoadingCard label="Loading access" rows={2} />
      ) : error ? null : accessList.length === 0 ? (
        <EmptyState title="No beneficiary access recorded">
          Ask the organisation to review your portal access if you expected to see a beneficiary.
        </EmptyState>
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="flex flex-col divide-y divide-line">
            {accessList.map((relationship) => {
              const status = accessStatusInfo(relationship.status);
              return (
                <li key={relationship.id} className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-ink">
                      {relationship.beneficiary.firstName} {relationship.beneficiary.lastName}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-2">
                      {relationship.organisation.name} · Role: {relationship.accessRole}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-2">
                      Added {formatCalendarDate(relationship.createdAt.slice(0, 10), 'date not recorded')}
                      {relationship.revokedAt
                        ? ` · Removed ${formatCalendarDate(relationship.revokedAt.slice(0, 10), 'date not recorded')}`
                        : ''}
                    </p>
                  </div>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
