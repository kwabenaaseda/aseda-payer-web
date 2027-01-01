'use client';

import { ArrowRight, CheckCircle2, RefreshCw, ShieldCheck, ShoppingBag } from 'lucide-react';
import { formatAmount, plural } from '@/lib/amounts';
import { formatDateTime, formatPlainAmount } from '@/lib/format';
import { humanise, purchaseStatusInfo } from '@/lib/status';
import {
  CREDIT_HOLD_MINUTES,
  isCreditOnlyReceipt,
  isPurchasePaid,
  paymentMethodLabel,
  reasonLabel,
  type PortalPurchaseOrder,
} from '@/lib/portal-purchases';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, InlineNotice } from '@/components/ui/feedback';

export type PurchaseDetailPageProps = {
  order: PortalPurchaseOrder;
  refreshing: boolean;
  verifying: boolean;
  error: string;
  notice: string | null;
  terminal: string;
  canVerify: boolean;
  onRefresh: () => void;
  onVerify: () => void;
  onContinuePayment: (checkoutUrl: string) => void;
  onStartNewOrder?: () => void;
  back: { label: string; onClick: () => void };
};

function sameMinor(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && a === b;
}

function positive(minor: string | null): string | null {
  return minor !== null && BigInt(minor) > 0n ? minor : null;
}

