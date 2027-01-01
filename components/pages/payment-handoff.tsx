'use client';

import { ArrowRight, ShieldCheck } from 'lucide-react';
import { formatAmounts } from '@/lib/amounts';
import type { PortalCheckoutResult } from '@/lib/portal-api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InlineNotice } from '@/components/ui/feedback';
import { StepTrail } from '@/components/ui/flow';

type PaymentHandoffProps = {
  checkout: PortalCheckoutResult;
  feeName: string;
  beneficiaryName: string;
  periodLabel: string;
  error: string;
  onContinue: (checkoutUrl: string) => void;
  onCheckStatus: () => void;
};

export function PaymentHandoffPage({
  checkout,
  feeName,
  beneficiaryName,
  periodLabel,
  error,
  onContinue,
  onCheckStatus,
}: PaymentHandoffProps) {
  const currency = checkout.currency;
  const money = (amountMinor: string) => formatAmounts([{ currency, amountMinor }]);
  const totalMinor = checkout.grossChargeAmountMinor ?? checkout.amountMinor;
  const creditApplied = checkout.creditAppliedMinor && BigInt(checkout.creditAppliedMinor) > 0n ? checkout.creditAppliedMinor : null;

  return (
    <div className="flex flex-col gap-6">
      <StepTrail steps={['Fee', 'Amount', 'Review & pay', 'Status']} current={3} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong" aria-hidden="true">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-balance text-ink sm:text-2xl">Review before you pay</h1>
              <p className="mt-0.5 text-sm text-ink-2">
                {feeName} · {beneficiaryName} · {periodLabel}
              </p>
              <p className="mt-1 text-xs text-ink-2">
                Reference <span className="font-mono text-ink">{checkout.providerReference}</span>
              </p>
            </div>
          </div>

          {checkout.replayed && (
            <InlineNotice tone="neutral">
              This payment request was already created earlier. It has not been started a second time.
            </InlineNotice>
          )}

          {!checkout.checkoutUrl ? (
            <div className="mt-5">
              <InlineNotice tone="warning" title="No payment page link was returned">
                Check the payment status to see the provider&apos;s result. Do not start another payment while this one is
                being checked.
              </InlineNotice>
            </div>
          ) : (
            <p className="mt-5 text-sm leading-6 text-ink-2">
              These amounts come from the payment service. Continue to Paystack&apos;s secure checkout page to pay. If you close
              that page without paying, check this payment&apos;s status before trying again.
            </p>
          )}

          {error && (
            <div className="mt-4">
              <InlineNotice tone="danger" title="Could not open the payment page">{error}</InlineNotice>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:flex-wrap">
            {checkout.checkoutUrl ? (
              <Button type="button" size="lg" onClick={() => onContinue(checkout.checkoutUrl!)} className="w-full sm:w-auto sm:px-8">
                Continue to payment page
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : null}
            <Button type="button" size="lg" variant={checkout.checkoutUrl ? 'secondary' : 'primary'} onClick={onCheckStatus} className="w-full sm:w-auto">
              {checkout.checkoutUrl ? 'Check payment status instead' : 'Check payment status'}
            </Button>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Payment breakdown</h2>
          <dl className="mt-4 flex flex-col divide-y divide-line">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">Amount towards this fee</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{money(checkout.principalAmountMinor)}</dd>
            </div>
            {creditApplied && (
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Advance credit applied</dt>
                <dd className="text-sm font-semibold tabular-nums text-ok">{money(creditApplied)}</dd>
              </div>
            )}
            {checkout.newMoneyPrincipalMinor !== undefined && (
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">New payment amount</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">{money(checkout.newMoneyPrincipalMinor)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">Payer contribution</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{money(checkout.payerContributionMinor)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 pt-4">
              <dt className="text-base font-semibold text-ink">Total to pay</dt>
              <dd className="text-xl font-semibold tabular-nums text-ink">{money(totalMinor)}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
