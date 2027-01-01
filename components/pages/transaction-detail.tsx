'use client';

import { CheckCircle2, Receipt } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import { formatAmounts } from '@/lib/amounts';
import { allocationStatusInfo, humanise, paymentStatusInfo } from '@/lib/status';
import type { PortalTransactionDetail } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { BackLink, InlineNotice } from '@/components/ui/feedback';

interface TransactionDetailPageProps {
  transaction: PortalTransactionDetail;
  receiptUnavailable: boolean;
  back: { label: string; onClick: () => void };
}

export function TransactionDetailPage({ transaction, receiptUnavailable, back }: TransactionDetailPageProps) {
  const money = (amountMinor: string) => formatAmounts([{ currency: transaction.currency, amountMinor }]);
  const paymentInfo = paymentStatusInfo(transaction.paymentStatus ?? transaction.status);
  const allocationInfo = allocationStatusInfo(transaction.allocationStatus);
  const totalMinor = transaction.totalChargedMinor ?? transaction.amountMinor;
  const title = transaction.receiptNumber ? `Receipt ${transaction.receiptNumber}` : `Payment #${transaction.id}`;
  const confirmed = (transaction.paymentStatus ?? transaction.status) === 'confirmed';
  const creditApplied = transaction.creditAppliedMinor && BigInt(transaction.creditAppliedMinor) > 0n ? transaction.creditAppliedMinor : null;
  const payerContribution = transaction.payerContributionMinor && BigInt(transaction.payerContributionMinor) > 0n ? transaction.payerContributionMinor : null;

  return (
    <div className="flex flex-col gap-6">
      <BackLink label={back.label} onClick={back.onClick} />

      <Card className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2.5">
          {confirmed && transaction.receiptNumber ? (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-pill bg-ok-soft text-ok" aria-hidden="true">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-pill bg-surface-2 text-ink-2" aria-hidden="true">
              <Receipt className="h-5 w-5" />
            </span>
          )}
          <h1 className="text-xl font-semibold tracking-tight text-balance text-ink sm:text-2xl">{title}</h1>
        </div>

        <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums text-ink sm:text-4xl">{money(totalMinor)}</p>
        <p className="mt-1.5 text-sm text-ink-2">
          {transaction.organisationName} · {transaction.beneficiary.firstName} {transaction.beneficiary.lastName}
        </p>

        <dl className="mt-4 flex flex-col gap-2 rounded-control bg-surface-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-8">
          <div className="flex items-center justify-between gap-3 sm:justify-start">
            <dt className="text-ink-2">Payment status</dt>
            <dd>
              <Badge tone={paymentInfo.tone}>{paymentInfo.label}</Badge>
            </dd>
          </div>
          {allocationInfo && (
            <div className="flex items-center justify-between gap-3 sm:justify-start">
              <dt className="text-ink-2">Allocation to fees</dt>
              <dd>
                <Badge tone={allocationInfo.tone}>{allocationInfo.label}</Badge>
              </dd>
            </div>
          )}
        </dl>

        {!transaction.receiptNumber && (
          <div className="mt-4">
            <InlineNotice tone="neutral" title="No receipt number has been issued">
              {receiptUnavailable
                ? 'Receipt details are not available for this payment yet. Showing the recorded payment information instead.'
                : 'This payment does not have a receipt number yet.'}
            </InlineNotice>
          </div>
        )}

        {transaction.allocationStatus === 'pending' && (
          <div className="mt-4">
            <InlineNotice tone="warning" title="Payment confirmed, allocation pending">
              This payment is confirmed but has not been applied to fees yet. Your organisation&apos;s records will update.
              Do not pay again.
            </InlineNotice>
          </div>
        )}
        {transaction.allocationStatus === 'failed' && (
          <div className="mt-4">
            <InlineNotice tone="danger" title="Payment confirmed, allocation failed">
              This payment is confirmed but could not be applied to fees automatically. Your organisation will need to
              reconcile it. Do not pay again.
            </InlineNotice>
          </div>
        )}

        <dl className="mt-6 flex flex-col divide-y divide-line border-t border-line">
          <div className="flex items-baseline justify-between gap-4 py-3.5">
            <dt className="text-sm text-ink-2">{transaction.totalChargedMinor ? 'Total charged' : 'Amount recorded'}</dt>
            <dd className="text-sm font-semibold tabular-nums text-ink">{money(totalMinor)}</dd>
          </div>
          {transaction.principalAmountMinor && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Amount towards fees</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{money(transaction.principalAmountMinor)}</dd>
            </div>
          )}
          {creditApplied && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Advance credit applied</dt>
              <dd className="text-sm font-semibold tabular-nums text-ok">{money(creditApplied)}</dd>
            </div>
          )}
          {transaction.newMoneyPrincipalMinor && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">New payment amount</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{money(transaction.newMoneyPrincipalMinor)}</dd>
            </div>
          )}
          {payerContribution && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Payer contribution</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{money(payerContribution)}</dd>
            </div>
          )}
          {transaction.allocatedAmountMinor && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Allocated to fees</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{money(transaction.allocatedAmountMinor)}</dd>
            </div>
          )}
          {transaction.outstandingBalanceMinor && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Remaining balance on fee</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{money(transaction.outstandingBalanceMinor)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4 py-3.5">
            <dt className="text-sm text-ink-2">Recorded</dt>
            <dd className="text-right text-sm text-ink">{formatDateTime(transaction.receivedAt)}</dd>
          </div>
          {transaction.receiptIssuedAt && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Receipt issued</dt>
              <dd className="text-right text-sm text-ink">{formatDateTime(transaction.receiptIssuedAt)}</dd>
            </div>
          )}
          {transaction.method && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Payment method</dt>
              <dd className="text-right text-sm text-ink">{humanise(transaction.method)}</dd>
            </div>
          )}
          {transaction.paymentReference && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Provider transaction reference</dt>
              <dd className="break-all text-right font-mono text-xs text-ink">{transaction.paymentReference}</dd>
            </div>
          )}
          {transaction.receiptNumber && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Receipt reference</dt>
              <dd className="text-right font-mono text-xs text-ink">{transaction.receiptNumber}</dd>
            </div>
          )}
        </dl>

        <div className="mt-6 border-t border-line pt-5">
          <h2 className="text-base font-semibold text-ink">Applied to</h2>
          {transaction.allocations.length === 0 ? (
            <p className="mt-2 text-sm text-ink-2">
              {transaction.allocationStatus === 'completed'
                ? 'No fee allocations are listed for this payment.'
                : 'No fee allocations have been applied to this payment yet.'}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {transaction.allocations.map((allocation) => (
                <li key={allocation.id} className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="text-ink-2">{allocation.feeNameSnapshot}</span>
                  <span className="font-semibold tabular-nums text-ink">{money(allocation.amountMinor)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
