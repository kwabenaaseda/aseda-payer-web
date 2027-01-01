'use client';

import { ArrowDownToLine, ArrowUpFromLine, Lock, Plus, ReceiptText, Wallet } from 'lucide-react';
import type { PortalCreditBalance, PortalCreditHistoryEntry, PortalFeeDefinition } from '@/lib/portal-api';
import { formatAmounts } from '@/lib/amounts';
import { formatDateTime } from '@/lib/format';
import { humanise } from '@/lib/status';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, EmptyState, ErrorNotice, InlineNotice, LoadingCard } from '@/components/ui/feedback';

type AdvanceCreditPageProps = {
  beneficiary: { id: number; firstName: string; lastName: string; organisationName: string };
  balances: PortalCreditBalance[] | null;
  balancesError: boolean;
  history: PortalCreditHistoryEntry[];
  historyError: boolean;
  historyNextCursor: string | null;
  historyLoadingMore: boolean;
  historyMoreError: string;
  feeDefinitions: PortalFeeDefinition[];
  onRetry: () => void;
  onBack: () => void;
  backLabel: string;
  onAddFunds?: () => void;
  onLoadMoreHistory: () => void;
};

function feeNameFor(id: number | null, feeDefinitions: PortalFeeDefinition[]): string | null {
  if (id === null) return null;
  return feeDefinitions.find((definition) => definition.id === id)?.name ?? null;
}

function designatedLabel(
  item: { feeDefinitionId: number | null; feeDefinitionName?: string | null; creditCategory: string | null },
  feeDefinitions: PortalFeeDefinition[],
): string {
  return (
    item.feeDefinitionName ??
    feeNameFor(item.feeDefinitionId, feeDefinitions) ??
    (item.creditCategory ? humanise(item.creditCategory) : null) ??
    (item.feeDefinitionId !== null ? `Fee #${item.feeDefinitionId}` : 'Designated credit')
  );
}

function balanceKey(balance: PortalCreditBalance): string {
  return [balance.creditType, balance.feeDefinitionId ?? '', balance.creditCategory ?? '', balance.currency, balance.feeDefinitionName ?? ''].join('|');
}

