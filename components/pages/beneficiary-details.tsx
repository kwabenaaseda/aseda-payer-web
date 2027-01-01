'use client';

import { AlertTriangle, ChevronRight, Receipt } from 'lucide-react';
import { formatCalendarDate } from '@/lib/format';
import { formatAmounts, plural, positiveAmounts } from '@/lib/amounts';
import { isOpenObligationStatus, obligationStatusInfo, transactionStatusInfo } from '@/lib/status';
import type { PortalCreditBalance, PortalObligation, PortalTransaction } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, ErrorNotice } from '@/components/ui/feedback';

type BeneficiaryDetailsProps = {
  beneficiary: {
    id: number;
    firstName: string;
    lastName: string;
    organisationId: number;
    organisationName: string;
    accessProfile: string;
    externalReference: string | null;
  };
  creditBalances: PortalCreditBalance[] | null;
  creditError: boolean;
  onRetryCredit: () => void;
  outstandingByCurrency: { currency: string; amountMinor: string }[];
  obligations: PortalObligation[];
  recentTransactions: PortalTransaction[];
  onBack: () => void;
  backLabel: string;
  onOpenObligation: (obligationId: number) => void;
  onOpenCredit: () => void;
  onOpenReceipt: (paymentId: number) => void;
  canViewPrimaryFinancialData: boolean;
};

function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
}

