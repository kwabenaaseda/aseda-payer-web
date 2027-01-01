'use client';

import { ArrowRight, ShieldCheck } from 'lucide-react';
import { formatAmount } from '@/lib/amounts';
import type { PortalCreditFundingResult, PortalFeeDefinition } from '@/lib/portal-api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InlineNotice } from '@/components/ui/feedback';
import { StepTrail } from '@/components/ui/flow';

type AdvanceFundingHandoffPageProps = {
  result: PortalCreditFundingResult;
  beneficiaryName: string;
  feeDefinitions: PortalFeeDefinition[];
  error: string;
  onContinue: (checkoutUrl: string) => void;
  onCheckStatus: () => void;
};

function destinationLabel(
  line: { feeDefinitionId: number | null; creditCategory: string | null },
  feeDefinitions: PortalFeeDefinition[],
): string {
  if (line.feeDefinitionId !== null) {
    return feeDefinitions.find((definition) => definition.id === line.feeDefinitionId)?.name ?? `Fee #${line.feeDefinitionId}`;
  }
  return 'General credit';
}

export function AdvanceFundingHandoffPage({
  result,
  beneficiaryName,
  feeDefinitions,
  error,
  onContinue,
  onCheckStatus,
}: AdvanceFundingHandoffPageProps) {
  const currency = result.currency;
  const totalMinor = result.grossChargeAmountMinor ?? result.amountMinor;

  return (
    <div className="flex flex-col gap-6">
      <StepTrail steps={['Amount', 'Review', 'Pay', 'Status']} current={3} label="Advance credit funding steps" />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong" aria-hidden="true">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-balance text-ink sm:text-2xl">Review before you pay</h1>
              <p className="mt-0.5 text-sm text-ink-2">Advance credit for {beneficiaryName}</p>
              <p className="mt-1 text-xs text-ink-2">
                Reference <span className="font-mono text-ink">{result.providerReference}</span>
              </p>
            </div>
          </div>

          {!result.checkoutUrl ? (
            <div className="mt-5">
              <InlineNotice tone="warning" title="No payment page link was returned">
                Check the payment status to see the provider&apos;s result. Do not start another funding payment while this one
                is being checked.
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
            {result.checkoutUrl ? (
              <Button type="button" size="lg" onClick={() => onContinue(result.checkoutUrl!)} className="w-full sm:w-auto sm:px-8">
                Continue to payment page
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : null}
            <Button type="button" size="lg" variant={result.checkoutUrl ? 'secondary' : 'primary'} onClick={onCheckStatus} className="w-full sm:w-auto">
              {result.checkoutUrl ? 'Check payment status instead' : 'Check payment status'}
            </Button>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Payment breakdown</h2>
            <dl className="mt-4 flex flex-col divide-y divide-line">
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Credit to add</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">{formatAmount(result.principalAmountMinor, currency)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Payer contribution</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">{formatAmount(result.payerContributionMinor, currency)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 pt-4">
                <dt className="text-base font-semibold text-ink">Total to pay</dt>
                <dd className="text-xl font-semibold tabular-nums text-ink">{formatAmount(totalMinor, currency)}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Credit distribution</h2>
            <ul className="mt-3 flex flex-col divide-y divide-line">
              {result.distribution.map((line, index) => (
                <li key={`${line.feeDefinitionId ?? 'general'}-${index}`} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <span className="min-w-0 truncate text-ink-2">{destinationLabel(line, feeDefinitions)}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">
                    {formatAmount(line.amountMinor, line.currency || currency)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
