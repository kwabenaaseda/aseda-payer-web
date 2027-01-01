'use client';

import { formatAmount } from '@/lib/amounts';
import type { PortalFeeDefinition } from '@/lib/portal-api';
import type { FundingDraft } from '@/lib/portal-types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, InlineNotice } from '@/components/ui/feedback';
import { StepTrail } from '@/components/ui/flow';

type AdvanceFundingReviewPageProps = {
  beneficiary: { id: number; firstName: string; lastName: string; organisationName: string };
  draft: FundingDraft;
  currency: string | null;
  feeDefinitions: PortalFeeDefinition[];
  busy: boolean;
  error: string;
  onBack: () => void;
  onConfirm: () => void;
};

function destinationLabel(feeDefinitionId: number | null, feeDefinitions: PortalFeeDefinition[]): string {
  if (feeDefinitionId === null) return 'General credit';
  return feeDefinitions.find((definition) => definition.id === feeDefinitionId)?.name ?? `Fee #${feeDefinitionId}`;
}

export function AdvanceFundingReviewPage({
  beneficiary,
  draft,
  currency,
  feeDefinitions,
  busy,
  error,
  onBack,
  onConfirm,
}: AdvanceFundingReviewPageProps) {
  const currencyFromDefinitions = currency ?? feeDefinitions[0]?.currency ?? null;

  return (
    <div className="flex flex-col gap-6">
      <BackLink label="Back to funding amount" onClick={onBack} />
      <StepTrail steps={['Amount', 'Review', 'Pay', 'Status']} current={2} label="Advance credit funding steps" />

      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">Review advance funding</h1>
        <p className="mt-1.5 text-sm text-ink-2">
          {beneficiary.firstName} {beneficiary.lastName} · {beneficiary.organisationName}
        </p>
      </header>

      {error && <InlineNotice tone="danger" title="Funding could not be started">{error}</InlineNotice>}

      <Card className="max-w-2xl p-5 sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Credit to add</h2>
        <dl className="mt-4 flex flex-col divide-y divide-line">
          {draft.distribution.map((line, index) => (
            <div key={`${line.feeDefinitionId ?? 'general'}-${index}`} className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">{destinationLabel(line.feeDefinitionId, feeDefinitions)}</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">
                {formatAmount(line.amountMinor, currencyFromDefinitions)}
              </dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 pt-3.5">
            <dt className="text-base font-semibold text-ink">Total credit</dt>
            <dd className="text-lg font-semibold tabular-nums text-ink">{formatAmount(draft.amountMinor, currencyFromDefinitions)}</dd>
          </div>
        </dl>
      </Card>

      <div className="max-w-2xl">
        <InlineNotice tone="neutral">
          A payer contribution is added to the amount you pay. The payment service confirms the exact total on the next step
          before you are sent to pay.
        </InlineNotice>
      </div>

      <Button type="button" size="lg" disabled={busy} onClick={onConfirm} className="w-full sm:w-auto sm:self-start sm:px-8">
        {busy ? 'Preparing payment…' : 'Continue to payment summary'}
      </Button>
    </div>
  );
}