function sortObligations(a: PortalObligation, b: PortalObligation): number {
  const rank = (obligation: PortalObligation) =>
    obligation.isOverdue || obligation.dueState === 'overdue' ? 0 : obligation.dueState === 'due_today' ? 1 : 2;
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  return a.id - b.id;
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

export function BeneficiaryDetailsPage({
  beneficiary,
  creditBalances,
  creditError,
  onRetryCredit,
  outstandingByCurrency,
  obligations,
  recentTransactions,
  onBack,
  backLabel,
  onOpenObligation,
  onOpenCredit,
  onOpenReceipt,
  canViewPrimaryFinancialData,
}: BeneficiaryDetailsProps) {
  const openObligations = obligations.filter((ob) => isOpenObligationStatus(ob.status) && BigInt(ob.outstandingMinor) > 0n).sort(sortObligations);
  const closedObligations = obligations.filter((ob) => !isOpenObligationStatus(ob.status) || BigInt(ob.outstandingMinor) === 0n).sort(sortObligations);
  const overdueCount = openObligations.filter((ob) => ob.isOverdue || ob.dueState === 'overdue').length;
  const due = positiveAmounts(outstandingByCurrency);
  const creditGroups = creditBalances ? creditTotals(creditBalances) : [];

  return (
    <div className="flex flex-col gap-6">
      <BackLink label={backLabel} onClick={onBack} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-3.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-pill bg-brand-soft text-base font-semibold text-brand-strong" aria-hidden="true">
                {initials(beneficiary.firstName, beneficiary.lastName)}
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold tracking-tight text-ink">
                  {beneficiary.firstName} {beneficiary.lastName}
                </h1>
                <p className="mt-0.5 truncate text-sm text-ink-2">
                  {[beneficiary.organisationName, beneficiary.externalReference].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>

            <dl className="mt-5 flex flex-col gap-3 border-t border-line pt-5">
              <div className="rounded-control bg-surface-2 px-4 py-3.5">
                <dt className="text-sm text-ink-2">Outstanding</dt>
                <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-ink">
                  {due.length > 0 ? formatAmounts(due) : 'Nothing due'}
                </dd>
                {overdueCount > 0 && (
                  <dd className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-danger">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    {plural(overdueCount, 'overdue fee', 'overdue fees')}
                  </dd>
                )}
              </div>

              <div className="rounded-control bg-surface-2 px-4 py-3.5">
                <dt className="text-sm text-ink-2">Advance credit</dt>
                {creditError ? (
                  <dd className="mt-1 text-sm text-ink-2">Could not be loaded.</dd>
                ) : creditBalances === null ? (
                  <dd className="mt-1 text-sm text-ink-2">Loading…</dd>
                ) : creditGroups.length === 0 ? (
                  <dd className="mt-1 text-lg font-semibold text-ink-3">No advance credit</dd>
                ) : (
                  <dd className="mt-1 flex flex-col gap-1.5">
                    {creditGroups.map((group) => (
                      <span key={group.currency} className="flex flex-col text-sm">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-ink-2">General</span>
                          <span className="font-semibold tabular-nums text-ink">
                            {formatAmounts([{ currency: group.currency, amountMinor: group.general.toString() }])}
                          </span>
                        </span>
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-ink-2">Designated</span>
                          <span className="font-semibold tabular-nums text-ink">
                            {formatAmounts([{ currency: group.currency, amountMinor: group.designated.toString() }])}
                          </span>
                        </span>
                      </span>
                    ))}
                  </dd>
                )}
              </div>
            </dl>

            {creditError && (
              <div className="mt-3">
                <ErrorNotice
                  title="Advance credit could not be loaded"
                  message="No credit figure is shown until the balance loads."
                  onRetry={onRetryCredit}
                />
              </div>
            )}

            <Button type="button" variant="secondary" onClick={onOpenCredit} className="mt-4 w-full justify-between">
              <span>Advance credit</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
            </Button>
          </Card>

          {!canViewPrimaryFinancialData && (
            <Card className="p-4 text-sm leading-6 text-ink-2">
              Your access shows balances and obligations only. Payment amounts and receipts are not shown for this contact.
            </Card>
          )}
        </aside>

        <div className="flex flex-col gap-8">
          <section aria-labelledby="outstanding-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="outstanding-heading" className="text-base font-semibold tracking-tight text-ink">
                Fees to pay
              </h2>
              {openObligations.length > 0 && (
                <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
                  {plural(openObligations.length, 'fee', 'fees')}
                </span>
              )}
            </div>

            {openObligations.length === 0 ? (
              <Card className="p-6 text-sm text-ink-2">No fees are waiting for payment for this beneficiary.</Card>
            ) : (
              <Card className="overflow-hidden p-0">
                <ul className="flex flex-col divide-y divide-line">
                  {openObligations.map((ob) => {
                    const status = obligationStatusInfo(ob.status);
                    const overdue = ob.isOverdue || ob.dueState === 'overdue';
                    return (
                      <li key={ob.id} className="flex flex-col gap-4 p-4 sm:p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-semibold text-ink">{ob.feeNameSnapshot}</h3>
                              {overdue ? (
                                <Badge tone="error">Overdue</Badge>
                              ) : ob.dueState === 'due_today' ? (
                                <Badge tone="partial">Due today</Badge>
                              ) : null}
                              <Badge tone={status.tone}>{status.label}</Badge>
                            </div>
                            <p className="mt-1 text-sm text-ink-2">
                              {ob.periodLabel}
                              <span aria-hidden="true"> · </span>
                              {ob.dueDate
                                ? `${overdue ? 'Was due' : 'Due'} ${formatCalendarDate(ob.dueDate)}`
                                : 'No due date'}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-3">Outstanding</p>
                            <p className={`mt-0.5 text-lg font-semibold tabular-nums ${overdue ? 'text-danger' : 'text-ink'}`}>
                              {formatAmounts([{ currency: ob.currency, amountMinor: ob.outstandingMinor }])}
                            </p>
                          </div>
                        </div>

                        {canViewPrimaryFinancialData && (
                          <dl className="flex flex-col gap-1.5 rounded-control bg-surface-2 px-4 py-3.5 sm:grid sm:grid-cols-3 sm:gap-3">
                            <div className="flex items-baseline justify-between gap-3 sm:block">
                              <dt className="text-sm text-ink-2 sm:text-xs">Original</dt>
                              <dd className="text-sm font-semibold tabular-nums text-ink sm:mt-0.5">
                                {formatAmounts([{ currency: ob.currency, amountMinor: ob.originalAmountMinor }])}
                              </dd>
                            </div>
                            {ob.paidMinor !== undefined && (
                              <div className="flex items-baseline justify-between gap-3 sm:block">
                                <dt className="text-sm text-ink-2 sm:text-xs">Paid</dt>
                                <dd className="text-sm font-semibold tabular-nums text-ok sm:mt-0.5">
                                  {formatAmounts([{ currency: ob.currency, amountMinor: ob.paidMinor }])}
                                </dd>
                              </div>
                            )}
                            <div className="flex items-baseline justify-between gap-3 sm:block">
                              <dt className="text-sm text-ink-2 sm:text-xs">Outstanding</dt>
                              <dd className="text-sm font-semibold tabular-nums text-brand-strong sm:mt-0.5">
                                {formatAmounts([{ currency: ob.currency, amountMinor: ob.outstandingMinor }])}
                              </dd>
                            </div>
                          </dl>
                        )}

                        <div className="flex items-center justify-end">
                          <Button type="button" onClick={() => onOpenObligation(ob.id)} className="min-w-28">
                            {canViewPrimaryFinancialData ? 'Pay or view' : 'View details'}
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </section>

          {closedObligations.length > 0 && (
            <section aria-labelledby="closed-obligations-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="closed-obligations-heading" className="text-base font-semibold tracking-tight text-ink">
                  Closed fees
                </h2>
                <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
                  {closedObligations.length}
                </span>
              </div>

              <Card className="overflow-hidden p-0">
                <ul className="flex flex-col divide-y divide-line">
                  {closedObligations.map((ob) => {
                    const status = obligationStatusInfo(ob.status);
                    return (
                      <li key={ob.id} className="flex items-center justify-between gap-4 p-4 sm:p-5">
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-semibold text-ink">{ob.feeNameSnapshot}</h3>
                          <p className="mt-0.5 text-sm text-ink-2">
                            {ob.periodLabel}
                            {canViewPrimaryFinancialData && ob.paidMinor !== undefined
                              ? ` · ${formatAmounts([{ currency: ob.currency, amountMinor: ob.paidMinor }])} paid`
                              : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <Badge tone={status.tone}>{status.label}</Badge>
                          <Button type="button" variant="secondary" onClick={() => onOpenObligation(ob.id)}>
                            View
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          )}

          {canViewPrimaryFinancialData && (
            <section aria-labelledby="recent-receipts-heading" className="flex flex-col gap-3">
              <h2 id="recent-receipts-heading" className="text-base font-semibold tracking-tight text-ink">Recent payments</h2>
              {recentTransactions.length === 0 ? (
                <Card className="flex items-center gap-3 p-5 text-sm text-ink-2">
                  <Receipt className="h-5 w-5 shrink-0 text-ink-3" aria-hidden="true" />
                  No payments recorded for this beneficiary yet.
                </Card>
              ) : (
                <Card className="overflow-hidden p-0">
                  <ul className="flex flex-col divide-y divide-line">
                    {recentTransactions.map((tx) => {
                      const status = transactionStatusInfo(tx.status);
                      return (
                        <li key={tx.id}>
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(tx.id)}
                            className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none sm:p-5"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-ink">
                                {tx.receiptNumber ?? `Payment #${tx.id}`}
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-ink-2">
                                {formatCalendarDate(tx.receivedAt.slice(0, 10), 'Date not recorded')} · {tx.method.replace(/_/g, ' ')}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-3">
                              <span className="text-right">
                                <span className="block text-sm font-semibold tabular-nums text-ink">
                                  {formatAmounts([{ currency: tx.currency, amountMinor: tx.amountMinor }])}
                                </span>
                                <Badge tone={status.tone} className="mt-1">{status.label}</Badge>
                              </span>
                              <ChevronRight className="h-4 w-4 text-ink-3" aria-hidden="true" />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
