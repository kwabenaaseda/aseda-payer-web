'use client';

import { ArrowRight, Receipt, RefreshCw } from 'lucide-react';
import { formatAmounts } from '@/lib/amounts';
import {
  allocationStatusInfo,
  isPaymentInFlight,
  isTerminalUnpaidStatus,
  paymentStatusInfo,
} from '@/lib/status';
import type { PortalPaymentStatus, PortalTransactionDetail } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, ErrorNotice, InlineNotice, LoadingCard } from '@/components/ui/feedback';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export type PaymentPurpose = 'fee' | 'credit' | 'unknown';

type ResolveProps = {
  action: 'mark_failed' | 'retry' | null;
  reason: string;
  error: string;
  result: string | null;
  busy: boolean;
  onActionChange: (value: 'mark_failed' | 'retry' | null) => void;
  onReasonChange: (value: string) => void;
  onResolve: () => void;
};

type PaymentStatusPageProps = {
  purpose: PaymentPurpose;
  status: PortalPaymentStatus | null;
  loading: boolean;
  error: string;
  refreshing: boolean;
  pollStopped: boolean;
  back: { label: string; onClick: () => void };
  onRefresh: () => void;
  onViewReceipt: (receipt: PortalTransactionDetail) => void;
  onRestart?: () => void;
  onOpenCredit?: () => void;
  resolve: ResolveProps;
};

function headingFor(status: string, purpose: PaymentPurpose): string {
  switch (status) {
    case 'confirmed':
      return purpose === 'credit' ? 'Advance credit payment confirmed' : 'Payment confirmed';
    case 'failed':
      return 'Payment was not completed';
    case 'expired':
      return 'Payment request expired';
    case 'cancelled':
      return 'Payment cancelled';
    case 'unresolved':
      return 'Payment outcome is still being verified';
    default:
      return 'Waiting for payment confirmation';
  }
}

function ResolveCard({ resolve }: { resolve: ResolveProps }) {
  return (
    <section className="rounded-control border border-line-2 bg-surface p-4" aria-labelledby="resolve-heading">
      <h2 id="resolve-heading" className="text-sm font-semibold text-ink">Resolve this payment attempt</h2>
      <p className="mt-1 text-sm leading-6 text-ink-2">
        Use this only when the provider keeps this payment unresolved. Recording it as failed does not refund anything; it lets
        you start again from the fee if no payment went through.
      </p>
      <div className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
          Action
          <Select
            value={resolve.action ?? ''}
            onChange={(event) => resolve.onActionChange((event.target.value || null) as 'mark_failed' | 'retry' | null)}
          >
            <option value="">Select action</option>
            <option value="mark_failed">Record as failed</option>
            <option value="retry">Start a new payment attempt</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
          Reason
          <Input
            value={resolve.reason}
            onChange={(event) => resolve.onReasonChange(event.target.value)}
            placeholder="Why are you resolving this attempt?"
            className="text-sm"
          />
        </label>
        {resolve.error && <InlineNotice tone="danger">{resolve.error}</InlineNotice>}
        <Button
          type="button"
          variant="secondary"
          disabled={resolve.busy || !resolve.action || !resolve.reason.trim()}
          onClick={resolve.onResolve}
          className="w-full"
        >
          {resolve.busy ? 'Resolving…' : 'Resolve attempt'}
        </Button>
      </div>
    </section>
  );
}

