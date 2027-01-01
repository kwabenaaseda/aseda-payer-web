import { useEffect, useState } from 'react';
import { formatCalendarDate } from '@/lib/format';
import { AlertTriangle, CheckCircle2, ChevronRight, ShieldCheck, Wallet } from 'lucide-react';
import type { PortalCreditBalance } from '@/lib/portal-api';
import { getPortalBeneficiary } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

type CurrencyAmount = { currency: string; amountMinor: string };

type OverviewObligation = {
  id: number;
  feeNameSnapshot: string;
  periodLabel: string;
  dueDate: string | null;
  isOverdue: boolean;
  dueState: 'overdue' | 'due_today' | 'upcoming' | 'no_due_date';
  currency: string;
  originalAmountMinor: string;
  dueMinor: string;
  paidMinor?: string;
  outstandingMinor: string;
  status: 'outstanding' | 'partially_paid' | 'settled' | 'cancelled';
};

interface OverviewPageProps {
  overview: {
    beneficiaryCount: number;
    outstandingByCurrency: CurrencyAmount[];
    overdueByCurrency: CurrencyAmount[];
    paidByCurrency: CurrencyAmount[];
    beneficiaries: Array<{
      beneficiaryId: number;
      firstName: string;
      lastName: string;
      externalReference: string | null;
      organisationId: number;
      organisationName: string;
      accessRoles: string[];
      accessProfile: 'primary_financial' | 'secondary_balance_and_obligations';
      overdueCount: number;
      outstandingByCurrency: CurrencyAmount[];
    }>;
    recentTransactions: Array<{ id: number; amountMinor: string; currency: string; method: string; status: string; receivedAt: string; receiptNumber: string | null; beneficiary: { id: number; firstName: string; lastName: string } }>;
  };
  creditBalances: PortalCreditBalance[];
  onNavigateToBeneficiary: (beneficiaryId: number) => void;
  onNavigateToPaymentReview: (obligationId: number, backBeneficiaryId: number) => void;
  canViewPrimaryFinancialData: boolean;
}

function formatCedi(amountMinor: string, currency: string = 'GHS'): string {
  const units = BigInt(amountMinor);
  const whole = units / 100n;
  const minor = units % 100n;
  const minorStr = minor.toString().padStart(2, '0');
  const wholeStr = whole.toLocaleString('en-GH');
  return `GH₵${wholeStr}.${minorStr}`;
}

function avatarInitials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
}

