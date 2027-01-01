'use client';

import { ArrowLeft, ChevronRight } from 'lucide-react';
import { formatCalendarDate } from '@/lib/format';
import type { PortalCreditBalance } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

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
  creditBalances: PortalCreditBalance[];
  outstandingByCurrency: { currency: string; amountMinor: string }[];
  obligations: Array<{
    id: number;
    feeNameSnapshot: string;
    periodLabel: string;
    dueDate: string | null;
    currency: string;
    originalAmountMinor: string;
    dueMinor: string;
    paidMinor?: string;
    outstandingMinor: string;
    status: string;
    isOverdue: boolean;
  }>;
  onBack: () => void;
  onNavigateToPaymentReview: (obligationId: number) => void;
  onViewCreditHistory: () => void;
  onViewAdvanceCredits: () => void;
  canViewPrimaryFinancialData: boolean;
};

function formatCedi(amountMinor: string, currency: string = 'GHS'): string {
  const units = BigInt(amountMinor);
  const whole = units / 100n;
  const minor = units % 100n;
  const minorStr = minor.toString().padStart(2, '0');
  const wholeStr = whole.toLocaleString('en-GH');
  return `GH₵${wholeStr}.${minorStr}`;
}

function obligationStatusLabel(status: string): string {
  switch (status) {
    case 'partially_paid':
      return 'Partially Paid';
    case 'settled':
      return 'Settled';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Outstanding';
  }
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function countLabel(count: number): string {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

export function BeneficiaryDetailsPage({
  beneficiary,
  creditBalances,
  outstandingByCurrency,
  obligations,
  onBack,
  onNavigateToPaymentReview,
  onViewCreditHistory,
  onViewAdvanceCredits,
  canViewPrimaryFinancialData,
}: BeneficiaryDetailsProps) {
  const totalOutstanding = outstandingByCurrency.reduce((s, c) => s + BigInt(c.amountMinor), 0n).toString();
  const totalCreditMinor = creditBalances.reduce((s, c) => s + BigInt(c.balanceMinor), 0n);
  const creditCurrency = creditBalances[0]?.currency ?? 'GHS';
  const currency = outstandingByCurrency[0]?.currency ?? 'GHS';

  const outstandingObligations = obligations.filter((o) => BigInt(o.outstandingMinor) > 0n);
  const settledObligations = obligations.filter((o) => BigInt(o.outstandingMinor) === 0n);

  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Beneficiaries
      </button>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-3.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-pill bg-brand-soft text-base font-semibold text-brand-strong" aria-hidden="true">
                {initials(`${beneficiary.firstName} ${beneficiary.lastName}`)}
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
                  {formatCedi(totalOutstanding, currency)}
                </dd>
              </div>
              <div className="rounded-control bg-surface-2 px-4 py-3.5">
                <dt className="text-sm text-ink-2">Available advance credit</dt>
                <dd className={`mt-1 text-lg font-semibold tabular-nums ${totalCreditMinor > 0n ? 'text-ok' : 'text-ink-3'}`}>
                  {formatCedi(totalCreditMinor.toString(), creditCurrency)}
                </dd>
              </div>
            </dl>
          </Card>

          {canViewPrimaryFinancialData && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onViewAdvanceCredits}
                className="flex w-full items-center justify-between gap-3 rounded-control border border-line bg-surface px-4 py-3 text-left text-sm font-semibold text-ink transition-colors duration-150 hover:border-brand-line hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <span>Advance Credit &amp; Balances</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onViewCreditHistory}
                className="flex w-full items-center justify-between gap-3 rounded-control border border-line bg-surface px-4 py-3 text-left text-sm font-semibold text-ink transition-colors duration-150 hover:border-brand-line hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <span>View credit history</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
              </button>
            </div>
          )}
        </aside>

        <div className="flex flex-col gap-8">
          {outstandingObligations.length > 0 && (
            <section aria-labelledby="outstanding-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="outstanding-heading" className="text-base font-semibold tracking-tight text-ink">
                  Outstanding &amp; partial
                </h2>
                <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
                  {countLabel(outstandingObligations.length)}
                </span>
              </div>

              <Card className="overflow-hidden p-0">
                <ul className="flex flex-col divide-y divide-line">
                  {outstandingObligations.map((ob) => {
                    const paidMinor = BigInt(ob.paidMinor || '0');
                    const originalMinor = BigInt(ob.originalAmountMinor);
                    const remainingMinor = originalMinor - paidMinor;
                    return (
                      <li key={ob.id} className="flex flex-col gap-4 p-4 sm:p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-semibold text-ink">{ob.feeNameSnapshot}</h3>
                              {ob.isOverdue && <Badge tone="error">Overdue</Badge>}
                            </div>
                            <p className="mt-1 text-sm text-ink-2">
                              {`Due ${ob.dueDate ? formatCalendarDate(ob.dueDate) : 'No due date'} · ${obligationStatusLabel(ob.status)}`}
                            </p>
                          </div>
                          <p className="shrink-0 text-lg font-semibold tabular-nums text-ink">
                            {formatCedi(ob.outstandingMinor, ob.currency)}
                          </p>
                        </div>

                        {canViewPrimaryFinancialData && (
                          <dl className="flex flex-col gap-1.5 rounded-control bg-surface-2 px-4 py-3.5 sm:grid sm:grid-cols-3 sm:gap-3">
                            <div className="flex items-baseline justify-between gap-3 sm:block">
                              <dt className="text-sm text-ink-2 sm:text-xs">Original</dt>
                              <dd className="text-sm font-semibold tabular-nums text-ink sm:mt-0.5">
                                {formatCedi(ob.originalAmountMinor, ob.currency)}
                              </dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-3 sm:block">
                              <dt className="text-sm text-ink-2 sm:text-xs">Paid</dt>
                              <dd className="text-sm font-semibold tabular-nums text-ok sm:mt-0.5">
                                {formatCedi(paidMinor.toString(), ob.currency)}
                              </dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-3 sm:block">
                              <dt className="text-sm text-ink-2 sm:text-xs">Remaining</dt>
                              <dd className="text-sm font-semibold tabular-nums text-brand-strong sm:mt-0.5">
                                {formatCedi(remainingMinor.toString(), ob.currency)}
                              </dd>
                            </div>
                          </dl>
                        )}

                        <div className="flex items-center justify-end gap-2.5">
                          <Button type="button" variant="secondary" onClick={() => void onNavigateToPaymentReview(ob.id)}>
                            Details
                          </Button>
                          <Button type="button" onClick={() => void onNavigateToPaymentReview(ob.id)} className="min-w-24">
                            Pay
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          )}

          {settledObligations.length > 0 && (
            <section aria-labelledby="settled-obligations-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="settled-obligations-heading" className="text-base font-semibold tracking-tight text-ink">
                  Settled &amp; cancelled
                </h2>
                <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
                  {countLabel(settledObligations.length)}
                </span>
              </div>

              <Card className="overflow-hidden p-0">
                <ul className="flex flex-col divide-y divide-line">
                  {settledObligations.map((ob) => (
                    <li key={ob.id} className="flex items-center justify-between gap-4 p-4 sm:p-5">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-ink">{ob.feeNameSnapshot}</h3>
                        <p className="mt-0.5 text-sm tabular-nums text-ink-2">
                          {formatCedi(ob.paidMinor || '0', ob.currency)} paid · {obligationStatusLabel(ob.status)}
                        </p>
                      </div>
                      <Badge tone="settled">{obligationStatusLabel(ob.status)}</Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          )}

          {obligations.length === 0 && (
            <Card className="p-8 text-center text-sm text-ink-2">No obligations recorded.</Card>
          )}
        </div>
      </div>
    </div>
  );
}