export function PaymentStatusPage({
  purpose,
  status,
  loading,
  error,
  refreshing,
  pollStopped,
  back,
  onRefresh,
  onViewReceipt,
  onRestart,
  onOpenCredit,
  resolve,
}: PaymentStatusPageProps) {
  return (
    <div className="flex flex-col gap-5">
      <BackLink label={back.label} onClick={back.onClick} />

      {error && <ErrorNotice title="Payment status could not be refreshed" message={error} onRetry={onRefresh} retryLabel="Refresh status" />}

      {!status ? (
        loading ? (
          <LoadingCard label="Loading payment status" rows={2} />
        ) : (
          <Card className="p-6 text-sm text-ink-2">Payment status is not available yet.</Card>
        )
      ) : (
        <Card className="flex flex-col gap-5 p-5 sm:p-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">{headingFor(status.status, purpose)}</h1>
            <p className="mt-1.5 text-sm text-ink-2">
              Reference <span className="font-mono text-ink">{status.providerReference}</span>
            </p>
          </div>

          <p className="text-3xl font-semibold tracking-tight tabular-nums text-ink sm:text-4xl">
            {formatAmounts([{ currency: status.currency, amountMinor: status.amountMinor }])}
          </p>

          <dl className="flex flex-col gap-2 rounded-control bg-surface-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-8">
            <div className="flex items-center justify-between gap-3 sm:justify-start">
              <dt className="text-ink-2">Payment status</dt>
              <dd><Badge tone={paymentStatusInfo(status.status).tone}>{paymentStatusInfo(status.status).label}</Badge></dd>
            </div>
            {allocationStatusInfo(status.allocationStatus) && (
              <div className="flex items-center justify-between gap-3 sm:justify-start">
                <dt className="text-ink-2">{purpose === 'credit' ? 'Credit allocation' : 'Allocation to fees'}</dt>
                <dd>
                  <Badge tone={allocationStatusInfo(status.allocationStatus)!.tone}>
                    {allocationStatusInfo(status.allocationStatus)!.label}
                  </Badge>
                </dd>
              </div>
            )}
          </dl>

          {status.status === 'confirmed' && (
            <InlineNotice tone="success" title="Payment confirmed">
              {status.receipt?.receiptNumber && <p>Receipt {status.receipt.receiptNumber} is ready.</p>}
              {status.allocationStatus === 'completed' ? (
                <p className="mt-1">
                  {purpose === 'credit'
                    ? 'The payment has been processed.'
                    : 'It has been applied to your fee balances.'}
                </p>
              ) : status.allocationStatus === 'pending' ? (
                <p className="mt-1">
                  Allocation status: pending. Your organisation&apos;s records will update shortly. Do not pay again.
                </p>
              ) : status.allocationStatus === 'failed' ? (
                <p className="mt-1">
                  Allocation status: failed. Your payment is confirmed, but it could not be applied automatically and your
                  organisation will need to reconcile it. Do not pay again.
                </p>
              ) : (
                <p className="mt-1">
                  Allocation status: {status.allocationStatus ?? 'not yet recorded'}. Your organisation&apos;s records will
                  update separately. Do not pay again.
                </p>
              )}
            </InlineNotice>
          )}

          {status.status === 'failed' && (
            <InlineNotice tone="danger" title="No payment was recorded">
              <p>This attempt did not go through. You can start a new payment from the fee if you still need to pay.</p>
              {status.safeFailureCode && <p className="mt-1 text-xs">Provider code: {status.safeFailureCode}</p>}
            </InlineNotice>
          )}

          {status.status === 'expired' && (
            <InlineNotice tone="warning" title="This payment session expired">
              <p>It expired before it was confirmed. Start a new payment from the fee if you still need to pay.</p>
            </InlineNotice>
          )}

          {status.status === 'cancelled' && (
            <InlineNotice tone="neutral" title="This payment was cancelled">
              <p>No payment was recorded. You can start a new payment from the fee if you still need to pay.</p>
            </InlineNotice>
          )}

          {isPaymentInFlight(status.status) && status.status !== 'unresolved' && (
            <InlineNotice tone="warning" title="Waiting for the payment provider">
              <p>
                We do not have a final result yet. Do not start another payment for this fee.{' '}
                {pollStopped
                  ? 'Automatic checks have paused — use Refresh status to check again.'
                  : 'This page checks automatically while you wait.'}
              </p>
            </InlineNotice>
          )}

          {status.status === 'unresolved' && (
            <>
              <InlineNotice tone="warning" title="Payment outcome is still being verified">
                <p>
                  Do not start a second payment yet. Refresh this page shortly while we confirm the provider outcome.
                  {pollStopped ? ' Automatic checks have paused.' : ''}
                </p>
              </InlineNotice>
              <ResolveCard resolve={resolve} />
            </>
          )}

          {resolve.result && <InlineNotice tone="success">{resolve.result}</InlineNotice>}

          {isPaymentInFlight(status.status) && (
            <details className="rounded-control border border-line bg-surface-2 p-4 text-sm">
              <summary className="cursor-pointer font-semibold text-ink">Help with this payment</summary>
              <div className="mt-3 flex flex-col gap-2 leading-6 text-ink-2">
                <p>
                  The amount above is what the payment provider was asked to charge. Fee balances are reduced only after the
                  payment is confirmed and then allocated to the fee.
                </p>
                <p>Pending or unresolved means the payment provider has not given a final answer yet. Do not pay twice.</p>
                <p>
                  A screenshot or a redirect back to this portal does not prove a payment went through. Only the status shown
                  here does.
                </p>
              </div>
            </details>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button type="button" onClick={onRefresh} disabled={refreshing || loading}>
              <RefreshCw className={`h-4 w-4 ${refreshing || loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              {refreshing || loading ? 'Checking…' : 'Refresh status'}
            </Button>
            {status.receipt && status.status === 'confirmed' && (
              <Button type="button" variant="secondary" onClick={() => onViewReceipt(status.receipt!)}>
                <Receipt className="h-4 w-4" aria-hidden="true" />
                View receipt
              </Button>
            )}
            {onRestart && isTerminalUnpaidStatus(status.status) && (
              <Button type="button" variant="secondary" onClick={onRestart}>
                Start a new payment
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
            {onOpenCredit && purpose === 'credit' && (
              <Button type="button" variant="secondary" onClick={onOpenCredit}>
                {status.status === 'confirmed' ? 'View advance credit' : 'Go to advance credit'}
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