export function AdvanceCreditPage({
  beneficiary,
  balances,
  balancesError,
  history,
  historyError,
  historyNextCursor,
  historyLoadingMore,
  historyMoreError,
  feeDefinitions,
  onRetry,
  onBack,
  backLabel,
  onAddFunds,
  onLoadMoreHistory,
}: AdvanceCreditPageProps) {
  const generalBalances = (balances ?? []).filter((balance) => balance.creditType === 'general');
  const designatedBalances = (balances ?? []).filter((balance) => balance.creditType === 'designated');

  const currencies = [...new Set((balances ?? []).map((balance) => balance.currency))];
  const summaries = currencies.map((currency) => {
    const general = (balances ?? [])
      .filter((balance) => balance.creditType === 'general' && balance.currency === currency)
      .reduce((total, balance) => total + BigInt(balance.balanceMinor), 0n);
    const designated = (balances ?? [])
      .filter((balance) => balance.creditType === 'designated' && balance.currency === currency)
      .reduce((total, balance) => total + BigInt(balance.balanceMinor), 0n);
    return { currency, general, designated };
  });

  return (
    <div className="flex flex-col gap-6">
      <BackLink label={backLabel} onClick={onBack} />

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-ink-2">{beneficiary.organisationName}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">Advance credit</h1>
          <p className="mt-1.5 text-sm text-ink-2 sm:text-base">
            Credit added ahead of future fees for {beneficiary.firstName} {beneficiary.lastName}.
          </p>
        </div>
        {onAddFunds && (
          <Button type="button" onClick={onAddFunds} className="w-full shrink-0 sm:w-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add advance funds
          </Button>
        )}
      </header>

      {balancesError ? (
        <ErrorNotice
          title="Credit balances could not be loaded"
          message="No balance is shown until the credit balances load."
          onRetry={onRetry}
        />
      ) : balances === null ? (
        <LoadingCard label="Loading credit balances" rows={2} />
      ) : balances.length === 0 ? (
        <EmptyState title="No advance credit yet" icon={<Wallet className="h-5 w-5" />}>
          Credit added for {beneficiary.firstName} will appear here.
        </EmptyState>
      ) : (
        <>
          {summaries.length > 0 && (
            <section aria-label="Credit totals" className="grid gap-4 sm:grid-cols-2">
              {summaries.map((summary) => (
                <Card key={summary.currency} className="flex flex-col gap-3 p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-3">{summary.currency}</p>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm text-ink-2">General credit</p>
                      <p className="mt-0.5 text-2xl font-semibold tabular-nums text-ink">
                        {formatAmounts([{ currency: summary.currency, amountMinor: summary.general.toString() }])}
                      </p>
                    </div>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-surface-2 text-ink-2" aria-hidden="true">
                      <Wallet className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                    <div>
                      <p className="text-sm text-ink-2">Designated credit</p>
                      <p className="mt-0.5 text-2xl font-semibold tabular-nums text-ink">
                        {formatAmounts([{ currency: summary.currency, amountMinor: summary.designated.toString() }])}
                      </p>
                    </div>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-surface-2 text-ink-2" aria-hidden="true">
                      <Lock className="h-[18px] w-[18px]" />
                    </span>
                  </div>
                </Card>
              ))}
            </section>
          )}

          <section aria-labelledby="general-credit-heading" className="flex flex-col gap-3">
            <div>
              <h2 id="general-credit-heading" className="text-base font-semibold tracking-tight text-ink">General credit</h2>
              <p className="mt-0.5 text-sm text-ink-2">General credit can be used for any eligible fee.</p>
            </div>
            {generalBalances.length === 0 ? (
              <Card className="p-5 text-sm text-ink-2">No general credit balance.</Card>
            ) : (
              <Card className="overflow-hidden p-0">
                <ul className="flex flex-col divide-y divide-line">
                  {generalBalances.map((balance, index) => (
                    <li key={`${balanceKey(balance)}-${index}`} className="flex items-center justify-between gap-4 p-4 sm:p-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-brand-soft text-brand-strong" aria-hidden="true">
                          <Wallet className="h-[18px] w-[18px]" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">General credit</p>
                          <p className="text-xs text-ink-2">For any eligible fee</p>
                        </div>
                      </div>
                      <p className="shrink-0 text-lg font-semibold tabular-nums text-ink">
                        {formatAmounts([{ currency: balance.currency, amountMinor: balance.balanceMinor }])}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </section>

          <section aria-labelledby="designated-credit-heading" className="flex flex-col gap-3">
            <div>
              <h2 id="designated-credit-heading" className="text-base font-semibold tracking-tight text-ink">Designated credit</h2>
              <p className="mt-0.5 text-sm text-ink-2">Designated credit is reserved for the fee it was added for.</p>
            </div>
            {designatedBalances.length === 0 ? (
              <Card className="p-5 text-sm text-ink-2">No designated credit balance.</Card>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {designatedBalances.map((balance, index) => (
                  <li key={`${balanceKey(balance)}-${index}`}>
                    <Card className="flex h-full flex-col gap-3 p-5">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-brand-soft text-brand-strong" aria-hidden="true">
                          <Lock className="h-[18px] w-[18px]" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{designatedLabel(balance, feeDefinitions)}</p>
                          <p className="text-xs text-ink-2">Designated credit</p>
                        </div>
                      </div>
                      <p className="text-2xl font-semibold tabular-nums text-ink">
                        {formatAmounts([{ currency: balance.currency, amountMinor: balance.balanceMinor }])}
                      </p>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <section aria-labelledby="credit-history-heading" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <h2 id="credit-history-heading" className="text-base font-semibold tracking-tight text-ink">Credit history</h2>
          <ReceiptText className="h-4 w-4 text-ink-3" aria-hidden="true" />
        </div>
        <p className="text-sm text-ink-2">Credit added for future fees and credit used to pay fees.</p>

        {historyError ? (
          <ErrorNotice title="Credit history could not be loaded" message="No history is shown until it loads." onRetry={onRetry} />
        ) : history.length === 0 ? (
          <Card className="p-6 text-center text-sm text-ink-2">No credit activity recorded.</Card>
        ) : (
          <>
            <Card className="overflow-hidden p-0">
              <ul className="flex flex-col divide-y divide-line">
                {history.map((entry) => {
                  const delta = BigInt(entry.amountDeltaMinor);
                  const added = delta > 0n;
                  const destination = entry.creditType === 'general'
                    ? 'General credit'
                    : `Designated · ${designatedLabel({ feeDefinitionId: entry.feeDefinitionId, creditCategory: entry.creditCategory }, feeDefinitions)}`;
                  return (
                    <li key={entry.id} className="flex items-center justify-between gap-4 p-4 sm:p-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-pill ${added ? 'bg-ok-soft text-ok' : 'bg-surface-2 text-ink-2'}`}
                          aria-hidden="true"
                        >
                          {added ? <ArrowUpFromLine className="h-4 w-4" /> : <ArrowDownToLine className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {added ? 'Credit added' : delta < 0n ? 'Credit used' : 'Credit activity'}
                          </p>
                          <p className="truncate text-xs text-ink-2">{destination}</p>
                          <p className="mt-0.5 text-xs text-ink-2">{formatDateTime(entry.createdAt)}</p>
                        </div>
                      </div>
                      <p className={`shrink-0 text-base font-semibold tabular-nums ${added ? 'text-ok' : 'text-ink'}`}>
                        {added ? '+' : ''}
                        {formatAmounts([{ currency: entry.currency, amountMinor: entry.amountDeltaMinor }])}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </Card>

            {historyLoadingMore && <LoadingCard label="Loading more credit history" />}
            {historyMoreError && <ErrorNotice title="More credit history could not be loaded" message={historyMoreError} onRetry={onLoadMoreHistory} />}
            {historyNextCursor && !historyLoadingMore && (
              <Button type="button" variant="secondary" onClick={onLoadMoreHistory} className="w-full sm:w-auto sm:self-center sm:px-8">
                Load more history
              </Button>
            )}
          </>
        )}
      </section>

      <InlineNotice tone="neutral">
        Advance credit can only be used for eligible fees set by your organisation. Balances are shown exactly as recorded by your
        organisation.
      </InlineNotice>
    </div>
  );
}
