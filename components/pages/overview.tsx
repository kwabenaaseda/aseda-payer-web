import { AlertTriangle, CheckCircle2, ChevronRight, Receipt, ShieldCheck, Wallet } from 'lucide-react';
import { formatCalendarDate } from '@/lib/format';
import { formatAmounts, hasPositive, plural, positiveAmounts } from '@/lib/amounts';
import { dueStateLabel, isOpenObligationStatus, obligationStatusInfo, transactionStatusInfo } from '@/lib/status';
import type { PortalCreditBalance, PortalObligation, PortalOverview } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorNotice, LoadingCard } from '@/components/ui/feedback';

interface OverviewPageProps {
  overview: PortalOverview;
  obligationsByBeneficiary: Record<number, PortalObligation[]>;
  obligationsLoading: boolean;
  obligationsFailed: number[];
  creditBalances: PortalCreditBalance[] | null;
  creditError: boolean;
  onRetry: () => void;
  onOpenBeneficiary: (beneficiaryId: number) => void;
  onOpenObligation: (obligationId: number, beneficiaryId: number) => void;
  onOpenPayments: () => void;
  onOpenReceipt: (paymentId: number) => void;
  onOpenCredit: () => void;
  canViewPrimaryFinancialData: boolean;
}

function avatarInitials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
}

function sortFees(
  a: { obligation: PortalObligation },
  b: { obligation: PortalObligation },
): number {
  const rank = (obligation: PortalObligation) =>
    obligation.isOverdue || obligation.dueState === 'overdue' ? 0 : obligation.dueState === 'due_today' ? 1 : 2;
  if (rank(a.obligation) !== rank(b.obligation)) return rank(a.obligation) - rank(b.obligation);
  const dueA = a.obligation.dueDate;
  const dueB = b.obligation.dueDate;
  if (dueA !== dueB) {
    if (!dueA) return 1;
    if (!dueB) return -1;
    return dueA < dueB ? -1 : 1;
  }
  return a.obligation.id - b.obligation.id;
}

function groupCredit(balances: PortalCreditBalance[]) {
  const byCurrency = new Map<string, { currency: string; general: bigint; designated: bigint }>();
  for (const balance of balances) {
    const entry = byCurrency.get(balance.currency) ?? { currency: balance.currency, general: 0n, designated: 0n };
    if (balance.creditType === 'general') entry.general += BigInt(balance.balanceMinor);
    else entry.designated += BigInt(balance.balanceMinor);
    byCurrency.set(balance.currency, entry);
  }
  return [...byCurrency.values()];
}