export function PurchaseDetailPage({
  order,
  refreshing,
  verifying,
  error,
  notice,
  terminal,
  canVerify,
  onRefresh,
  onVerify,
  onContinuePayment,
  onStartNewOrder,
  back,
}: PurchaseDetailPageProps) {
  const currency = order.currency ?? order.receipt?.currency ?? null;
  const money = (minor: string) => (currency !== null ? formatAmount(minor, currency) : formatPlainAmount(minor));

  const paid = isPurchasePaid(order);
  const status = purchaseStatusInfo(order.status);
  const creditOnly = isCreditOnlyReceipt(order.receipt);

  const orderTotal = order.totals.totalMinor ?? order.receipt?.amountMinor ?? null;
  const itemsTotal = positive(order.totals.itemsMinor);
  const creditApplied = positive(order.totals.creditAppliedMinor ?? order.receipt?.creditAppliedMinor ?? null);
  const platformFee = positive(order.totals.platformFeeMinor);
  const paymentAmount = positive(order.totals.paymentAmountMinor);
  const receiptAmount = positive(order.receipt?.amountMinor ?? null);
  const receiptAmountDiffers = receiptAmount !== null && orderTotal !== null && !sameMinor(receiptAmount, orderTotal);

  const paymentReference = order.payment?.providerReference ?? order.paymentRequest?.providerReference ?? order.providerReference;
  const paymentStatus = order.payment?.status ?? order.paymentRequest?.status ?? null;
  const itemCount = order.items.reduce((total, item) => total + (item.quantity ?? 0), 0);

  const heading = order.receipt?.receiptNumber ? `Receipt ${order.receipt.receiptNumber}` : `Purchase #${order.id ?? ''}`;

  return (
    <div className="flex flex-col gap-6">
      <BackLink label={back.label} onClick={back.onClick} />

      <Card className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-pill ${
              paid ? 'bg-ok-soft text-ok' : 'bg-surface-2 text-ink-2'
            }`}
            aria-hidden="true"
          >
            {paid ? <CheckCircle2 className="h-5 w-5" /> : <ShoppingBag className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-ink-2">Purchases</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-balance text-ink sm:text-2xl">{heading}</h1>
              <Badge tone={status.tone}>{status.label}</Badge>
            </div>
          </div>
        </div>

        <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums text-ink sm:text-4xl">
          {orderTotal !== null ? money(orderTotal) : 'Order total not available'}
        </p>
        <p className="mt-1.5 text-sm text-ink-2">
          {orderTotal !== null ? 'Order total' : 'The payment service did not return an order total'}
          {order.beneficiaryName ? ` · For ${order.beneficiaryName}` : ''}
          {order.createdAt ? ` · Started ${formatDateTime(order.createdAt)}` : ''}
        </p>

        {paid && (
          <div className="mt-4">
            <InlineNotice tone="success" title="Purchase complete">
              {creditOnly
                ? 'This order was paid in full with general advance credit. No separate payment was needed.'
                : creditApplied !== null
                  ? 'Your payment is confirmed and the receipt below shows how advance credit and money were used.'
                  : 'Your payment is confirmed and the receipt is below.'}
            </InlineNotice>
          </div>
        )}

        {!paid && !terminal && (
          <div className="mt-4">
            <InlineNotice tone="warning" title="Payment not confirmed yet">
              <p>
                This order is still pending. A redirect from the payment page or a QR scan is never proof of payment — the payment
                service confirms the result with the provider. Do not pay twice for this order.
              </p>
              {creditApplied !== null && (
                <p className="mt-1.5">
                  {money(creditApplied)} of general advance credit is reserved for {CREDIT_HOLD_MINUTES} minutes while this payment is pending.
                </p>
              )}
            </InlineNotice>
          </div>
        )}

        {terminal && (
          <div className="mt-4">
            <InlineNotice tone="danger" title="This payment did not complete">
              <p>{terminal}</p>
              {onStartNewOrder && (
                <div className="mt-3">
                  <Button type="button" variant="secondary" onClick={onStartNewOrder} className="border-danger-line bg-surface">
                    Start a new order
                  </Button>
                </div>
              )}
            </InlineNotice>
          </div>
        )}

        {notice && (
          <div className="mt-4">
            <InlineNotice tone={paid ? 'success' : 'warning'}>{notice}</InlineNotice>
          </div>
        )}

        {error && (
          <div className="mt-4">
            <InlineNotice tone="danger" title="We could not complete that check">
              {error}
            </InlineNotice>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button type="button" variant="secondary" onClick={onRefresh} disabled={refreshing || verifying}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {refreshing ? 'Refreshing…' : 'Refresh status'}
          </Button>
          {!paid && canVerify && !terminal && (
            <Button type="button" onClick={onVerify} disabled={verifying || refreshing} className="sm:px-8">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {verifying ? 'Verifying with the provider…' : 'Verify payment'}
            </Button>
          )}
          {!paid && !terminal && order.checkoutUrl !== null && (
            <Button type="button" variant="secondary" onClick={() => onContinuePayment(order.checkoutUrl!)} disabled={verifying}>
              Continue to payment
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
        {!paid && canVerify && !terminal && (
          <p className="mt-3 text-sm leading-6 text-ink-2">
            Verify payment asks the payment service to check this order with the payment provider. It is safe to check more than once;
            you will get the same receipt if the order was already confirmed.
          </p>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex flex-col gap-6">
          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Items</h2>
            {order.items.length === 0 ? (
              <p className="mt-4 text-sm text-ink-2">The payment service did not list the items for this order.</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-line">
                {order.items.map((item, index) => (
                  <li key={`${item.productId ?? 'item'}-${index}`} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{item.name}</p>
                      <p className="mt-0.5 text-xs text-ink-2">
                        {item.quantity !== null ? `Quantity ${item.quantity}` : 'Quantity not recorded'}
                        {item.unitAmountMinor !== null ? ` · ${money(item.unitAmountMinor)} each` : ''}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">
                      {item.lineTotalMinor !== null ? money(item.lineTotalMinor) : '—'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {itemCount > 0 && order.items.length > 1 && (
              <p className="mt-3 text-xs text-ink-2">{plural(itemCount, 'item')} in total</p>
            )}
          </Card>

          {(order.creditApplications.length > 0 || creditApplied !== null) && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Advance credit activity</h2>
              {order.creditApplications.length === 0 ? (
                <p className="mt-4 text-sm leading-6 text-ink-2">
                  {creditApplied !== null
                    ? `${money(creditApplied)} in general advance credit is ${paid ? 'applied to this order' : 'reserved for this order'}. No credit ledger entries are listed yet.`
                    : 'No advance credit was used for this order.'}
                </p>
              ) : (
                <ul className="mt-4 flex flex-col divide-y divide-line">
                  {order.creditApplications.map((application, index) => (
                    <li key={application.id ?? index} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-sm text-ink">{reasonLabel(application.reason) ?? 'Advance credit activity'}</p>
                        <p className="mt-0.5 text-xs text-ink-2">{formatDateTime(application.createdAt, 'Time not recorded')}</p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">{money(application.amountMinor)}</p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 text-xs leading-5 text-ink-2">
                Only general advance credit can be used for purchases. Designated credit is not used for purchases and stays with its fee.
              </p>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Amounts</h2>
            <dl className="mt-4 flex flex-col divide-y divide-line">
              {itemsTotal !== null && (
                <div className="flex items-baseline justify-between gap-4 py-3 first:pt-0">
                  <dt className="text-sm text-ink-2">Items total</dt>
                  <dd className="text-sm font-semibold tabular-nums text-ink">{money(itemsTotal)}</dd>
                </div>
              )}
              {creditApplied !== null && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-sm text-ink-2">{paid ? 'Advance credit applied' : 'Advance credit reserved'}</dt>
                  <dd className="text-sm font-semibold tabular-nums text-ok">{money(creditApplied)}</dd>
                </div>
              )}
              {orderTotal !== null && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-sm text-ink-2">Order total</dt>
                  <dd className="text-sm font-semibold tabular-nums text-ink">{money(orderTotal)}</dd>
                </div>
              )}
              {platformFee !== null && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-sm text-ink-2">Platform fee</dt>
                  <dd className="text-sm font-semibold tabular-nums text-ink">{money(platformFee)}</dd>
                </div>
              )}
              {paymentAmount !== null && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-sm text-ink-2">{paid ? 'Amount paid to the payment provider' : 'Amount to pay (includes platform fee)'}</dt>
                  <dd className="text-sm font-semibold tabular-nums text-ink">{money(paymentAmount)}</dd>
                </div>
              )}
              {creditOnly && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-sm text-ink-2">Payment method</dt>
                  <dd className="text-sm font-semibold text-ink">Advance credit (no separate payment)</dd>
                </div>
              )}
            </dl>
            <p className="mt-4 text-xs leading-5 text-ink-2">
              Purchases are not fee obligations and do not change your fee balances. The payment service is the source of every amount shown here.
            </p>
          </Card>

          {(order.receipt !== null || order.payment !== null || order.paymentRequest !== null) && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Receipt &amp; payment</h2>
              <dl className="mt-4 flex flex-col divide-y divide-line text-sm">
                {order.receipt?.receiptNumber && (
                  <div className="flex items-baseline justify-between gap-4 py-3 first:pt-0">
                    <dt className="text-ink-2">Receipt number</dt>
                    <dd className="text-right font-mono text-xs text-ink">{order.receipt.receiptNumber}</dd>
                  </div>
                )}
                {receiptAmountDiffers && receiptAmount !== null && (
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-ink-2">Receipt amount</dt>
                    <dd className="font-semibold tabular-nums text-ink">{money(receiptAmount)}</dd>
                  </div>
                )}
                {(order.receipt?.method ?? order.payment?.method) && (
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-ink-2">Payment method</dt>
                    <dd className="text-right text-ink">{paymentMethodLabel(order.receipt?.method ?? order.payment?.method)}</dd>
                  </div>
                )}
                {order.receipt && order.receipt.paymentId !== null && (
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-ink-2">Payment record</dt>
                    <dd className="text-right text-ink">Payment #{order.receipt.paymentId}</dd>
                  </div>
                )}
                {order.payment?.id !== null && order.payment?.id !== undefined && order.receipt?.paymentId !== order.payment.id && (
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-ink-2">Payment record</dt>
                    <dd className="text-right text-ink">Payment #{order.payment.id}</dd>
                  </div>
                )}
                {paymentStatus && (
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-ink-2">Payment status</dt>
                    <dd className="text-right text-ink">{humanise(paymentStatus)}</dd>
                  </div>
                )}
                {order.paymentRequest?.status && (
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-ink-2">Payment request status</dt>
                    <dd className="text-right text-ink">{humanise(order.paymentRequest.status)}</dd>
                  </div>
                )}
                {paymentReference && (
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-ink-2">Payment reference</dt>
                    <dd className="break-all text-right font-mono text-xs text-ink">{paymentReference}</dd>
                  </div>
                )}
                {order.receipt?.issuedAt && (
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="text-ink-2">Receipt issued</dt>
                    <dd className="text-right text-ink">{formatDateTime(order.receipt.issuedAt)}</dd>
                  </div>
                )}
                {order.paidAt && (
                  <div className="flex items-baseline justify-between gap-4 py-3 last:pb-0">
                    <dt className="text-ink-2">Paid</dt>
                    <dd className="text-right text-ink">{formatDateTime(order.paidAt)}</dd>
                  </div>
                )}
              </dl>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
