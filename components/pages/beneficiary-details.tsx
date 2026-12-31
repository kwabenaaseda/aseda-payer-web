'use client';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft } from 'lucide-react';
import type { PortalBeneficiaryDetail, PortalCreditBalance } from '@/lib/portal-api';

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
  const creditBalance = creditBalances.find((c) => BigInt(c.balanceMinor) > 0n);
  const currency = outstandingByCurrency[0]?.currency ?? 'GHS';

  const outstandingObligations = obligations.filter((o) => BigInt(o.outstandingMinor) > 0n);
  const settledObligations = obligations.filter((o) => BigInt(o.outstandingMinor) === 0n);

  return (
    <div className="space-y-10">
      {/* Back Link */}
      <div className="mb-6">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 font-label-lg text-label-lg text-primary hover:text-primary-container transition-colors duration-200">
          <ArrowLeft className="h-3.5 w-3.5" /> Beneficiaries
        </button>
      </div>

      {/* Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Beneficiary Profile */}
        <aside className="lg:col-span-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 overflow-hidden">
            {/* Avatar & Identity */}
            <div className="flex flex-col items-start gap-4 pb-6 border-b border-outline-variant">
              <div className="w-14 h-14 rounded-full bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center font-headline-md text-headline-md">
                {initials(`${beneficiary.firstName} ${beneficiary.lastName}`)}
              </div>
              <div>
                <h1 className="font-headline-md text-headline-md text-on-surface">
                  {beneficiary.firstName} {beneficiary.lastName}
                </h1>
                <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                  {beneficiary.organisationName} · {beneficiary.externalReference ?? 'BEN'}
                </p>
              </div>
            </div>

            {/* Financial Summary */}
            <div className="pt-6 space-y-4">
              <div className="p-4 rounded-lg bg-surface-container-low">
                <p className="font-label-md text-label-md text-on-surface-variant">Outstanding</p>
                <p className="font-headline-lg text-headline-lg text-primary tabular-nums mt-1">
                  {formatCedi(totalOutstanding, currency)}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-surface-container-low">
                <p className="font-label-md text-label-md text-on-surface-variant">Total Paid</p>
                <p className="font-headline-sm text-headline-sm text-on-surface tabular-nums mt-1">
                  GH₵0.00
                </p>
              </div>
              <div className="p-4 rounded-lg bg-surface-container-low">
                <p className="font-label-md text-label-md text-on-surface-variant">Available Advance Credit</p>
                <p className={`font-headline-sm text-headline-sm tabular-nums mt-1 ${creditBalance ? 'text-tertiary' : 'text-on-surface-variant'}`}>
                  {creditBalance ? formatCedi(creditBalance.balanceMinor, creditBalance.currency) : 'GH₵0.00'}
                </p>
              </div>
            </div>

            {canViewPrimaryFinancialData && (
              <button
                type="button"
                onClick={onViewAdvanceCredits}
                className="flex items-center justify-between w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container hover:border-primary transition-colors"
              >
                <span>Advance Credit &amp; Balances</span>
              </button>
            )}
            {canViewPrimaryFinancialData && (
              <button
                type="button"
                onClick={onViewCreditHistory}
                className="flex items-center justify-between w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm font-semibold text-on-surface hover:bg-surface-container hover:border-primary transition-colors"
              >
                <span>View credit history</span>
              </button>
            )}
          </div>
        </aside>

        {/* Right Column: Categorized Obligations */}
        <section className="lg:col-span-8 space-y-10">
          {outstandingObligations.length > 0 && (
            <div>
              <h2 className="font-label-md text-label-md text-on-surface-variant tracking-wider mb-4">
                OUTSTANDING & PARTIAL ({outstandingObligations.length})
              </h2>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 overflow-hidden">
                {outstandingObligations.map((ob) => {
                  const paidMinor = BigInt(ob.paidMinor || '0');
                  const originalMinor = BigInt(ob.originalAmountMinor);
                  const outstandingMinor = BigInt(ob.outstandingMinor);
                  const remainingMinor = originalMinor - paidMinor;
                  return (
                    <div
                      key={ob.id}
                      className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-outline-variant last:border-0 last:pb-0"
                    >
                        <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-title-lg text-title-lg text-on-surface">{ob.feeNameSnapshot}</h3>
                        </div>
                        <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                          Due {ob.dueDate ? ob.dueDate : '—'} · {obligationStatusLabel(ob.status)}
                        </p>
                        </div>

                      {/* Financial Breakdown (primary financial contacts only) */}
                      {canViewPrimaryFinancialData && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-5 border-b border-outline-variant">
                          <div className="p-3 rounded-lg bg-surface-container-low">
                            <p className="font-label-md text-label-md text-on-surface-variant">Original</p>
                            <p className="font-title-lg text-title-lg text-on-surface tabular-nums mt-1">
                              {formatCedi(ob.originalAmountMinor, ob.currency)}
                            </p>
                          </div>
                          <div className="p-3 rounded-lg bg-surface-container-low">
                            <p className="font-label-md text-label-md text-on-surface-variant">Paid</p>
                            <p className="font-title-lg text-title-lg text-tertiary tabular-nums mt-1">
                              {formatCedi(paidMinor.toString(), ob.currency)}
                            </p>
                          </div>
                          <div className="p-3 rounded-lg bg-surface-container-low">
                            <p className="font-label-md text-label-md text-on-surface-variant">Remaining</p>
                            <p className="font-title-lg text-title-lg text-primary tabular-nums mt-1">
                              {formatCedi(remainingMinor.toString(), ob.currency)}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-3 pt-5">
                        <button
                          type="button"
                          onClick={() => void onNavigateToPaymentReview(ob.id)}
                          className="px-5 h-11 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface font-label-lg text-label-lg hover:bg-surface-container-low transition-colors duration-200 active:scale-95"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => void onNavigateToPaymentReview(ob.id)}
                          className="px-6 h-11 rounded-lg bg-primary-container text-on-primary font-label-lg text-label-lg hover:bg-primary transition-colors duration-200 active:scale-95 focus:outline-none focus:ring-2 focus:ring-primary-container focus:ring-offset-2"
                        >
                          Pay
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(settledObligations.length > 0) && (
            <div>
              <h2 className="font-label-md text-label-md text-on-surface-variant tracking-wider mb-4">
                SETTLED & CANCELLED ({settledObligations.length})
              </h2>
              <div className="space-y-4">
                {settledObligations.map((ob) => (
                  <div key={ob.id} className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 overflow-hidden flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <h3 className="font-title-lg text-title-lg text-on-surface">{ob.feeNameSnapshot}</h3>
                      <p className="font-body-md text-body-md text-on-surface-variant tabular-nums mt-0.5">
                        {formatCedi(ob.paidMinor || '0', ob.currency)} paid · Settled
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center px-3 py-1 rounded-full font-label-sm text-label-sm bg-tertiary-fixed text-on-tertiary-fixed-variant">
                        Settled
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {obligations.length === 0 && (
            <Card className="p-8 text-center border border-outline-variant rounded-xl bg-surface-container-lowest">
              <p className="text-sm text-on-surface-variant">No obligations recorded.</p>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
