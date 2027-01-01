import { ChevronRight, Receipt } from 'lucide-react';
import { formatMinorUnits } from '@/lib/format';
import type { PortalTransaction } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

interface TransactionHistoryPageProps {
  transactions: PortalTransaction[];
  onTransactionClick: (paymentId: number) => void;
  onBack: () => void;
}

function humanLabel(value: string): string {
  const spaced = value.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function TransactionHistoryPage({
  transactions,
  onTransactionClick,
}: TransactionHistoryPageProps) {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Payment History</h1>
        <p className="mt-1.5 text-sm text-ink-2 sm:text-base">Every payment recorded for this organisation.</p>
      </header>

      {transactions.length === 0 ? (
        <Card className="flex flex-col items-center gap-1.5 p-10 text-center">
          <Receipt className="h-6 w-6 text-ink-3" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink">No payments yet</h2>
          <p className="text-sm text-ink-2">No confirmed payments recorded yet.</p>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="flex flex-col divide-y divide-line">
            {transactions.map((tx) => (
              <li key={tx.id}>
                <button
                  type="button"
                  onClick={() => onTransactionClick(tx.id)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none sm:p-5"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold text-ink">
                      {tx.beneficiary.firstName} {tx.beneficiary.lastName}
                    </span>
                    <span className="mt-0.5 block text-sm text-ink-2">
                      <span>{humanLabel(tx.method)}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono text-[13px]">{tx.receiptNumber ?? `Payment #${tx.id}`}</span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <span className="text-right">
                      <span className="block text-base font-semibold tabular-nums text-ink">
                        {formatMinorUnits(tx.amountMinor, tx.currency)}
                      </span>
                      <Badge tone={tx.status === 'confirmed' ? 'settled' : 'pending'} className="mt-1">
                        {humanLabel(tx.status)}
                      </Badge>
                    </span>
                    <ChevronRight className="h-4 w-4 text-ink-3" aria-hidden="true" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
