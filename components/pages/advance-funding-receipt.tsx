'use client';

import { ArrowLeft } from 'lucide-react';
import { formatCedi } from '@/lib/format';
import { Card } from '@/components/ui/card';

type AdvanceFundingReceiptPageProps = {
  providerReference: string;
  grossChargeMinor: string;
  principalMinor: string;
  payerContributionMinor: string;
  distribution: Array<{ creditCategory: string; amountMinor: string }>;
  onBack: () => void;
};

export function AdvanceFundingReceiptPage({ providerReference, grossChargeMinor, principalMinor, payerContributionMinor, distribution, onBack }: AdvanceFundingReceiptPageProps) {
  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to advance credit
      </button>

      <Card className="flex flex-col items-center gap-1.5 p-6 text-center sm:p-8">
        <p className="text-sm text-ink-2">Advance Funding Receipt</p>
        <p className="text-3xl font-semibold tracking-tight tabular-nums text-ink sm:text-4xl">{formatCedi(grossChargeMinor, 'GHS')}</p>
        <p className="text-xs text-ink-2">Successfully paid · <span className="font-mono">{providerReference}</span></p>
      </Card>

      <Card className="p-5 sm:p-6">
        <dl className="flex flex-col divide-y divide-line">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-sm text-ink-2">Principal funded</dt>
            <dd className="text-sm font-semibold tabular-nums text-ink">{formatCedi(principalMinor, 'GHS')}</dd>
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
              <span className="text-ink-2">{d.creditCategory.charAt(0).toUpperCase() + d.creditCategory.slice(1)}</span>
              <span className="font-semibold tabular-nums text-ink">{formatCedi(d.amountMinor, 'GHS')}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
