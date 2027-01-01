'use client';

import { ArrowRight, ShieldCheck, ShoppingBag } from 'lucide-react';
import { formatAmount } from '@/lib/amounts';
import { formatPlainAmount } from '@/lib/format';
import { CREDIT_HOLD_MINUTES, type PortalPurchaseOrder } from '@/lib/portal-purchases';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InlineNotice } from '@/components/ui/feedback';
import { StepTrail } from '@/components/ui/flow';

type PurchaseHandoffPageProps = {
  order: PortalPurchaseOrder;
  checkoutUrl: string | null;
  providerReference: string | null;
  error: string;
  onContinue: (checkoutUrl: string) => void;
  onCheckStatus?: () => void;
  onOpenHistory: () => void;
};

function money(minor: string, currency: string | null): string {
  return currency !== null ? formatAmount(minor, currency) : formatPlainAmount(minor);
}

export function PurchaseHandoffPage({
  order,
  checkoutUrl,
  providerReference,
  error,
  onContinue,
  onCheckStatus,
  onOpenHistory,
}: PurchaseHandoffPageProps) {
  const currency = order.currency;
  const creditApplied = order.totals.creditAppliedMinor !== null && BigInt(order.totals.creditAppliedMinor) > 0n ? order.totals.creditAppliedMinor : null;
  const platformFee = order.totals.platformFeeMinor !== null && BigInt(order.totals.platformFeeMinor) > 0n ? order.totals.platformFeeMinor : null;
  const orderTotal = order.totals.totalMinor;
  const dueNow = order.totals.paymentAmountMinor;
  const itemCount = order.items.reduce((total, item) => total + (item.quantity ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <StepTrail steps={['Shop', 'Review', 'Payment', 'Status']} current={3} />

      <Card className="overflow-hidden p-0">
        <div className="flex items-start gap-3.5 border-b border-line bg-surface-2 px-5 py-5 sm:px-6">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong" aria-hidden="true">
            <ShoppingBag className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm text-ink-2">Purchases · Payment</p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">Complete your payment</h1>
            <p className="mt-1 text-sm leading-6 text-ink-2">
              Your order is saved{order.id !== null ? ` as purchase #${order.id}` : ''}. Review the confirmed figures below, then continue to the payment provider.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div>
            <p className="text-sm text-ink-2">{dueNow !== null ? 'Amount to pay now' : 'Order total'}</p>
            <p className="mt-0.5 text-3xl font-semibold tracking-tight tabular-nums text-ink sm:text-4xl">
              {dueNow !== null ? money(dueNow, currency) : orderTotal !== null ? money(orderTotal, currency) : 'Confirmed by the payment page'}
            </p>
            {dueNow !== null && dueNow !== orderTotal && (
              <p className="mt-1.5 text-sm text-ink-2">Includes the platform fee. The order total is {orderTotal !== null ? money(orderTotal, currency) : 'shown in your receipt'}.</p>
            )}
            {dueNow === null && (
              <p className="mt-1.5 text-sm leading-6 text-ink-2">
                The payment provider page shows the exact amount including any platform fee before you pay.
              </p>
            )}
          </div>

          <dl className="flex flex-col divide-y divide-line rounded-control border border-line px-4 text-sm">
            {orderTotal !== null && (
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-ink-2">Order total</dt>
                <dd className="font-semibold tabular-nums text-ink">{money(orderTotal, currency)}</dd>
              </div>
            )}
            {creditApplied !== null && (
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-ink-2">General advance credit reserved</dt>
                <dd className="font-semibold tabular-nums text-ok">{money(creditApplied, currency)}</dd>
              </div>
            )}
            {platformFee !== null && (
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-ink-2">Platform fee</dt>
                <dd className="font-semibold tabular-nums text-ink">{money(platformFee, currency)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-ink-2">Items</dt>
              <dd className="text-right font-semibold text-ink">
                {order.items.length > 0 ? order.items.map((item) => `${item.name}${item.quantity !== null ? ` × ${item.quantity}` : ''}`).join(', ') : `${itemCount} items`}
              </dd>
            </div>
            {providerReference && (
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-ink-2">Payment reference</dt>
                <dd className="break-all text-right font-mono text-xs text-ink">{providerReference}</dd>
              </div>
            )}
          </dl>

          {creditApplied !== null && (
            <InlineNotice tone="warning" title="Advance credit is reserved">
              {money(creditApplied, currency)} of general advance credit is reserved for {CREDIT_HOLD_MINUTES} minutes while this payment is
              pending. If payment is not completed in time, the reservation is released.
            </InlineNotice>
          )}

          {checkoutUrl === null && (
            <InlineNotice tone="warning" title="The payment page link was not returned">
              Your order is saved. Do not start a new purchase for the same items yet — check this order&apos;s status first.
            </InlineNotice>
          )}

          {error && (
            <InlineNotice tone="danger" title="The payment page could not be opened">
              {error}
            </InlineNotice>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              size="lg"
              disabled={checkoutUrl === null}
              onClick={() => {
                if (checkoutUrl !== null) onContinue(checkoutUrl);
              }}
              className="w-full sm:w-auto sm:px-8"
            >
              Continue to secure payment
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
            {onCheckStatus && (
              <Button type="button" variant="secondary" size="lg" onClick={onCheckStatus} className="w-full sm:w-auto">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Check payment status
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-5 text-sm leading-6 text-ink-2">
            <p>
              A redirect back to this portal or a QR scan is never proof of payment. The order is marked paid only after the payment
              service confirms it with the provider.
            </p>
            <p>
              <button
                type="button"
                onClick={onOpenHistory}
                className="font-semibold text-brand-strong underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                View purchase history
              </button>
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
