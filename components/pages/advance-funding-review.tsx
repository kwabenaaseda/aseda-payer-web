'use client';

import { ArrowLeft } from 'lucide-react';
import { formatCedi } from '@/lib/format';
import type { PortalFeeDefinition } from '@/lib/portal-api';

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

export function AdvanceFundingReviewPage({ amountMinor, payerContributionMinor, grossChargeMinor, organisationContributionMinor, organisationNetMinor, platformGrossMinor, distribution, feeDefinitions, onBack, onConfirm, busy, error }: AdvanceFundingReviewPageProps) {
  return (
    <section className="space-y-space-lg">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>
      <h1 className="font-headline-lg text-headline-lg text-[var(--on-surface)]">Advance Funding Review</h1>

      {error && <div role="alert" className="rounded-2xl border border-[var(--error)] bg-[var(--error-container)] p-4 text-sm text-[var(--on-error-container)]">{error}</div>}

      <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-3">
        <div className="flex justify-between text-sm"><span className="text-[var(--on-surface-variant)]">Principal funded</span><span className="font-semibold">{formatCedi(amountMinor, 'GHS')}</span></div>
        <div className="flex justify-between text-sm"><span className="text-[var(--on-surface-variant)]">Payer contribution (2%)</span><span className="font-semibold">{formatCedi(payerContributionMinor, 'GHS')}</span></div>
        <div className="flex justify-between text-sm font-bold border-t border-[var(--outline-variant)] pt-3"><span>Total charged</span><span>{formatCedi(grossChargeMinor, 'GHS')}</span></div>
      </div>

      <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-2">
        <p className="text-sm font-semibold text-[var(--on-surface)]">Credit distribution</p>
        {distribution.map((d, i) => (
          <div key={i} className="flex justify-between text-sm">
            <span className="text-[var(--on-surface-variant)]">{distributionLabel(d, feeDefinitions)}</span>
            <span className="font-semibold">{formatCedi(d.amountMinor, d.currency)}</span>
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={onConfirm}
        className="w-full rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? 'Processing…' : 'Confirm and pay'}
      </button>
    </section>
  );
}