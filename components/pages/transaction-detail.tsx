import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { formatCalendarDate, formatMinorUnits } from '@/lib/format';
import type { PortalTransactionDetail } from '@/lib/portal-api';
import { Card } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';

interface TransactionDetailPageProps {
  transaction: PortalTransactionDetail;
  onBack: () => void;
}

function humanLabel(value: string): string {
  const spaced = value.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function TransactionDetailPage({
  transaction,
  onBack,
}: TransactionDetailPageProps) {
  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to payments
      </button>

      <Card className="p-5 sm:p-7">
        {transaction.receiptNumber ? (
          <div className="flex items-center gap-2 text-ok">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="text-base font-semibold">{`Confirmed Receipt ${transaction.receiptNumber}`}</h1>
          </div>
        ) : (
          <Notice tone="warning">This confirmed payment does not have a receipt available in the portal.</Notice>
        )}

        <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums text-ink sm:text-4xl">
          {formatMinorUnits(transaction.amountMinor, transaction.currency)}
        </p>
        <p className="mt-1.5 text-sm text-ink-2">
          {transaction.organisationName} · {transaction.beneficiary.firstName} {transaction.beneficiary.lastName}
        </p>
        {transaction.allocationStatus && transaction.allocationStatus !== 'none' && (
          <p className="mt-1 text-sm text-ink-2">Allocation status: {transaction.allocationStatus}</p>
        )}

        <dl className="mt-6 flex flex-col divide-y divide-line border-t border-line">
          <div className="flex items-baseline justify-between gap-4 py-3.5">
            <dt className="text-sm text-ink-2">Total amount charged</dt>
            <dd className="text-sm font-semibold tabular-nums text-ink">{formatMinorUnits(transaction.amountMinor, transaction.currency)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3.5">
            <dt className="text-sm text-ink-2">Payment date</dt>
            <dd className="text-right text-sm text-ink">
              {`${formatCalendarDate(transaction.receivedAt.slice(0, 10))} · ${new Date(transaction.receivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
            </dd>
          </div>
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
          {transaction.method && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Payment method</dt>
              <dd className="text-right text-sm text-ink">{humanLabel(transaction.method)}</dd>
            </div>
          )}
          {transaction.creditAppliedMinor && BigInt(transaction.creditAppliedMinor) > 0n && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Credit applied</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{formatMinorUnits(transaction.creditAppliedMinor, transaction.currency)}</dd>
            </div>
          )}
          {transaction.newMoneyPrincipalMinor && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">New-money principal</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{formatMinorUnits(transaction.newMoneyPrincipalMinor, transaction.currency)}</dd>
            </div>
          )}
          {transaction.payerContributionMinor && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Payer contribution</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{formatMinorUnits(transaction.payerContributionMinor, transaction.currency)}</dd>
            </div>
          )}
          {transaction.outstandingBalanceMinor && (
            <div className="flex items-baseline justify-between gap-4 py-3.5">
              <dt className="text-sm text-ink-2">Outstanding balance</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{formatMinorUnits(transaction.outstandingBalanceMinor, transaction.currency)}</dd>
            </div>
          )}
        </dl>

        {transaction.allocations.length > 0 && (
          <div className="mt-6 border-t border-line pt-5">
            <h2 className="text-base font-semibold text-ink">Applied to</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {transaction.allocations.map((allocation) => (
                <li key={allocation.id} className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="text-ink-2">{allocation.feeNameSnapshot}</span>
                  <span className="font-semibold tabular-nums text-ink">{formatMinorUnits(allocation.amountMinor, transaction.currency)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}
