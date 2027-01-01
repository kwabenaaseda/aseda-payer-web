'use client';

import { useState } from 'react';
import { Minus, Plus, ShoppingBag, ShoppingCart } from 'lucide-react';
import { formatAmount, plural } from '@/lib/amounts';
import { MAX_ITEM_QUANTITY, type PortalProduct } from '@/lib/portal-purchases';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InlineNotice } from '@/components/ui/feedback';
import { Input } from '@/components/ui/input';
import { productPriceLabel } from './product-catalogue';

type ProductDetailPageProps = {
  product: PortalProduct;
  cartQuantity: number;
  cartCount: number;
  onAddToCart: (quantity: number) => void;
  onBuyNow: (quantity: number) => void;
  onOpenCheckout: () => void;
  onBack: () => void;
};

function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.trunc(value)));
}

export function ProductDetailPage({
  product,
  cartQuantity,
  cartCount,
  onAddToCart,
  onBuyNow,
  onOpenCheckout,
  onBack,
}: ProductDetailPageProps) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const priced = product.priceMinor !== null && product.currency !== null;
  const currency = product.currency;
  const lineTotal = priced && product.priceMinor !== null ? (BigInt(product.priceMinor) * BigInt(quantity)).toString() : null;

  function changeQuantity(next: number) {
    setAdded(false);
    setQuantity(clampQuantity(next));
  }

  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        ← Back to shop
      </button>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong" aria-hidden="true">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm text-ink-2">Product</p>
              <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">{product.name}</h1>
            </div>
          </div>

          {product.description ? (
            <p className="mt-4 text-sm leading-6 text-pretty text-ink-2">{product.description}</p>
          ) : (
            <p className="mt-4 text-sm leading-6 text-ink-2">No extra details were provided for this product.</p>
          )}

          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
            <div>
              <dt className="text-sm text-ink-2">Price each</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">{productPriceLabel(product)}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-2">In your cart</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">{cartQuantity > 0 ? cartQuantity : 'None'}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-4 border-t border-line pt-6">
            <div className="flex flex-col gap-2">
              <label htmlFor="product-quantity" className="text-sm font-semibold text-ink">
                Quantity
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => changeQuantity(quantity - 1)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line-2 bg-surface text-ink transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="w-20 shrink-0">
                  <Input
                    id="product-quantity"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={String(quantity)}
                    onChange={(event) => {
                      const digits = event.target.value.replace(/[^\d]/g, '');
                      changeQuantity(digits === '' ? 1 : Number(digits));
                    }}
                    className="text-center font-semibold tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= MAX_ITEM_QUANTITY}
                  onClick={() => changeQuantity(quantity + 1)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line-2 bg-surface text-ink transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-xs leading-5 text-ink-2">Choose a quantity up to {MAX_ITEM_QUANTITY} per order.</p>
            </div>

            {!priced && (
              <InlineNotice tone="warning" title="Price not available">
                This product does not have a price from the shop service right now, so it cannot be added to a purchase.
              </InlineNotice>
            )}

            {added && (
              <InlineNotice tone="success" title="Added to cart">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    {plural(cartCount, 'item')} in your cart.
                    {lineTotal !== null && currency !== null ? ` This line: ${formatAmount(lineTotal, currency)}.` : ''}
                  </span>
                  <Button type="button" variant="secondary" onClick={onOpenCheckout} className="w-full sm:w-auto">
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    Review cart
                  </Button>
                </div>
              </InlineNotice>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                size="lg"
                disabled={!priced}
                onClick={() => {
                  onAddToCart(quantity);
                  setAdded(true);
                }}
                className="w-full sm:w-auto"
              >
                Add to cart
              </Button>
              <Button
                type="button"
                size="lg"
                variant="secondary"
                disabled={!priced}
                onClick={() => onBuyNow(quantity)}
                className="w-full sm:w-auto"
              >
                Buy now
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Purchase summary</h2>
          <dl className="mt-4 flex flex-col divide-y divide-line">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">Price each</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{productPriceLabel(product)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">Quantity</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{quantity}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">This item</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">
                {lineTotal !== null && currency !== null ? formatAmount(lineTotal, currency) : '—'}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm leading-6 text-ink-2">
            The payment service confirms the exact order total and any platform fee before you pay.{' '}
            {cartCount > 0 && (
              <button type="button" onClick={onOpenCheckout} className="font-semibold text-brand-strong underline-offset-2 hover:underline">
                Review your cart
              </button>
            )}
          </p>
        </Card>
      </div>
    </div>
  );
}