export function OverviewPage({
  overview,
  obligationsByBeneficiary,
  obligationsLoading,
  obligationsFailed,
  creditBalances,
  creditError,
  onRetry,
  onOpenBeneficiary,
  onOpenObligation,
  onOpenPayments,
  onOpenReceipt,
  onOpenCredit,
  canViewPrimaryFinancialData,
}: OverviewPageProps) {
  const outstanding = overview.outstandingByCurrency ?? [];
  const overdueAmounts = positiveAmounts(overview.overdueByCurrency);
  const overdueCount = overview.beneficiaries.reduce((total, beneficiary) => total + (beneficiary.overdueCount ?? 0), 0);
  const paidAmounts = positiveAmounts(overview.paidByCurrency);

  const listedFees = overview.beneficiaries
    .flatMap((beneficiary) =>
      (obligationsByBeneficiary[beneficiary.beneficiaryId] ?? [])
        .filter((obligation) => isOpenObligationStatus(obligation.status) && BigInt(obligation.outstandingMinor) > 0n)
        .map((obligation) => ({ obligation, beneficiary })),
    )
    .sort(sortFees);

  const failedNames = overview.beneficiaries
    .filter((beneficiary) => obligationsFailed.includes(beneficiary.beneficiaryId))
    .map((beneficiary) => `${beneficiary.firstName} ${beneficiary.lastName}`);

  const creditGroups = creditBalances ? groupCredit(creditBalances) : [];
  const creditInUse = creditGroups.filter((group) => group.general > 0n || group.designated > 0n);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Welcome back</h1>
        <p className="inline-flex w-fit items-center gap-1.5 rounded-pill border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink-2">
          <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          {canViewPrimaryFinancialData ? 'Primary financial contact' : 'Balances and obligations access'}
        </p>
      </header>

      <section aria-labelledby="balance-heading" className="hero-gradient rounded-card border border-brand-line p-5 shadow-card sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="balance-heading" className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-2">
              Total outstanding
            </h2>
            {hasPositive(outstanding) ? (
              outstanding.length === 1 ? (
                <p className="mt-3 text-4xl font-semibold leading-none tracking-tight tabular-nums text-ink sm:text-5xl">
                  {formatAmounts(outstanding)}
                </p>
              ) : (
                <div className="mt-3 flex flex-col gap-1">
                  {outstanding.map((item) => (
                    <p key={item.currency} className="text-3xl font-semibold leading-tight tracking-tight tabular-nums text-ink sm:text-4xl">
                      {formatAmounts([item])}
                    </p>
                  ))}
                </div>
              )
            ) : (
              <p className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Nothing outstanding</p>
            )}
          </div>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control border border-brand-line bg-surface text-brand">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        <p className="mt-3 text-sm text-ink-2">
          {plural(overview.beneficiaryCount, 'beneficiary', 'beneficiaries')} in this organisation
        </p>

        {(overdueAmounts.length > 0 || overdueCount > 0) && (
          <p className="mt-4 flex items-start gap-2.5 rounded-control border border-danger-line bg-danger-soft px-3.5 py-2.5 text-sm font-semibold text-danger">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {overdueAmounts.length > 0 ? `${formatAmounts(overdueAmounts)} overdue` : 'Overdue fees'}
              {overdueCount > 0 ? ` — ${overdueCount} ${overdueCount === 1 ? 'fee needs' : 'fees need'} attention` : ''}
            </span>
          </p>
        )}

        <dl className="mt-5 flex flex-wrap items-baseline gap-x-2 border-t border-brand-line pt-4">
          <dt className="text-sm text-ink-2">Paid so far</dt>
          <dd className="text-sm font-semibold tabular-nums text-ink">
            {paidAmounts.length > 0 ? formatAmounts(paidAmounts) : 'No payments recorded yet'}
          </dd>
        </dl>
      </section>

      <section aria-labelledby="fees-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="fees-heading" className="text-lg font-semibold tracking-tight text-ink">Fees to pay</h2>
          {!obligationsLoading && listedFees.length > 0 && (
            <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
              {plural(listedFees.length, 'fee', 'fees')}
            </span>
          )}
        </div>

        {obligationsLoading ? (
          <LoadingCard label="Loading fees" rows={2} />
        ) : (
          <>
            {failedNames.length > 0 && (
              <ErrorNotice
                title="Some fees could not be loaded"
                message={`We could not load the fee list for ${failedNames.join(', ')}. The totals above still come from your organisation's records.`}
                onRetry={onRetry}
              />
            )}

            {listedFees.length === 0 && failedNames.length === 0 && (
              <EmptyState title="Nothing to pay right now" icon={<CheckCircle2 className="h-5 w-5 text-ok" />}>
                There are no outstanding fees for your beneficiaries.
              </EmptyState>
            )}

            {listedFees.length > 0 && (
              <Card className="overflow-hidden p-0">
                <ul className="flex flex-col divide-y divide-line">
                  {listedFees.map(({ obligation, beneficiary }) => {
                    const status = obligationStatusInfo(obligation.status);
                    const overdue = obligation.isOverdue || obligation.dueState === 'overdue';
                    return (
                      <li key={obligation.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-base font-semibold text-ink">{obligation.feeNameSnapshot}</p>
                            {overdue ? (
                              <Badge tone="error">Overdue</Badge>
                            ) : obligation.dueState === 'due_today' ? (
                              <Badge tone="partial">Due today</Badge>
                            ) : null}
                            {obligation.status === 'partially_paid' && <Badge tone={status.tone}>{status.label}</Badge>}
                          </div>
                          <p className="mt-1 text-sm text-ink-2">
                            <span>{beneficiary.firstName} {beneficiary.lastName}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{obligation.periodLabel}</span>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {obligation.dueDate
                                ? `${obligation.dueState === 'overdue' ? 'Was due' : 'Due'} ${formatCalendarDate(obligation.dueDate)}`
                                : dueStateLabel(obligation.dueState)}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-4 sm:justify-end sm:gap-5">
                          <p className={`text-lg font-semibold tabular-nums ${overdue ? 'text-danger' : 'text-ink'}`}>
                            {formatAmounts([{ currency: obligation.currency, amountMinor: obligation.outstandingMinor }])}
                          </p>
                          <Button
                            type="button"
                            variant={canViewPrimaryFinancialData ? 'primary' : 'secondary'}
                            onClick={() => onOpenObligation(obligation.id, beneficiary.beneficiaryId)}
                            className="min-w-20"
                          >
                            {canViewPrimaryFinancialData ? 'Pay' : 'View'}
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="beneficiaries-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="beneficiaries-heading" className="text-lg font-semibold tracking-tight text-ink">Beneficiaries</h2>
          <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
            {plural(overview.beneficiaries.length, 'beneficiary', 'beneficiaries')}
          </span>
        </div>

        {overview.beneficiaries.length === 0 ? (
          <EmptyState title="No beneficiaries yet">
            Your organisation has not linked any beneficiaries to your account.
          </EmptyState>
        ) : (
          <Card className="overflow-hidden p-0">
            <ul className="flex flex-col divide-y divide-line">
              {overview.beneficiaries.map((beneficiary) => {
                const due = positiveAmounts(beneficiary.outstandingByCurrency);
                return (
                  <li key={beneficiary.beneficiaryId}>
                    <button
                      type="button"
                      onClick={() => onOpenBeneficiary(beneficiary.beneficiaryId)}
                      className="flex w-full items-center gap-3 p-4 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none sm:p-5"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-brand-soft text-sm font-semibold text-brand-strong" aria-hidden="true">
                        {avatarInitials(beneficiary.firstName, beneficiary.lastName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-semibold text-ink">
                          {beneficiary.firstName} {beneficiary.lastName}
                        </span>
                        {beneficiary.externalReference && (
                          <span className="mt-0.5 block truncate text-sm text-ink-2">{beneficiary.externalReference}</span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {beneficiary.overdueCount > 0 && (
                          <Badge tone="error">{beneficiary.overdueCount} overdue</Badge>
                        )}
                        <span className={`text-base font-semibold tabular-nums ${due.length > 0 ? 'text-ink' : 'text-ink-3'}`}>
                          {due.length > 0 ? formatAmounts(due) : 'Settled'}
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

      {canViewPrimaryFinancialData && (
        <section aria-labelledby="recent-payments-heading" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-payments-heading" className="text-lg font-semibold tracking-tight text-ink">Recent payments</h2>
            <Button type="button" variant="secondary" onClick={onOpenPayments}>All payments</Button>
          </div>

          {overview.recentTransactions.length === 0 ? (
            <Card className="flex items-center gap-3 p-5 text-sm text-ink-2">
              <Receipt className="h-5 w-5 shrink-0 text-ink-3" aria-hidden="true" />
              No payments recorded yet.
            </Card>
          ) : (
            <Card className="overflow-hidden p-0">
              <ul className="flex flex-col divide-y divide-line">
                {overview.recentTransactions.slice(0, 5).map((tx) => {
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
                            {tx.beneficiary.firstName} {tx.beneficiary.lastName}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-ink-2">
                            {formatCalendarDate(tx.receivedAt.slice(0, 10), 'Date not recorded')} · {tx.receiptNumber ?? `Payment #${tx.id}`}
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

      <section aria-labelledby="credit-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="credit-heading" className="text-lg font-semibold tracking-tight text-ink">Advance credit</h2>
          <Button type="button" variant="secondary" onClick={onOpenCredit}>View advance credit</Button>
        </div>

        {creditError ? (
          <ErrorNotice
            title="Advance credit could not be loaded"
            message="We could not load the advance credit balances. No credit figure is shown until they load."
            onRetry={onRetry}
          />
        ) : creditBalances === null ? (
          <LoadingCard label="Loading advance credit" rows={1} />
        ) : (
          <Card className="p-5 sm:p-6">
            {creditInUse.length === 0 ? (
              <p className="text-sm text-ink-2">No advance credit yet. Advance credit can be added for a beneficiary from the Advance credit page.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {creditInUse.map((group) => (
                  <li key={group.currency} className="flex flex-col gap-1.5">
                    <p className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-3">{group.currency}</p>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                      <span className="text-ink-2">General credit</span>
                      <span className="font-semibold tabular-nums text-ink">{formatAmounts([{ currency: group.currency, amountMinor: group.general.toString() }])}</span>
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                      <span className="text-ink-2">Designated credit</span>
                      <span className="font-semibold tabular-nums text-ink">{formatAmounts([{ currency: group.currency, amountMinor: group.designated.toString() }])}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </section>
    </div>
  );
}
