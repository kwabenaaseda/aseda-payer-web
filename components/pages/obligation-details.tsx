'use client';

import { ArrowLeft } from 'lucide-react';
import { formatCalendarDate } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

type ObligationDetailsProps = {
  obligation: {
    id: number;
    feeNameSnapshot: string;
    periodLabel: string;
    dueDate: string | null;
    currency: string;
    outstandingMinor: string;
    status: string;
    isOverdue: boolean;
    originalAmountMinor: string;
    dueMinor: string;
    paidMinor?: string;
    beneficiary: { id: number; firstName: string; lastName: string };
    organisationName: string;
    accessProfile: string;
    allocationStatus?: 'none' | 'pending' | 'completed' | 'failed';
    paymentStatus?: string;
    creditAppliedMinor?: string;
    newMoneyPrincipalMinor?: string;
    payerContributionMinor?: string | null;
    totalChargedMinor?: string;
    allocatedAmountMinor?: string;
    outstandingBalanceMinor?: string;
    paymentReference?: string | null;
    receiptNumber?: string | null;
  };
  beneficiaryId: number;
  onBack: () => void;
  onNavigateToPaymentReview: () => void;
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

export function ObligationDetailsPage({
  obligation,
  onBack,
  onNavigateToPaymentReview,
  canViewPrimaryFinancialData,
}: ObligationDetailsProps) {
  const originalMinor = BigInt(obligation.originalAmountMinor);
  const paidMinor = obligation.paidMinor ? BigInt(obligation.paidMinor) : 0n;
  const outstandingMinor = BigInt(obligation.outstandingMinor);
  const currency = obligation.currency;
  const canPay = canViewPrimaryFinancialData && outstandingMinor > 0n;

  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {obligation.beneficiary.firstName} {obligation.beneficiary.lastName}
      </button>

      <header className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{obligation.feeNameSnapshot}</h1>
          {obligation.isOverdue && <Badge tone="error">Overdue</Badge>}
        </div>
        <p className="text-sm text-ink-2 sm:text-base">
          {obligation.beneficiary.firstName} {obligation.beneficiary.lastName} · {obligation.periodLabel} · {formatCalendarDate(obligation.dueDate)}
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Financial Breakdown</h2>

          <dl className="mt-4 flex flex-col divide-y divide-line">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Original</dt>
              <dd className="text-base font-semibold tabular-nums text-ink">{formatCedi(originalMinor.toString(), currency)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Paid</dt>
              <dd className="text-base font-semibold tabular-nums text-ink">{formatCedi(paidMinor.toString(), currency)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 pt-3.5">
              <dt className="text-base font-semibold text-ink">Remaining</dt>
              <dd className="text-xl font-semibold tabular-nums text-brand-strong">{formatCedi(outstandingMinor.toString(), currency)}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-4 border-t border-line pt-6">
            <div className="flex flex-col gap-2">
              <label htmlFor="amount-to-pay" className="text-sm font-semibold text-ink">
                Amount to Pay ({currency})
              </label>
              <input
                id="amount-to-pay"
                type="number"
                min="0.01"
                step="0.01"
                defaultValue={formatCedi(outstandingMinor.toString(), currency).replace(/^GH₵\s*/, '')}
                className="h-12 w-full rounded-control border border-line-2 bg-surface px-3.5 text-base font-semibold tabular-nums text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-control border border-line bg-surface-2 px-4 py-3">
              <input
                id="apply-advance-credit"
                type="checkbox"
                className="h-4 w-4 rounded border-line-2 accent-[var(--brand-strong)]"
              />
              <span className="text-sm text-ink">Apply Available Advance Credit</span>
            </label>

            <button
              type="button"
              onClick={onNavigateToPaymentReview}
              disabled={!canPay}
              className={`inline-flex min-h-12 w-full items-center justify-center rounded-control px-6 text-base font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
                canPay
                  ? 'bg-brand-strong text-on-brand hover:bg-brand-strong-hover'
                  : 'cursor-not-allowed border border-line bg-surface-2 text-ink-3'
              }`}
            >
              {canPay ? `Pay ${formatCedi(outstandingMinor.toString(), currency)}` : 'Pay'}
            </button>
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Allocations &amp; Payments</h2>
            <p className="mt-4 text-sm text-ink-2">No payment allocations recorded yet.</p>
          </Card>

          {canViewPrimaryFinancialData && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Receipt &amp; Allocation Status</h2>
              <dl className="mt-4 flex flex-col divide-y divide-line">
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-sm text-ink-2">Payment Status</dt>
                  <dd className={`text-sm font-semibold ${obligation.paymentStatus === 'confirmed' ? 'text-ok' : 'text-ink-2'}`}>
                    {obligation.paymentStatus ?? 'Not confirmed'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-sm text-ink-2">Allocation Status</dt>
                  <dd className={`text-sm font-semibold ${
                    obligation.allocationStatus === 'completed'
                      ? 'text-ok'
                      : obligation.allocationStatus === 'failed'
                        ? 'text-danger'
                        : 'text-ink-2'
                  }`}>
                    {obligation.allocationStatus ?? 'none'}
                  </dd>
                </div>
                {obligation.creditAppliedMinor && BigInt(obligation.creditAppliedMinor) > 0n && (
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-sm text-ink-2">Credit Applied</dt>
                    <dd className="text-sm font-semibold tabular-nums text-ok">
                      {formatCedi(obligation.creditAppliedMinor, currency)}
                    </dd>
                  </div>
                )}
                {obligation.payerContributionMinor && (
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-sm text-ink-2">Payer Contribution</dt>
                    <dd className="text-sm font-semibold tabular-nums text-ink">
                      {formatCedi(obligation.payerContributionMinor, currency)}
                    </dd>
                  </div>
                )}
                {obligation.outstandingBalanceMinor && BigInt(obligation.outstandingBalanceMinor) > 0n && (
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-sm text-ink-2">Outstanding Balance</dt>
                    <dd className="text-sm font-semibold tabular-nums text-danger">
                      {formatCedi(obligation.outstandingBalanceMinor, currency)}
                    </dd>
                  </div>
                )}
              </dl>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
