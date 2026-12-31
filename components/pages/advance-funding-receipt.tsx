'use client';

import { ArrowLeft } from 'lucide-react';
import { formatCedi } from '@/lib/format';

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
    <section className="space-y-space-lg">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to advance credit
      </button>
      <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 space-y-3 text-center">
        <p className="text-sm text-[var(--on-surface-variant)]">Advance Funding Receipt</p>
        <p className="font-headline-lg text-headline-lg tabular-nums text-[var(--on-surface)]">{formatCedi(grossChargeMinor, 'GHS')}</p>
        <p className="text-xs text-[var(--on-surface-variant)]">Successfully paid · {providerReference}</p>
      </div>
      <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-2">
        <div className="flex justify-between text-sm"><span className="text-[var(--on-surface-variant)]">Principal funded</span><span className="font-semibold">{formatCedi(principalMinor, 'GHS')}</span></div>
        <div className="flex justify-between text-sm"><span className="text-[var(--on-surface-variant)]">Payer contribution (2%)</span><span className="font-semibold">{formatCedi(payerContributionMinor, 'GHS')}</span></div>
        <div className="flex justify-between text-sm font-bold border-t border-[var(--outline-variant)] pt-3"><span>Total charged</span><span>{formatCedi(grossChargeMinor, 'GHS')}</span></div>
      </div>
      <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-2">
        <p className="text-sm font-semibold text-[var(--on-surface)]">Credit distribution</p>
        {distribution.map((d, i) => (
          <div key={i} className="flex justify-between text-sm">
            <span className="text-[var(--on-surface-variant)]">{d.creditCategory.charAt(0).toUpperCase() + d.creditCategory.slice(1)}</span>
            <span className="font-semibold">{formatCedi(d.amountMinor, 'GHS')}</span>
          </div>
        ))}
      </div>
    </section>
  );
}