'use client';

import { ArrowLeft, ChevronRight, Lock, Wallet } from 'lucide-react';
import type { PortalCreditBalance } from '@/lib/portal-api';
import { formatCedi } from '@/lib/format';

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

export function AdvanceCreditLanding({ summaries, loading, error, onSelect, onBack }: AdvanceCreditLandingProps) {
  return (
    <section className="space-y-space-lg">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>

      <div>
        <p className="font-label-md text-label-md text-[var(--on-surface-variant)]">Advance Credit</p>
        <h1 className="font-headline-lg text-headline-lg text-[var(--on-surface)]">Advance Credit &amp; Balances</h1>
        <p className="mt-1 text-sm text-[var(--on-surface-variant)]">
          View advance credit available across beneficiaries in this organisation.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-[var(--error)] bg-[var(--error-container)] p-4 text-sm text-[var(--on-error-container)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-space-md md:grid-cols-2" aria-busy="true" aria-live="polite">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]" />
          ))}
        </div>
      ) : summaries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-8 text-center text-sm text-[var(--on-surface-variant)]">
          No beneficiaries available to view.
        </div>
      ) : (
        <div className="grid gap-space-md md:grid-cols-2">
          {summaries.map((summary) => {
            const total = totalMinor(summary.balances);
            const hasCredit = total > 0n;
            return (
              <button
                key={summary.beneficiaryId}
                type="button"
                onClick={() => onSelect(summary.beneficiaryId)}
                className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 text-left transition-colors hover:border-[var(--primary)]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--secondary-fixed)] text-[var(--on-secondary-fixed)]">
                    <Wallet className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-[var(--on-surface)] truncate">
                      {summary.firstName} {summary.lastName}
                    </span>
                    <span className="block text-xs text-[var(--on-surface-variant)]">
                      {hasCredit ? `${summary.balances.filter((b) => BigInt(b.balanceMinor) > 0n).length} category${summary.balances.filter((b) => BigInt(b.balanceMinor) > 0n).length === 1 ? '' : 'ies'} with funds` : 'No advance credit'}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className={`font-bold tabular-nums ${hasCredit ? 'text-[var(--tertiary)]' : 'text-[var(--on-surface-variant)]'}`}>
                    {formatCedi(total.toString(), 'GHS')}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--on-surface-variant)]" aria-hidden />
                </span>
              </button>
            );
          })}
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-[var(--on-surface-variant)]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>You only see beneficiaries and credit you are authorised to access. Designated credit is reserved for its fee category; general credit is available for any eligible obligation.</span>
      </p>
    </section>
  );
}