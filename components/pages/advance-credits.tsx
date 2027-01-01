'use client';

import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, Lock, Plus, ReceiptText, Scale, Wallet } from 'lucide-react';
import type { PortalCreditBalance, PortalCreditHistoryEntry, PortalFeeDefinition } from '@/lib/portal-api';
import { formatCedi } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';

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
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to beneficiary
      </button>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-ink-2">{beneficiary.organisationName}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Advance Credit &amp; Balances</h1>
          <p className="mt-1.5 text-sm text-ink-2 sm:text-base">
            Funds added ahead of future fee obligations for {beneficiary.firstName} {beneficiary.lastName}.
          </p>
        </div>
        {onAddFunds && (
          <Button type="button" onClick={onAddFunds} className="w-full shrink-0 sm:w-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add advance funds
          </Button>
        )}
      </header>

      {error && <Notice tone="danger" role="alert">{error}</Notice>}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3" aria-busy="true" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-card border border-line bg-surface" />
          ))}
        </div>
      ) : (
        <>
          <section aria-labelledby="designated-heading" className="flex flex-col gap-3">
            <h2 id="designated-heading" className="text-base font-semibold tracking-tight text-ink">Designated credit</h2>

            {designated.length === 0 ? (
              <Card className="p-5 text-sm text-ink-2">No designated credit balances.</Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-3">
                {designated.map((balance) => (
                  <Card key={balance.feeDefinitionId ?? balance.creditCategory ?? 'designated'} className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-brand-soft text-brand-strong" aria-hidden="true">
                        <Lock className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{destinationLabel(balance, feeDefinitions)}</p>
                        <p className="text-xs text-ink-2">Designated credit</p>
                      </div>
                    </div>
                    <p className="mt-4 text-2xl font-semibold tabular-nums text-ink">
                      {formatCedi(balance.balanceMinor, balance.currency)}
                    </p>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-surface-2 text-ink-2" aria-hidden="true">
                  <Scale className="h-[18px] w-[18px]" />
                </span>
                <p className="text-sm font-semibold text-ink">Total Designated Credit</p>
              </div>
              <p className="mt-4 text-2xl font-semibold tabular-nums text-ink">
                {formatCedi(designatedMinor.toString(), currency)}
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-surface-2 text-ink-2" aria-hidden="true">
                  <Wallet className="h-[18px] w-[18px]" />
                </span>
                <p className="text-sm font-semibold text-ink">General Unallocated Credit</p>
              </div>
              <p className="mt-4 text-2xl font-semibold tabular-nums text-ink">
                {formatCedi(generalMinor.toString(), currency)}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-ink-2">Available for future allocation to any eligible obligation.</p>
            </Card>
          </div>

          <Notice tone="neutral">
            Payer contribution was already settled when these funds were added. Applying existing credit to an obligation will never charge a duplicate contribution.
          </Notice>

          <section aria-labelledby="credit-activity-heading" className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <h2 id="credit-activity-heading" className="text-base font-semibold tracking-tight text-ink">Recent Credit Activity</h2>
              <ReceiptText className="h-4 w-4 text-ink-3" aria-hidden="true" />
            </div>
            <p className="text-sm text-ink-2">History of advance credit funding and allocations to fee obligations.</p>

            {creditHistory.length === 0 ? (
              <Card className="p-8 text-center text-sm text-ink-2">No credit activity recorded.</Card>
            ) : (
              <Card className="overflow-x-auto p-0">
                <table className="w-full min-w-[640px] text-left">
                  <thead>
                    <tr className="border-b border-line text-xs font-semibold uppercase tracking-[0.08em] text-ink-2">
                      <th scope="col" className="px-4 py-3.5 sm:px-5">Reference</th>
                      <th scope="col" className="px-4 py-3.5 sm:px-5">Activity Type</th>
                      <th scope="col" className="px-4 py-3.5 sm:px-5">Destination</th>
                      <th scope="col" className="px-4 py-3.5 sm:px-5">Date</th>
                      <th scope="col" className="px-4 py-3.5 text-right sm:px-5">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {creditHistory.map((entry) => {
                      const isFunding = BigInt(entry.amountDeltaMinor) > 0n;
                      return (
                        <tr key={entry.id} className="border-b border-line last:border-b-0">
                          <td className="px-4 py-3.5 text-sm tabular-nums text-ink-2 sm:px-5">#{entry.id}</td>
                          <td className="px-4 py-3.5 sm:px-5">
                            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isFunding ? 'text-ok' : 'text-ink-2'}`}>
                              {isFunding ? <ArrowUpFromLine className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />}
                              {entry.creditType === 'general' ? 'Credit Funding' : 'Credit Allocation'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-sm text-ink sm:px-5">
                            {entry.creditType === 'general' ? 'General Credit' : `Designated · ${entry.feeDefinitionId !== null ? (feeDefinitions.find((f) => f.id === entry.feeDefinitionId)?.name ?? `Fee definition #${entry.feeDefinitionId}`) : entry.creditCategory ?? 'General'}`}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-sm text-ink-2 sm:px-5">{formatDate(entry.createdAt)}</td>
                          <td className={`whitespace-nowrap px-4 py-3.5 text-right text-sm font-semibold tabular-nums sm:px-5 ${isFunding ? 'text-ok' : 'text-ink'}`}>
                            {formatCedi(entry.amountDeltaMinor, entry.currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  );
}
