'use client';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, CreditCard } from 'lucide-react';
import { formatCalendarDate } from '@/lib/format';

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
  beneficiaryId,
  onBack,
  onNavigateToPaymentReview,
  canViewPrimaryFinancialData,
}: ObligationDetailsProps) {
  const originalMinor = BigInt(obligation.originalAmountMinor);
  const paidMinor = obligation.paidMinor ? BigInt(obligation.paidMinor) : 0n;
  const outstandingMinor = BigInt(obligation.outstandingMinor);
  const currency = obligation.currency;

  return (
    <div className="space-y-10">
      {/* Back Navigation */}
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 font-label-lg text-label-lg text-primary hover:text-primary-container transition-colors duration-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {obligation.beneficiary.firstName} {obligation.beneficiary.lastName}
        </button>
      </div>

      {/* Page Header */}
      <section className="mb-8">
<div className="flex flex-wrap items-center gap-3 mb-2">
  <h1 className="font-headline-md text-headline-md text-on-surface">
    {obligation.feeNameSnapshot}
  </h1>
</div>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">
          {obligation.beneficiary.firstName} {obligation.beneficiary.lastName} · {obligation.periodLabel} · {formatCalendarDate(obligation.dueDate)}
        </p>
      </section>

      {/* Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Financial Breakdown & Primary Action */}
        <section className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl p-6 overflow-hidden">
<h2 className="font-label-md text-label-md text-on-surface tracking-wider mb-5">Financial Breakdown</h2>

<div className="divide-y divide-outline-variant">
            <div className="flex items-center justify-between py-3.5">
              <span className="font-body-md text-body-md text-on-surface-variant">Original</span>
              <span className="font-title-lg text-title-lg text-on-surface tabular-nums">{formatCedi(originalMinor.toString(), currency)}</span>
            </div>
            <div className="flex items-center justify-between py-3.5">
              <span className="font-body-md text-body-md text-on-surface-variant">Paid</span>
              <span className="font-title-lg text-title-lg text-on-surface tabular-nums">{formatCedi(paidMinor.toString(), currency)}</span>
            </div>
            <div className="flex items-center justify-between pt-4 pb-1">
              <span className="font-title-lg text-title-lg text-primary">Remaining</span>
              <span className="font-headline-sm text-headline-sm text-primary tabular-nums">{formatCedi(outstandingMinor.toString(), currency)}</span>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="amount-to-pay" className="font-label-md text-label-md text-on-surface">
                Amount to Pay ({currency})
              </label>
              <input
                id="amount-to-pay"
                type="number"
                min="0.01"
                step="0.01"
                defaultValue={formatCedi(outstandingMinor.toString(), currency).replace(/^GH₵\s*/, '')}
                className="w-full h-11 px-3.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[14px] font-bold tabular-nums focus:outline-none focus:ring-2 focus-ring-primary focus:border-primary"
              />
            </div>
            <label className="flex items-center gap-3 p-3 rounded-lg border border-outline-variant bg-surface-container-low cursor-pointer">
              <input
                id="apply-advance-credit"
                type="checkbox"
                className="w-4 h-4 rounded border outline-variant text-primary focus:ring-primary"
              />
              <span className="font-body-md text-body-md text-on-surface">Apply Available Advance Credit</span>
            </label>
            <div className="mt-6 pt-2">
              <button
                type="button"
                onClick={onNavigateToPaymentReview}
                disabled={!canViewPrimaryFinancialData || outstandingMinor === 0n}
                className={`w-full h-11 px-6 rounded-lg text-[16px] font-bold text-on-primary transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 active:scale-95 ${
                  canViewPrimaryFinancialData && outstandingMinor > 0n
                    ? 'bg-primary-container hover:bg-primary'
                    : 'bg-surface-container-low text-on-surface-variant cursor-not-allowed border border-outline-variant'
                }`}
              >
                {canViewPrimaryFinancialData && outstandingMinor > 0n ? `Pay ${formatCedi(outstandingMinor.toString(), currency)}` : 'Pay'}
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Allocations & Payments */}
        <section className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-6 overflow-hidden">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-label-md text-label-md text-on-surface-variant tracking-wider uppercase mb-4">Allocations & Payments</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant font-label-sm text-label-sm">
              (0)
            </span>
          </div>
          <div className="divide-y divide-outline-variant">
            <div className="py-4">
              <p className="font-body-md text-body-md text-on-surface-variant">No payment allocations recorded yet.</p>
            </div>
          </div>
        </section>
      </div>

      {/* Receipt & Allocation Status */}
      {canViewPrimaryFinancialData && (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 overflow-hidden">
          <h2 className="font-label-md text-label-md text-on-surface-variant tracking-wider uppercase mb-4">Receipt & Allocation Status</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-surface-container-low rounded-lg p-4 flex items-center justify-between gap-3">
              <span className="font-body-md text-body-md text-on-surface-variant">Payment Status</span>
              <span className={`font-body-md text-body-md tabular-nums ${obligation.paymentStatus === 'confirmed' ? 'text-emerald-700' : 'text-on-surface-variant'}`}>
                {obligation.paymentStatus ?? 'Not confirmed'}
              </span>
            </div>
            <div className="bg-surface-container-low rounded-lg p-4 flex items-center justify-between gap-3">
              <span className="font-body-md text-body-md text-on-surface-variant">Allocation Status</span>
              <span className={`font-body-md text-body-md tabular-nums ${obligation.allocationStatus === 'completed' ? 'text-emerald-700' : obligation.allocationStatus === 'failed' ? 'text-error' : obligation.allocationStatus === 'pending' ? 'text-on-surface-variant' : 'text-on-surface-variant'}`}>
                {obligation.allocationStatus ?? 'none'}
              </span>
            </div>
            {obligation.creditAppliedMinor && BigInt(obligation.creditAppliedMinor) > 0n && (
              <div className="bg-surface-container-low rounded-lg p-4 flex items-center justify-between gap-3">
                <span className="font-body-md text-body-md text-on-surface-variant">Credit Applied</span>
                <span className="font-body-md text-body-md tabular-nums text-tertiary">
                  {formatCedi(obligation.creditAppliedMinor, currency)}
                </span>
              </div>
            )}
            {obligation.payerContributionMinor && (
              <div className="bg-surface-container-low rounded-lg p-4 flex items-center justify-between gap-3">
                <span className="font-body-md text-body-md text-on-surface-variant">Payer Contribution</span>
                <span className="font-body-md text-body-md tabular-nums">
                  {formatCedi(obligation.payerContributionMinor, currency)}
                </span>
              </div>
            )}
            {obligation.outstandingBalanceMinor && BigInt(obligation.outstandingBalanceMinor) > 0n && (
              <div className="bg-surface-container-low rounded-lg p-4 flex items-center justify-between gap-3">
                <span className="font-body-md text-body-md text-on-surface-variant">Outstanding Balance</span>
                <span className={`font-body-md text-body-md tabular-nums ${BigInt(obligation.outstandingBalanceMinor) > 0n ? 'text-error' : 'text-tertiary'}`}>
                  {formatCedi(obligation.outstandingBalanceMinor, currency)}
                </span>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
