'use client';

import { ChevronRight } from 'lucide-react';
import { formatAmounts } from '@/lib/amounts';
import type { PortalCreditBalance } from '@/lib/portal-api';
import type { PortalCreditSummary } from '@/lib/portal-types';
import { Card } from '@/components/ui/card';
import { BackLink, EmptyState, ErrorNotice, InlineNotice, LoadingCard } from '@/components/ui/feedback';

type AdvanceCreditLandingProps = {
  summaries: PortalCreditSummary[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onSelect: (beneficiaryId: number) => void;
  onBack: () => void;
};

function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
}

function creditTotals(balances: PortalCreditBalance[]) {
  const byCurrency = new Map<string, { currency: string; general: bigint; designated: bigint }>();
  for (const balance of balances) {
    const entry = byCurrency.get(balance.currency) ?? { currency: balance.currency, general: 0n, designated: 0n };
    if (balance.creditType === 'general') entry.general += BigInt(balance.balanceMinor);
    else entry.designated += BigInt(balance.balanceMinor);
    byCurrency.set(balance.currency, entry);
  }
  return [...byCurrency.values()].filter((entry) => entry.general > 0n || entry.designated > 0n);
}

export function AdvanceCreditLanding({ summaries, loading, error, onRetry, onSelect, onBack }: AdvanceCreditLandingProps) {
  return (
    <div className="flex flex-col gap-6">
      <BackLink label="Back to overview" onClick={onBack} />

      <header>
        <p className="text-sm text-ink-2">Advance credit</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Advance credit &amp; balances</h1>
        <p className="mt-1.5 text-sm text-ink-2 sm:text-base">
          View advance credit available across beneficiaries in this organisation.
        </p>
      </header>

      {error && <ErrorNotice title="Advance credit could not be loaded" message={error} onRetry={onRetry} />}

      {loading ? (
        <LoadingCard label="Loading advance credit" rows={2} />
      ) : error ? null : summaries.length === 0 ? (
        <EmptyState title="No beneficiaries available">
          Your organisation has not linked any beneficiaries to your account.
        </EmptyState>
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2">
            {summaries.map((summary) => {
              const totals = summary.balances ? creditTotals(summary.balances) : [];
              return (
                <li key={summary.beneficiaryId}>
                  <button
                    type="button"
                    onClick={() => onSelect(summary.beneficiaryId)}
                    className="flex w-full flex-col gap-4 rounded-card border border-line bg-surface p-5 text-left shadow-card transition-colors duration-150 hover:border-brand-line hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <span className="flex min-w-0 items-center gap-3.5">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-pill bg-brand-soft text-sm font-semibold text-brand-strong" aria-hidden="true">
                        {initials(summary.firstName, summary.lastName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-semibold text-ink">
                          {summary.firstName} {summary.lastName}
                        </span>
                        {summary.error ? (
                          <span className="mt-0.5 block text-sm text-danger">Credit could not be loaded</span>
                        ) : summary.balances === null ? (
                          <span className="mt-0.5 block text-sm text-ink-2">Loading credit…</span>
                        ) : totals.length === 0 ? (
                          <span className="mt-0.5 block text-sm text-ink-2">No advance credit</span>
                        ) : (
                          <span className="mt-0.5 block text-sm text-ink-2">Advance credit available</span>
                        )}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                    </span>

                    {!summary.error && summary.balances !== null && totals.length > 0 && (
                      <span className="flex flex-col gap-2 rounded-control bg-surface-2 px-4 py-3 text-sm">
                        {totals.map((group) => (
                          <span key={group.currency} className="flex flex-col gap-1">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="text-ink-2">General credit</span>
                              <span className="font-semibold tabular-nums text-ink">
                                {formatAmounts([{ currency: group.currency, amountMinor: group.general.toString() }])}
                              </span>
                            </span>
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="text-ink-2">Designated credit</span>
                              <span className="font-semibold tabular-nums text-ink">
                                {formatAmounts([{ currency: group.currency, amountMinor: group.designated.toString() }])}
                              </span>
                            </span>
                          </span>
                        ))}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {summaries.some((summary) => summary.error) && (
            <ErrorNotice
              title="Some credit balances could not be loaded"
              message="Those beneficiaries show no credit figures until their balances load."
              onRetry={onRetry}
            />
          )}
        </>
      )}

      <InlineNotice tone="neutral">
        General credit can be used for any eligible fee. Designated credit is reserved for the fee it was added for.
      </InlineNotice>
    </div>
  );
}
