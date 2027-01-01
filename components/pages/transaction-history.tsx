'use client';

import { ChevronRight, Receipt } from 'lucide-react';
import { formatCalendarDate } from '@/lib/format';
import { formatAmounts, plural } from '@/lib/amounts';
import { transactionStatusInfo } from '@/lib/status';
import type { PortalTransaction } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, EmptyState, InlineNotice, LoadingCard } from '@/components/ui/feedback';

interface TransactionHistoryPageProps {
  transactions: PortalTransaction[];
  total: number;
  loadingMore: boolean;
  loadMoreError: string;
  back?: { label: string; onClick: () => void };
  onTransactionClick: (paymentId: number) => void;
  onLoadMore: () => void;
}

export function TransactionHistoryPage({
  transactions,
  total,
  loadingMore,
  loadMoreError,
  back,
  onTransactionClick,
  onLoadMore,
}: TransactionHistoryPageProps) {
  const hasMore = transactions.length < total;

  return (
    <div className="flex flex-col gap-6">
      {back && <BackLink label={back.label} onClick={back.onClick} />}

      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Payments &amp; receipts</h1>
        <p className="mt-1.5 text-sm text-ink-2 sm:text-base">
          Payments recorded for your beneficiaries in this organisation.
          {total > 0 ? ` Showing ${transactions.length} of ${plural(total, 'payment')}.` : ''}
        </p>
      </header>

      {transactions.length === 0 ? (
        <EmptyState title="No payments yet" icon={<Receipt className="h-5 w-5" />}>
          Payments you make will appear here with their status and receipt.
        </EmptyState>
      ) : (
        <>
          <Card className="overflow-hidden p-0">
            <ul className="flex flex-col divide-y divide-line">
              {transactions.map((tx) => {
                const status = transactionStatusInfo(tx.status);
                return (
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
                          <span>{formatCalendarDate(tx.receivedAt.slice(0, 10), 'Date not recorded')}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono text-[13px]">{tx.receiptNumber ?? `Payment #${tx.id}`}</span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 sm:gap-3">
                        <span className="text-right">
                          <span className="block text-base font-semibold tabular-nums text-ink">
                            {formatAmounts([{ currency: tx.currency, amountMinor: tx.amountMinor }])}
                          </span>
                          <Badge tone={status.tone} className="mt-1">{status.label}</Badge>
                        </span>
                        <ChevronRight className="h-4 w-4 text-ink-3" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          {loadingMore && <LoadingCard label="Loading more payments" />}
          {loadMoreError && <InlineNotice tone="danger">{loadMoreError}</InlineNotice>}

          {hasMore && !loadingMore && (
            <Button type="button" variant="secondary" onClick={onLoadMore} className="w-full sm:w-auto sm:self-center sm:px-8">
              Load more payments
            </Button>
          )}
        </>
      )}
    </div>
  );
}
