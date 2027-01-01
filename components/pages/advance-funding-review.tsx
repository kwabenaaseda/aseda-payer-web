'use client';

import { ArrowLeft } from 'lucide-react';
import { formatCedi } from '@/lib/format';
import type { PortalFeeDefinition } from '@/lib/portal-api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';

type AdvanceFundingReviewPageProps = {
  amountMinor: string;
  payerContributionMinor: string;
  grossChargeMinor: string;
  organisationContributionMinor: string;
  organisationNetMinor: string;
  platformGrossMinor: string;
  distribution: Array<{ creditCategory: string | null; feeDefinitionId: number | null; amountMinor: string; currency: string }>;
  feeDefinitions: PortalFeeDefinition[];
  onBack: () => void;
  onConfirm: () => void;
  busy: boolean;
  error: string | null;
};

function distributionLabel(d: { creditCategory: string | null; feeDefinitionId: number | null }, feeDefinitions: PortalFeeDefinition[]): string {
  if (d.feeDefinitionId !== null) {
    const def = feeDefinitions.find((f) => f.id === d.feeDefinitionId);
    return def ? def.name : `Fee definition #${d.feeDefinitionId}`;
  }
  return 'General credit (unallocated)';
}

export function AdvanceFundingReviewPage({ amountMinor, payerContributionMinor, grossChargeMinor, distribution, feeDefinitions, onBack, onConfirm, busy, error }: AdvanceFundingReviewPageProps) {
  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </button>

      <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Advance Funding Review</h1>

      {error && <Notice tone="danger" role="alert">{error}</Notice>}

      <Card className="p-5 sm:p-6">
        <dl className="flex flex-col divide-y divide-line">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-sm text-ink-2">Principal funded</dt>
            <dd className="text-sm font-semibold tabular-nums text-ink">{formatCedi(amountMinor, 'GHS')}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-sm text-ink-2">Payer contribution (2%)</dt>
            <dd className="text-sm font-semibold tabular-nums text-ink">{formatCedi(payerContributionMinor, 'GHS')}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 pt-3.5">
            <dt className="text-base font-semibold text-ink">Total charged</dt>
            <dd className="text-lg font-semibold tabular-nums text-ink">{formatCedi(grossChargeMinor, 'GHS')}</dd>
          </div>
        </dl>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Credit distribution</h2>
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {distribution.map((d, i) => (
            <li key={i} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="min-w-0 truncate text-ink-2">{distributionLabel(d, feeDefinitions)}</span>
              <span className="shrink-0 font-semibold tabular-nums text-ink">{formatCedi(d.amountMinor, d.currency)}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Button type="button" size="lg" disabled={busy} onClick={onConfirm} className="w-full sm:w-auto sm:self-start sm:px-8">
        {busy ? 'Processing…' : 'Confirm and pay'}
      </Button>
    </div>
  );
}
