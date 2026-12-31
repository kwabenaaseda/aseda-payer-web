import { formatCalendarDate, formatMinorUnits } from '@/lib/format';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import type { PortalTransactionDetail } from '@/lib/portal-api';

interface TransactionDetailPageProps {
  transaction: PortalTransactionDetail;
  onBack: () => void;
}

export function TransactionDetailPage({
  transaction,
  onBack,
}: TransactionDetailPageProps) {
  return (
    <section className="space-y-space-lg">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to payments
      </button>

      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg overflow-hidden space-y-3">
        {transaction.receiptNumber ? (
          <div className="flex items-center gap-2 text-tertiary">
            <CheckCircle2 className="h-5 w-5" />
            <span className="font-title-md text-title-md">Confirmed Receipt {transaction.receiptNumber}</span>
          </div>
        ) : (
          <p className="font-body-md text-body-md text-amber-800">This confirmed payment does not have a receipt available in the portal.</p>
        )}

        {transaction.allocationStatus && transaction.allocationStatus !== 'none' && (
          <p className="font-body-sm text-body-sm text-on-surface-variant">Allocation status: {transaction.allocationStatus}</p>
        )}

        <p className="font-headline-md text-headline-md tabular-nums text-on-surface">
          {formatMinorUnits(transaction.amountMinor, transaction.currency)}
        </p>

        <p className="font-body-sm text-body-sm text-on-surface-variant">
          {transaction.organisationName} · {transaction.beneficiary.firstName} {transaction.beneficiary.lastName}
        </p>

        <dl className="grid gap-2 border-t border-outline-variant pt-space-md text-sm">
          <div className="flex justify-between">
            <dt className="text-on-surface-variant">Total amount charged</dt>
            <dd className="font-bold tabular-nums text-on-surface">{formatMinorUnits(transaction.amountMinor, transaction.currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-on-surface-variant">Payment date</dt>
            <dd className="text-on-surface">{new Date(transaction.receivedAt).toLocaleString()}</dd>
          </div>
          {transaction.paymentReference && (
            <div className="flex justify-between gap-3">
              <dt className="text-on-surface-variant">Provider transaction reference</dt>
              <dd className="break-all font-mono text-xs text-on-surface">{transaction.paymentReference}</dd>
            </div>
          )}
          {transaction.receiptNumber && (
            <div className="flex justify-between">
              <dt className="text-on-surface-variant">Receipt reference</dt>
              <dd className="font-mono text-xs text-on-surface">{transaction.receiptNumber}</dd>
            </div>
          )}
          {transaction.creditAppliedMinor && BigInt(transaction.creditAppliedMinor) > 0n && (
            <div className="flex justify-between">
              <dt className="text-on-surface-variant">Credit applied</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatMinorUnits(transaction.creditAppliedMinor, transaction.currency)}</dd>
            </div>
          )}
          {transaction.newMoneyPrincipalMinor && (
            <div className="flex justify-between">
              <dt className="text-on-surface-variant">New-money principal</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatMinorUnits(transaction.newMoneyPrincipalMinor, transaction.currency)}</dd>
            </div>
          )}
          {transaction.payerContributionMinor && (
            <div className="flex justify-between">
              <dt className="text-on-surface-variant">Payer contribution</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatMinorUnits(transaction.payerContributionMinor, transaction.currency)}</dd>
            </div>
          )}
          {transaction.outstandingBalanceMinor && (
            <div className="flex justify-between">
              <dt className="text-on-surface-variant">Outstanding balance</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatMinorUnits(transaction.outstandingBalanceMinor, transaction.currency)}</dd>
            </div>
          )}
        </dl>

        {transaction.allocations.length > 0 && (
          <div className="border-t border-outline-variant pt-space-md">
            <h2 className="font-title-md text-title-md text-on-surface mb-2">Applied to</h2>
            <ul className="space-y-2">
              {transaction.allocations.map((allocation) => (
                <li key={allocation.id} className="flex justify-between gap-3 text-sm">
                  <span className="text-on-surface">{allocation.feeNameSnapshot}</span>
                  <span className="font-semibold tabular-nums text-on-surface">{formatMinorUnits(allocation.amountMinor, transaction.currency)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
