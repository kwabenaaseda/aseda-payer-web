'use client';

import { ChevronRight, ShoppingBag } from 'lucide-react';
import { formatAmount } from '@/lib/amounts';
import { formatCalendarDate, formatPlainAmount } from '@/lib/format';
import { purchaseStatusInfo } from '@/lib/status';
import type { PortalPurchaseOrder } from '@/lib/portal-purchases';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, EmptyState, ErrorNotice, InlineNotice, LoadingCard } from '@/components/ui/feedback';

type PurchaseHistoryPageProps = {
  purchases: PortalPurchaseOrder[];
  nextCursor: string | null;
  loadingMore: boolean;
  loadMoreError: string;
  back?: { label: string; onClick: () => void };
  onOpenPurchase: (purchaseOrderId: number) => void;
  onLoadMore: () => void;
  onRetryLoadMore: () => void;
  onShop: () => void;
};

function money(minor: string | null, currency: string | null): string | null {
  if (minor === null) return null;
  return currency !== null ? formatAmount(minor, currency) : formatPlainAmount(minor);
}

function itemSummary(order: PortalPurchaseOrder): string {
  if (order.items.length === 0) return 'Items not listed';
  const first = order.items[0];
  const firstLabel = `${first.name}${first.quantity !== null ? ` × ${first.quantity}` : ''}`;
  if (order.items.length === 1) return firstLabel;
  return `${firstLabel} and ${order.items.length - 1} more`;
}

export function PurchaseHistoryPage({
  purchases,
  nextCursor,
  loadingMore,
  loadMoreError,
  back,
  onOpenPurchase,
  onLoadMore,
  onRetryLoadMore,
  onShop,
}: PurchaseHistoryPageProps) {
  return (
    <div className="flex flex-col gap-6">
      {back && <BackLink label={back.label} onClick={back.onClick} />}

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-ink-2">Purchases</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">Purchase history</h1>
          <p className="mt-1.5 text-sm leading-6 text-pretty text-ink-2 sm:text-base">
            Orders you have started or completed in this organisation, with their payment status and receipts.
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={onShop} className="w-full sm:w-auto">
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          Visit the shop
        </Button>
      </header>

      {purchases.length === 0 ? (
        <EmptyState
          title="No purchases yet"
          icon={<ShoppingBag className="h-5 w-5" />}
          action={
            <Button type="button" onClick={onShop}>
              Browse the shop
            </Button>
          }
        >
          Purchases you make will appear here with their payment status and receipt.
        </EmptyState>
      ) : (
        <>
          <Card className="overflow-hidden p-0">
            <ul className="flex flex-col divide-y divide-line">
              {purchases.map((order) => {
                const status = purchaseStatusInfo(order.status);
                const totalLabel = money(order.totals.totalMinor ?? order.receipt?.amountMinor ?? null, order.currency ?? order.receipt?.currency ?? null);
                const date = order.createdAt ? formatCalendarDate(order.createdAt.slice(0, 10), 'Date not recorded') : 'Date not recorded';
                return (
                  <li key={order.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (order.id !== null) onOpenPurchase(order.id);
                      }}
                      className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none sm:p-5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-base font-semibold text-ink">
                          Purchase #{order.id}
                          {order.receipt?.receiptNumber ? ` · ${order.receipt.receiptNumber}` : ''}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-ink-2">
                          {itemSummary(order)}
                          <span aria-hidden="true"> · </span>
                          {date}
                        </span>
                        {order.beneficiaryName && <span className="mt-0.5 block truncate text-xs text-ink-2">For {order.beneficiaryName}</span>}
                      </span>
                      <span className="flex shrink-0 items-center gap-2 sm:gap-3">
                        <span className="text-right">
                          <span className="block text-base font-semibold tabular-nums text-ink">{totalLabel ?? 'Amount confirmed in order'}</span>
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

          {loadingMore && <LoadingCard label="Loading more purchases" rows={1} />}
          {loadMoreError && <ErrorNotice title="More purchases could not be loaded" message={loadMoreError} onRetry={onRetryLoadMore} />}

          {nextCursor !== null && !loadingMore && (
            <Button type="button" variant="secondary" onClick={onLoadMore} className="w-full sm:w-auto sm:self-center sm:px-8">
              Load more purchases
            </Button>
          )}

          <InlineNotice tone="neutral">
            A pending order is not a completed payment. Open an order to check its status or verify a pending payment.
          </InlineNotice>
        </>
      )}
    </div>
  );
}
