'use client';

import { ChevronRight, Package, ShoppingBag, ShoppingCart } from 'lucide-react';
import { formatAmount, plural } from '@/lib/amounts';
import type { PortalProduct } from '@/lib/portal-purchases';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorNotice, InlineNotice, LoadingCard } from '@/components/ui/feedback';

export function productPriceLabel(product: PortalProduct): string {
  return product.priceMinor !== null ? formatAmount(product.priceMinor, product.currency) : 'Price unavailable';
}

type ProductCataloguePageProps = {
  products: PortalProduct[];
  nextCursor: string | null;
  loadingMore: boolean;
  loadMoreError: string;
  cartCount: number;
  cartTotalLabel: string | null;
  onRetryLoadMore: () => void;
  onLoadMore: () => void;
  onOpenProduct: (productId: number) => void;
  onOpenCheckout: () => void;
  onOpenPurchases: () => void;
};

export function ProductCataloguePage({
  products,
  nextCursor,
  loadingMore,
  loadMoreError,
  cartCount,
  cartTotalLabel,
  onRetryLoadMore,
  onLoadMore,
  onOpenProduct,
  onOpenCheckout,
  onOpenPurchases,
}: ProductCataloguePageProps) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-ink-2">Purchases</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">Shop</h1>
          <p className="mt-1.5 text-sm leading-6 text-pretty text-ink-2 sm:text-base">
            School-approved products you can buy for a beneficiary. The payment service confirms the exact total before you pay.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button type="button" variant="secondary" onClick={onOpenPurchases} className="w-full sm:w-auto">
            <Package className="h-4 w-4" aria-hidden="true" />
            Purchase history
          </Button>
        </div>
      </header>

      {cartCount > 0 && (
        <Card className="flex flex-col gap-3 border-brand-line bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-surface text-brand-strong" aria-hidden="true">
              <ShoppingCart className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                {plural(cartCount, 'item')} in your cart
                {cartTotalLabel ? ` · ${cartTotalLabel} before any payment fee` : ''}
              </p>
              <p className="text-xs leading-5 text-ink-2">Review the items and choose how to pay on the next step.</p>
            </div>
          </div>
          <Button type="button" onClick={onOpenCheckout} className="w-full sm:w-auto">
            Review cart
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Card>
      )}

      {products.length === 0 ? (
        <EmptyState title="No products available" icon={<ShoppingBag className="h-5 w-5" />}>
          There are no school-approved products available to buy right now. Check back later or contact your organisation.
        </EmptyState>
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => onOpenProduct(product.id)}
                  className="flex h-full w-full flex-col gap-4 rounded-card border border-line bg-surface p-5 text-left shadow-card transition-colors duration-150 hover:border-brand-line hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="flex items-start gap-3.5">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong" aria-hidden="true">
                      <ShoppingBag className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-balance text-ink">{product.name}</span>
                      {product.description && (
                        <span className="mt-1 line-clamp-2 block text-sm leading-6 text-ink-2">{product.description}</span>
                      )}
                    </span>
                  </span>
                  <span className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3.5">
                    <span className="text-base font-semibold tabular-nums text-ink">{productPriceLabel(product)}</span>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-strong">
                      View item
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {loadingMore && <LoadingCard label="Loading more products" rows={1} />}
          {loadMoreError && <ErrorNotice title="More products could not be loaded" message={loadMoreError} onRetry={onRetryLoadMore} />}

          {nextCursor !== null && !loadingMore && (
            <Button type="button" variant="secondary" onClick={onLoadMore} className="w-full sm:w-auto sm:self-center sm:px-8">
              Load more products
            </Button>
          )}

          <InlineNotice tone="neutral">
            Purchases are separate from school fee obligations. Only general advance credit can be used towards a purchase.
          </InlineNotice>
        </>
      )}
    </div>
  );
}