function creditLabel(credit: PortalCreditBalance): string {
  if (credit.feeDefinitionName) return credit.feeDefinitionName;
  if (credit.creditCategory) return credit.creditCategory.charAt(0).toUpperCase() + credit.creditCategory.slice(1);
  return credit.creditType === 'designated' ? 'Designated credit' : 'General credit';
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** Overdue first, then the soonest due date, undated last. */
function compareFees(
  a: { obligation: OverviewObligation; beneficiary: { beneficiaryId: number } },
  b: { obligation: OverviewObligation; beneficiary: { beneficiaryId: number } },
): number {
  if (a.obligation.isOverdue !== b.obligation.isOverdue) return a.obligation.isOverdue ? -1 : 1;
  const dueA = a.obligation.dueDate;
  const dueB = b.obligation.dueDate;
  if (dueA !== dueB) {
    if (!dueA) return 1;
    if (!dueB) return -1;
    return dueA < dueB ? -1 : 1;
  }
  return a.obligation.id - b.obligation.id;
}

export function OverviewPage({
  overview,
  creditBalances,
  onNavigateToBeneficiary,
  onNavigateToPaymentReview,
  canViewPrimaryFinancialData,
}: OverviewPageProps) {
  const [obligationsByBeneficiary, setObligationsByBeneficiary] = useState<Map<number, OverviewObligation[]>>(new Map());
  const [obligationsLoading, setObligationsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const promises = overview.beneficiaries.map((b) =>
      getPortalBeneficiary(b.beneficiaryId).then((detail) => {
        if (!active) return;
        setObligationsByBeneficiary((prev) => {
          const next = new Map(prev);
          next.set(b.beneficiaryId, detail.obligations.filter((o) => o.status !== 'settled' && o.status !== 'cancelled'));
          return next;
        });
      })
    );
    Promise.all(promises).finally(() => { if (active) setObligationsLoading(false); });
    return () => { active = false; };
  }, [overview]);

  const totalOutstandingMinor = overview.outstandingByCurrency.reduce((acc, cur) => acc + BigInt(cur.amountMinor), 0n);
  const totalPaidMinor = (overview.paidByCurrency ?? []).reduce((acc, cur) => acc + BigInt(cur.amountMinor), 0n);
  const totalCreditMinor = creditBalances.reduce((acc, credit) => acc + BigInt(credit.balanceMinor), 0n);

  // The overview loads credit balances for every beneficiary, so the same
  // category can appear once per child. Combine them per credit category.
  const creditByCategory = creditBalances.reduce<Map<string, { label: string; currency: string; amountMinor: bigint }>>((acc, credit) => {
    const key = `${credit.creditType}-${credit.feeDefinitionId ?? credit.creditCategory ?? 'general'}-${credit.currency}`;
    const existing = acc.get(key);
    if (existing) existing.amountMinor += BigInt(credit.balanceMinor);
    else acc.set(key, { label: creditLabel(credit), currency: credit.currency, amountMinor: BigInt(credit.balanceMinor) });
    return acc;
  }, new Map());
  const creditWithFunds = [...creditByCategory.values()].filter((credit) => credit.amountMinor > 0n);

  const listedFees = overview.beneficiaries
    .flatMap((beneficiary) =>
      (obligationsByBeneficiary.get(beneficiary.beneficiaryId) ?? []).map((obligation) => ({ obligation, beneficiary })),
    )
    .sort(compareFees);

  const overdueFees = listedFees.filter((fee) => fee.obligation.isOverdue);
  const overdueMinor = overdueFees.reduce((acc, fee) => acc + BigInt(fee.obligation.outstandingMinor), 0n);

  const balanceSummary = obligationsLoading
    ? 'Checking your fees…'
    : listedFees.length === 0
      ? 'Nothing to pay right now.'
      : `${plural(listedFees.length, 'fee', 'fees')} to pay across ${plural(overview.beneficiaries.length, 'child', 'children')}`;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Welcome back</h1>
        {canViewPrimaryFinancialData && (
          <p className="inline-flex w-fit items-center gap-1.5 rounded-pill border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink-2">
            <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            Primary financial contact
          </p>
        )}
      </header>

      <section aria-labelledby="balance-heading" className="hero-gradient rounded-card border border-brand-line p-5 shadow-card sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="balance-heading" className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-2">
              Total outstanding
            </h2>
            <p className="mt-3 text-4xl font-semibold leading-none tracking-tight tabular-nums text-ink sm:text-5xl">
              {formatCedi(totalOutstandingMinor.toString(), 'GHS')}
            </p>
          </div>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control border border-brand-line bg-surface text-brand">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        <p className="mt-3 text-sm text-ink-2">{balanceSummary}</p>

        {!obligationsLoading && overdueFees.length > 0 && (
          <p className="mt-4 flex items-center gap-2.5 rounded-control border border-danger-line bg-danger-soft px-3.5 py-2.5 text-sm font-semibold text-danger">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{`${formatCedi(overdueMinor.toString(), 'GHS')} overdue — ${plural(overdueFees.length, 'fee needs', 'fees need')} attention first`}</span>
          </p>
        )}

        <dl className="mt-5 flex flex-wrap items-baseline gap-x-2 border-t border-brand-line pt-4">
          <dt className="text-sm text-ink-2">Paid so far</dt>
          <dd className="text-sm font-semibold tabular-nums text-ink">{formatCedi(totalPaidMinor.toString(), 'GHS')}</dd>
        </dl>
      </section>

      <section aria-labelledby="fees-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="fees-heading" className="text-lg font-semibold tracking-tight text-ink">Fees to pay</h2>
          {!obligationsLoading && (
            <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
              {plural(listedFees.length, 'fee', 'fees')}
            </span>
          )}
        </div>

        {obligationsLoading ? (
          <Card className="p-8 text-center text-sm text-ink-2">Loading fees…</Card>
        ) : listedFees.length === 0 ? (
          <Card className="flex flex-col items-center gap-1.5 p-8 text-center">
            <CheckCircle2 className="h-6 w-6 text-ok" aria-hidden="true" />
            <p className="text-base font-semibold text-ink">Nothing to pay</p>
            <p className="text-sm text-ink-2">You have no outstanding fees right now.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <ul className="flex flex-col divide-y divide-line">
              {listedFees.map(({ obligation, beneficiary }) => (
                <li key={obligation.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold text-ink">{obligation.feeNameSnapshot}</p>
                      {obligation.isOverdue && <Badge tone="error">Overdue</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-ink-2">
                      <span>{beneficiary.firstName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{obligation.dueDate ? `Due ${formatCalendarDate(obligation.dueDate)}` : 'No due date'}</span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end sm:gap-5">
                    <p className={`text-lg font-semibold tabular-nums ${obligation.isOverdue ? 'text-danger' : 'text-ink'}`}>
                      {formatCedi(obligation.outstandingMinor, obligation.currency)}
                    </p>
                    <Button
                      type="button"
                      onClick={() => onNavigateToPaymentReview(obligation.id, beneficiary.beneficiaryId)}
                      className="min-w-24"
                    >
                      Pay
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <section aria-labelledby="beneficiaries-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="beneficiaries-heading" className="text-lg font-semibold tracking-tight text-ink">Beneficiaries</h2>
          <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
            {plural(overview.beneficiaries.length, 'child', 'children')}
          </span>
        </div>

        {overview.beneficiaries.length === 0 ? (
          <Card className="p-8 text-center text-sm text-ink-2">No beneficiaries found.</Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <ul className="flex flex-col divide-y divide-line">
              {overview.beneficiaries.map((beneficiary) => {
                const beneficiaryOutstanding = beneficiary.outstandingByCurrency.reduce(
                  (acc, cur) => acc + BigInt(cur.amountMinor), 0n
                );
                return (
                  <li key={beneficiary.beneficiaryId}>
                    <button
                      type="button"
                      onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)}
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
                        <span className={`text-base font-semibold tabular-nums ${beneficiaryOutstanding > 0n ? 'text-ink' : 'text-ink-3'}`}>
                          {beneficiaryOutstanding > 0n ? formatCedi(beneficiaryOutstanding.toString(), 'GHS') : 'Settled'}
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

      <section aria-labelledby="credit-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="credit-heading" className="text-lg font-semibold tracking-tight text-ink">Advance credit</h2>
          {creditWithFunds.length > 0 && (
            <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
              {plural(creditWithFunds.length, 'balance', 'balances')}
            </span>
          )}
        </div>

        <Card className="p-5 sm:p-6">
          <p className="text-sm text-ink-2">Available to apply to future fees</p>
          <p className={`mt-1 text-2xl font-semibold tabular-nums ${totalCreditMinor > 0n ? 'text-ink' : 'text-ink-3'}`}>
            {formatCedi(totalCreditMinor.toString(), 'GHS')}
          </p>

          {creditWithFunds.length > 0 && (
            <ul className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
              {creditWithFunds.map((credit) => (
                <li key={credit.label} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-ink-2">{credit.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">
                    {formatCedi(credit.amountMinor.toString(), credit.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
