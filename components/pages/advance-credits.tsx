'use client';

import { ArrowLeft, ArrowDownToLine, ArrowUpFromLine, Lock, ReceiptText, Scale, Wallet, Sparkles } from 'lucide-react';
import type { PortalCreditBalance, PortalCreditHistoryEntry, PortalFeeDefinition } from '@/lib/portal-api';
import { formatCedi } from '@/lib/format';

type AdvanceCreditPageProps = {
  beneficiary: { id: number; firstName: string; lastName: string; organisationName: string };
  creditBalances: PortalCreditBalance[];
  creditHistory: PortalCreditHistoryEntry[];
  feeDefinitions: PortalFeeDefinition[];
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onAddFunds?: () => void;
};

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: 'numeric' });
}

function destinationLabel(balance: PortalCreditBalance, feeDefinitions: PortalFeeDefinition[]): string {
  if (balance.feeDefinitionId !== null) {
    const def = feeDefinitions.find((f) => f.id === balance.feeDefinitionId);
    return def ? def.name : `Fee definition #${balance.feeDefinitionId}`;
  }
  return balance.creditCategory ? balance.creditCategory.charAt(0).toUpperCase() + balance.creditCategory.slice(1) : 'General';
}

export function AdvanceCreditPage({
  beneficiary,
  creditBalances,
  creditHistory,
  feeDefinitions,
  loading,
  error,
  onBack,
  onAddFunds,
}: AdvanceCreditPageProps) {
  const designated = creditBalances.filter((c) => c.creditType === 'designated');
  const general = creditBalances.find((c) => c.creditType === 'general' && c.feeDefinitionId === null);

  const designatedMinor = designated.reduce<bigint>((acc, c) => acc + BigInt(c.balanceMinor), 0n);
  const generalMinor = general ? BigInt(general.balanceMinor) : 0n;
  const currency = creditBalances[0]?.currency ?? 'GHS';

  return (
    <section className="space-y-space-lg">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to beneficiary
      </button>

      <div>
        <p className="font-label-md text-label-md text-[var(--on-surface-variant)]">{beneficiary.organisationName}</p>
        <h1 className="font-headline-lg text-headline-lg text-[var(--on-surface)]">Advance Credit &amp; Balances</h1>
        <p className="mt-1 text-sm text-[var(--on-surface-variant)]">
          Manage funds added ahead of future fee obligations for {beneficiary.firstName} {beneficiary.lastName}.
        </p>
      </div>

      {onAddFunds && (
        <button type="button" onClick={onAddFunds} className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white">
          Add advance funds
        </button>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-[var(--error)] bg-[var(--error-container)] p-4 text-sm text-[var(--on-error-container)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-space-md md:grid-cols-3" aria-busy="true" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-space-md md:grid-cols-3">
            {designated.map((balance) => (
              <div key={balance.feeDefinitionId ?? balance.creditCategory ?? 'designated'} className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--secondary-fixed)] text-[var(--on-secondary-fixed)]">
                      <Lock className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-label-md text-label-md text-[var(--on-surface)]">{destinationLabel(balance, feeDefinitions)}</p>
                      <p className="text-xs text-[var(--on-surface-variant)]">Designated credit</p>
                    </div>
                  </div>
                  <p className="font-headline-sm text-headline-sm tabular-nums text-[var(--on-surface)]">
                    {formatCedi(balance.balanceMinor, balance.currency)}
                  </p>
                </div>
              </div>
            ))}
            {designated.length === 0 && (
              <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-3">
                <p className="text-sm text-[var(--on-surface-variant)]">No designated credit balances.</p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Scale className="h-5 w-5 text-[var(--primary)]" aria-hidden />
              <p className="font-label-md text-label-md text-[var(--on-surface)]">Total Designated Credit</p>
            </div>
            <p className="font-headline-sm text-headline-sm tabular-nums text-[var(--on-surface)]">
              {formatCedi(designatedMinor.toString(), currency)}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <Wallet className="h-5 w-5 text-[var(--secondary)]" aria-hidden />
              <p className="font-label-md text-label-md text-[var(--on-surface)]">General Unallocated Credit</p>
            </div>
            <p className="text-xs text-[var(--on-surface-variant)]">Available for future allocation to any eligible obligation.</p>
            <p className="font-headline-sm text-headline-sm tabular-nums text-[var(--on-surface)]">
              {formatCedi(generalMinor.toString(), currency)}
            </p>
          </div>

          <p className="flex items-start gap-2 text-xs text-[var(--on-surface-variant)]">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>Payer contribution was already settled when these funds were added. Applying existing credit to an obligation will never charge a duplicate contribution.</span>
          </p>

          <div className="space-y-space-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline-md text-headline-md text-[var(--on-surface)]">Recent Credit Activity</h2>
              <ReceiptText className="h-4 w-4 text-[var(--on-surface-variant)]" aria-hidden />
            </div>
            <p className="text-sm text-[var(--on-surface-variant)]">History of advance credit funding and allocations to fee obligations.</p>

            {creditHistory.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-8 text-center text-sm text-[var(--on-surface-variant)]">
                No credit activity recorded.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]">
                <table className="w-full min-w-[640px] text-left">
                  <thead>
                    <tr className="border-b border-[var(--outline-variant)] text-xs font-semibold uppercase tracking-wide text-[var(--on-surface-variant)]">
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3">Activity Type</th>
                      <th className="px-4 py-3">Destination</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {creditHistory.map((entry) => {
                      const isFunding = BigInt(entry.amountDeltaMinor) > 0n;
                      return (
                        <tr key={entry.id} className="border-b border-[var(--outline-variant)] last:border-b-0">
                          <td className="px-4 py-3 text-sm text-[var(--on-surface-variant)]">#{entry.id}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isFunding ? 'text-[var(--tertiary)]' : 'text-[var(--error)]'}`}>
                              {isFunding ? <ArrowUpFromLine className="h-3.5 w-3.5" /> : <ArrowDownToLine className="h-3.5 w-3.5" />}
                              {entry.creditType === 'general' ? 'Credit Funding' : 'Credit Allocation'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-[var(--on-surface)]">
                            {entry.creditType === 'general' ? 'General Credit' : `Designated · ${entry.feeDefinitionId !== null ? (feeDefinitions.find((f) => f.id === entry.feeDefinitionId)?.name ?? `Fee definition #${entry.feeDefinitionId}`) : entry.creditCategory ?? 'General'}`}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-[var(--on-surface-variant)]">{formatDate(entry.createdAt)}</td>
                          <td className={`whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums ${isFunding ? 'text-[var(--tertiary)]' : 'text-[var(--error)]'}`}>
                            {formatCedi(entry.amountDeltaMinor, entry.currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
