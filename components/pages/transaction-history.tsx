import { formatMinorUnits } from '@/lib/format';
import { Receipt, ArrowLeft } from 'lucide-react';
import type { PortalTransaction } from '@/lib/portal-api';

interface TransactionHistoryPageProps {
  transactions: PortalTransaction[];
  onTransactionClick: (paymentId: number) => void;
  onBack: () => void;
}

export function TransactionHistoryPage({
  transactions,
  onTransactionClick,
  onBack,
}: TransactionHistoryPageProps) {
  return (
    <section className="space-y-space-lg">
      <div className="flex items-center justify-between">
        <h1 className="font-headline-lg text-headline-lg text-on-surface">Payment History</h1>
      </div>

      {transactions.length === 0 ? (
        <div className="py-16 text-center bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          <Receipt className="mx-auto h-10 w-10 text-on-surface-variant mb-3" />
          <h3 className="font-headline-sm text-headline-sm text-on-surface">No payments yet</h3>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            No confirmed payments recorded yet.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {transactions.map((tx) => (
            <button
              key={tx.id}
              type="button"
              onClick={() => onTransactionClick(tx.id)}
              className="flex items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-4 text-left hover:border-primary transition-colors overflow-hidden"
            >
              <div className="min-w-0">
                <p className="font-title-md text-title-md text-on-surface truncate">{tx.beneficiary.firstName} {tx.beneficiary.lastName}</p>
                <p className="font-body-sm text-body-sm text-on-surface-variant">{tx.method.replace('_', ' ')} · {tx.receiptNumber ?? `Payment #${tx.id}`}</p>
              </div>
              <div className="text-right shrink-0 ml-4">
                <p className="font-title-md text-title-md tabular-nums text-on-surface">{formatMinorUnits(tx.amountMinor, tx.currency)}</p>
                <p className="font-body-sm text-body-sm text-tertiary">{tx.status}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
