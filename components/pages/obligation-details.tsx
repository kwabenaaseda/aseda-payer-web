'use client';

import { ArrowRight, Receipt } from 'lucide-react';
import { formatCalendarDate, formatDateTime } from '@/lib/format';
import { formatAmounts } from '@/lib/amounts';
import { isOpenObligationStatus, obligationStatusInfo } from '@/lib/status';
import type { PortalObligationDetail } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink } from '@/components/ui/feedback';

type ObligationDetailsProps = {
  obligation: PortalObligationDetail;
  canViewPrimaryFinancialData: boolean;
  onBack: () => void;
  onStartPayment: () => void;
  onOpenReceipt: (paymentId: number) => void;
};

export function ObligationDetailsPage({
  obligation,
  canViewPrimaryFinancialData,
  onBack,
  onStartPayment,
  onOpenReceipt,
}: ObligationDetailsProps) {
  const status = obligationStatusInfo(obligation.status);
  const overdue = obligation.isOverdue || obligation.dueState === 'overdue';
  const isOpen = isOpenObligationStatus(obligation.status);
  const hasOutstanding = BigInt(obligation.outstandingMinor) > 0n;
  const canPay = canViewPrimaryFinancialData && isOpen && hasOutstanding;
  const beneficiaryName = `${obligation.beneficiary.firstName} ${obligation.beneficiary.lastName}`;
  const money = (amountMinor: string) => formatAmounts([{ currency: obligation.currency, amountMinor }]);

  return (
    <div className="flex flex-col gap-6">
      <BackLink label={`Back to ${beneficiaryName}`} onClick={onBack} />

      <header className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">{obligation.feeNameSnapshot}</h1>
          {overdue ? (
            <Badge tone="error">Overdue</Badge>
          ) : obligation.dueState === 'due_today' ? (
            <Badge tone="partial">Due today</Badge>
          ) : null}
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <p className="text-sm text-ink-2 sm:text-base">
          {beneficiaryName} · {obligation.periodLabel} · {obligation.organisationName}
        </p>
        <p className="text-sm text-ink-2">
          {obligation.dueDate
            ? `${overdue ? 'Was due' : 'Due'} ${formatCalendarDate(obligation.dueDate)}`
            : 'This fee has no due date.'}
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Fee breakdown</h2>

          <dl className="mt-4 flex flex-col divide-y divide-line">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Original amount</dt>
              <dd className="text-base font-semibold tabular-nums text-ink">{money(obligation.originalAmountMinor)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Amount due</dt>
              <dd className="text-base font-semibold tabular-nums text-ink">{money(obligation.dueMinor)}</dd>
            </div>
            {obligation.paidMinor !== undefined && (
              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-sm text-ink-2">Paid</dt>
                <dd className="text-base font-semibold tabular-nums text-ok">{money(obligation.paidMinor)}</dd>
              </div>
            )}
            {obligation.creditAllocatedMinor !== undefined && BigInt(obligation.creditAllocatedMinor) > 0n && (
              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-sm text-ink-2">Advance credit applied</dt>
                <dd className="text-base font-semibold tabular-nums text-ok">{money(obligation.creditAllocatedMinor)}</dd>
              </div>
            )}
            {obligation.reservedMinor !== undefined && BigInt(obligation.reservedMinor) > 0n && (
              <div className="flex items-center justify-between gap-4 py-3.5">
                <dt className="text-sm text-ink-2">Reserved by active holds</dt>
                <dd className="text-base font-semibold tabular-nums text-ink">{money(obligation.reservedMinor)}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 pt-3.5">
              <dt className="text-base font-semibold text-ink">Outstanding</dt>
              <dd className={`text-xl font-semibold tabular-nums ${overdue ? 'text-danger' : 'text-brand-strong'}`}>
                {money(obligation.outstandingMinor)}
              </dd>
            </div>
          </dl>
          {(obligation.reservedMinor !== undefined && BigInt(obligation.reservedMinor) > 0n) ||
          (obligation.creditAllocatedMinor !== undefined && BigInt(obligation.creditAllocatedMinor) > 0n) ? (
            <p className="mt-3 text-xs leading-5 text-ink-2">
              Outstanding is the amount due after payments, advance credit applied and active reservations.
            </p>
          ) : null}

          <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6">
            {canPay ? (
              <>
                <Button type="button" size="lg" onClick={onStartPayment} className="w-full">
                  Continue to payment
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <p className="text-sm leading-6 text-ink-2">
                  You&apos;ll choose how much to pay, review any advance credit to apply, and see the exact total before you are
                  sent to the payment provider.
                </p>
              </>
            ) : !canViewPrimaryFinancialData ? (
              <p className="text-sm leading-6 text-ink-2">
                Your access shows balances and obligations only. Only a primary financial contact can make payments.
              </p>
            ) : !isOpen ? (
              <p className="text-sm leading-6 text-ink-2">
                {obligation.status === 'cancelled'
                  ? 'This fee was cancelled. No payment is needed.'
                  : 'This fee is settled. No payment is needed.'}
              </p>
            ) : (
              <p className="text-sm leading-6 text-ink-2">Nothing is outstanding on this fee.</p>
            )}
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Adjustments</h2>
            {obligation.adjustments.length === 0 ? (
              <p className="mt-4 text-sm text-ink-2">No adjustments have been made to this fee.</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-line">
                {obligation.adjustments.map((adjustment) => (
                  <li key={adjustment.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-ink">{adjustment.reason}</p>
                      <p className="mt-0.5 text-xs text-ink-2">{formatDateTime(adjustment.createdAt)}</p>
                    </div>
                    <p
                      className={`shrink-0 font-semibold tabular-nums ${
                        BigInt(adjustment.amountDeltaMinor) < 0n ? 'text-ok' : 'text-ink'
                      }`}
                    >
                      {money(adjustment.amountDeltaMinor)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Payments applied to this fee</h2>
            {obligation.allocations.length === 0 ? (
              <p className="mt-4 text-sm text-ink-2">No payments have been applied to this fee yet.</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-line">
                {obligation.allocations.map((allocation) => (
                  <li key={allocation.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-pill bg-surface-2 text-ink-2" aria-hidden="true">
                        <Receipt className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{money(allocation.amountMinor)}</p>
                        <p className="text-xs text-ink-2">Applied {formatDateTime(allocation.createdAt)}</p>
                      </div>
                    </div>
                    <Button type="button" variant="secondary" onClick={() => onOpenReceipt(allocation.paymentId)}>
                      Receipt
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
