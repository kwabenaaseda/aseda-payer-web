import { useEffect, useState } from 'react';
import { formatCalendarDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Wallet, CheckCircle2 } from 'lucide-react';
import type { PortalCreditBalance } from '@/lib/portal-api';
import { getPortalBeneficiary } from '@/lib/portal-api';

type CurrencyAmount = { currency: string; amountMinor: string };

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
  return `${firstName[0]}${lastName[0]}`.toUpperCase();
}

export function OverviewPage({
  overview,
  creditBalances,
  onNavigateToBeneficiary,
  onNavigateToPaymentReview,
  canViewPrimaryFinancialData,
}: OverviewPageProps) {
  const [obligationsByBeneficiary, setObligationsByBeneficiary] = useState<Map<number, Array<{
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
  }>>>(new Map());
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
  const totalOverdueMinor = overview.overdueByCurrency.reduce((acc, cur) => acc + BigInt(cur.amountMinor), 0n);
  const totalPaidMinor = (overview.paidByCurrency ?? []).reduce((acc, cur) => acc + BigInt(cur.amountMinor), 0n);
  const totalCreditMinor = creditBalances.reduce((acc, credit) => acc + BigInt(credit.balanceMinor), 0n);

  const overdueCount = overview.beneficiaries.reduce((acc, b) => acc + b.overdueCount, 0);
  const outstandingCount = overview.beneficiaries.reduce((acc, b) => acc + (b.outstandingByCurrency.length > 0 ? 1 : 0), 0);

  return (
    <section className="space-y-space-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-space-xl">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-headline-lg text-headline-lg text-on-surface">Good morning</h1>
          {canViewPrimaryFinancialData && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant font-label-md text-label-md">
              <CheckCircle2 className="h-4 w-4" />
              Primary Financial Contact
            </span>
          )}
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant">Academic Year 2025/2026 · Term 2</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-desktop items-start">
        {/* Left Column: Hero Balance + Beneficiaries */}
        <div className="lg:col-span-4 flex flex-col gap-space-lg">
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg overflow-hidden">
            <div className="flex items-center justify-between mb-space-sm">
              <span className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider">Total Outstanding</span>
              <Wallet className="text-[20px] text-on-surface-variant" />
            </div>
            <div className="font-display-lg text-display-lg text-on-surface tabular-nums mb-space-lg">
              {formatCedi(totalOutstandingMinor.toString(), 'GHS')}
            </div>
            <div className="grid grid-cols-2 gap-space-md pt-space-md border-t border-outline-variant">
              <div className="bg-surface-container-low rounded-lg p-3">
                <span className="block font-body-sm text-body-sm text-on-surface-variant mb-1">Paid this term</span>
                <span className="font-title-lg text-title-lg text-tertiary tabular-nums">{formatCedi(totalPaidMinor.toString(), 'GHS')}</span>
              </div>
              <div className="bg-surface-container-low rounded-lg p-3">
                <span className="block font-body-sm text-body-sm text-on-surface-variant mb-1">Overdue</span>
                <span className="font-title-lg text-title-lg text-error tabular-nums">{formatCedi(totalOverdueMinor.toString(), 'GHS')}</span>
              </div>
              <div className="col-span-2 bg-surface-container-low rounded-lg p-3 flex items-center justify-between">
                <span className="font-body-sm text-body-sm text-on-surface-variant">Available Advance Credit</span>
                <span className="font-title-lg text-title-lg tabular-nums" style={{ color: '#059669' }}>{formatCedi(totalCreditMinor.toString(), 'GHS')}</span>
              </div>
            </div>
          </section>

          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg overflow-hidden">
            <div className="flex items-center justify-between mb-space-md">
              <h2 className="font-title-lg text-title-lg text-on-surface">Beneficiaries</h2>
            </div>
            <div className="divide-y divide-outline-variant">
              {overview.beneficiaries.map((beneficiary) => {
                const beneficiaryOutstanding = beneficiary.outstandingByCurrency.reduce(
                  (acc, cur) => acc + BigInt(cur.amountMinor), 0n
                );
                const obligations = obligationsByBeneficiary.get(beneficiary.beneficiaryId) ?? [];
                const overdue = obligations.some((o) => o.isOverdue);
                return (
                  <div
                    key={beneficiary.beneficiaryId}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 cursor-pointer"
                    onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center font-label-lg text-label-lg shrink-0">
                        {avatarInitials(beneficiary.firstName, beneficiary.lastName)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-title-md text-title-md text-on-surface truncate">
                          {beneficiary.firstName} {beneficiary.lastName}
                        </p>
                        <p className="font-body-sm text-body-sm text-on-surface-variant">
                          Form {String(beneficiary.beneficiaryId % 3 + 1)} · Science
                        </p>
                      </div>
                    </div>
                    <span className={`font-title-md text-title-md text-on-surface tabular-nums shrink-0 ${overdue ? 'text-error' : ''}`}>
                      {formatCedi(beneficiaryOutstanding.toString(), 'GHS')}
                    </span>
                  </div>
                );
              })}
              {overview.beneficiaries.length === 0 && (
                <div className="py-3 text-center text-sm text-[var(--on-surface-variant)]">
                  No beneficiaries found.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Obligations by Status */}
        <div className="lg:col-span-8 flex flex-col gap-space-lg">
          {obligationsLoading ? (
            <section className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-8 text-center text-sm text-[var(--on-surface-variant)]">
              Loading obligations…
            </section>
          ) : (
            <>
              {/* Due Soon */}
              <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
                <div className="px-space-lg py-3.5 bg-surface-container-low border-b border-outline-variant flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-tertiary"></span>
                    <h3 className="font-title-md text-title-md text-on-surface">Due Soon</h3>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant font-label-sm text-label-sm`}>
                    {`${outstandingCount} item${outstandingCount !== 1 ? 's' : ''}`}
                  </span>
                </div>
                <div className="p-space-lg">
                  {overview.beneficiaries.flatMap((beneficiary) => {
                    const obligations = obligationsByBeneficiary.get(beneficiary.beneficiaryId) ?? [];
                    return obligations
                      .filter((o) => !o.isOverdue)
                      .map((obligation) => (
                        <div
                          key={obligation.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-space-lg border-b border-outline-variant last:border-0"
                        >
                          <div className="flex flex-col gap-1">
<div className="flex flex-wrap items-center gap-2">
  <span className="font-title-lg text-title-lg text-on-surface">{obligation.feeNameSnapshot}</span>
</div>
                            <div className="flex flex-wrap items-center gap-2 font-body-md text-body-md text-on-surface-variant">
                              <span>{beneficiary.firstName} {beneficiary.lastName}</span>
                              <span aria-hidden="true">·</span>
                              <span>Due {obligation.dueDate ? formatCalendarDate(obligation.dueDate) : '—'}</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-5">
                            <span className="font-headline-sm text-headline-sm text-on-surface tabular-nums">
                              {formatCedi(obligation.outstandingMinor, obligation.currency)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigateToPaymentReview(obligation.id, beneficiary.beneficiaryId)}
                              className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 active:scale-95"
                            >
                              Pay
                            </button>
                          </div>
                        </div>
                      ));
                  })}
                  {outstandingCount === 0 && (
                    <p className="p-space-lg text-center text-sm text-[var(--on-surface-variant)]">
                      No obligations due soon.
                    </p>
                  )}
                </div>
              </section>

              {/* Overdue */}
              <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
                <div className="px-space-lg py-3.5 bg-surface-container-low border-b border-outline-variant flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-error"></span>
                    <h3 className="font-title-md text-title-md text-on-surface">Overdue</h3>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm`}>
                    {`${overdueCount} item${overdueCount !== 1 ? 's' : ''}`}
                  </span>
                </div>
                <div className="p-space-lg">
                  {overview.beneficiaries.flatMap((beneficiary) => {
                    const obligations = obligationsByBeneficiary.get(beneficiary.beneficiaryId) ?? [];
                    return obligations
                      .filter((o) => o.isOverdue)
                      .map((obligation) => (
                        <div
                          key={obligation.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-space-lg border-b border-outline-variant last:border-0"
                        >
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-title-lg text-title-lg text-on-surface">{obligation.feeNameSnapshot}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 font-body-md text-body-md text-on-surface-variant">
                              <span>{beneficiary.firstName} {beneficiary.lastName}</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-error font-label-md text-label-md">Overdue</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-5">
                            <span className="font-headline-sm text-headline-sm text-error tabular-nums">
                              {formatCedi(obligation.outstandingMinor, obligation.currency)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigateToPaymentReview(obligation.id, beneficiary.beneficiaryId)}
                              className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 active:scale-95"
                            >
                              Pay
                            </button>
                          </div>
                        </div>
                      ));
                  })}
                  {overdueCount === 0 && (
                    <p className="p-space-lg text-center text-sm text-[var(--on-surface-variant)]">
                      No overdue obligations.
                    </p>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
