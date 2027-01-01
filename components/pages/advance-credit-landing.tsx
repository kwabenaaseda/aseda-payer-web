'use client';

import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { PortalCreditBalance } from '@/lib/portal-api';
import { formatCedi } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';

export type AdvanceCreditSummary = {
  beneficiaryId: number;
  firstName: string;
  lastName: string;
  accessProfile: string;
  balances: PortalCreditBalance[];
};

type AdvanceCreditLandingProps = {
  summaries: AdvanceCreditSummary[];
  loading: boolean;
  error: string | null;
  onSelect: (beneficiaryId: number) => void;
  onBack: () => void;
};

function totalMinor(balances: PortalCreditBalance[]): bigint {
  return balances.reduce<bigint>((acc, c) => acc + BigInt(c.balanceMinor), 0n);
}

function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
}

export function AdvanceCreditLanding({ summaries, loading, error, onSelect, onBack }: AdvanceCreditLandingProps) {
  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </button>

      <header>
        <p className="text-sm text-ink-2">Advance Credit</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Advance Credit &amp; Balances</h1>
        <p className="mt-1.5 text-sm text-ink-2 sm:text-base">
          View advance credit available across beneficiaries in this organisation.
        </p>
      </header>

      {error && <Notice tone="danger" role="alert">{error}</Notice>}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-live="polite">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-card border border-line bg-surface" />
          ))}
        </div>
      ) : summaries.length === 0 ? (
        <Card className="p-8 text-center text-sm text-ink-2">No beneficiaries available to view.</Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {summaries.map((summary) => {
            const total = totalMinor(summary.balances);
            const hasCredit = total > 0n;
            const fundedCount = summary.balances.filter((b) => BigInt(b.balanceMinor) > 0n).length;
            return (
              <li key={summary.beneficiaryId}>
                <button
                  type="button"
                  onClick={() => onSelect(summary.beneficiaryId)}
                  className="flex w-full items-center justify-between gap-4 rounded-card border border-line bg-surface p-5 text-left shadow-card transition-colors duration-150 hover:border-brand-line hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-pill bg-brand-soft text-sm font-semibold text-brand-strong" aria-hidden="true">
                      {initials(summary.firstName, summary.lastName)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-base font-semibold text-ink">
                        {summary.firstName} {summary.lastName}
                      </span>
                      <span className="mt-0.5 block text-sm text-ink-2">
                        {hasCredit
                          ? `${fundedCount} ${fundedCount === 1 ? 'balance' : 'balances'} with funds`
                          : 'No advance credit'}
                      </span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className={`text-base font-semibold tabular-nums ${hasCredit ? 'text-ink' : 'text-ink-3'}`}>
                      {formatCedi(total.toString(), 'GHS')}
                    </span>
                    <ChevronRight className="h-4 w-4 text-ink-3" aria-hidden="true" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Notice tone="neutral">
        You only see beneficiaries and credit you are authorised to access. Designated credit is reserved for its fee category; general credit is available for any eligible obligation.
      </Notice>
    </div>
  );
}
