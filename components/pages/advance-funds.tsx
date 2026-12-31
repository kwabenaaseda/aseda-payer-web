'use client';

import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { formatCedi } from '@/lib/format';
import type { PortalCreditBalance, PortalFeeDefinition } from '@/lib/portal-api';

type AdvanceFundsPageProps = {
  beneficiary: { id: number; firstName: string; lastName: string; organisationName: string };
  creditBalances: PortalCreditBalance[];
  feeDefinitions: PortalFeeDefinition[];
  onBack: () => void;
  onSubmit: (input: { amountMinor: string; distribution: Array<{ amountMinor: string; feeDefinitionId: number | null }> }) => void;
  busy: boolean;
  error: string | null;
};

export function AdvanceFundsPage({ beneficiary, creditBalances, feeDefinitions, onBack, onSubmit, busy, error }: AdvanceFundsPageProps) {
  const [amount, setAmount] = useState('');
  const [distribution, setDistribution] = useState<Record<number | 'general', string>>({} as Record<number | 'general', string>);

  const amountMinor = amount.trim() ? Math.round(Number(amount) * 100) : 0;
  const distTotal = Object.values(distribution).reduce((s, v) => s + (v.trim() ? Math.round(Number(v) * 100) : 0), 0);
  const valid = amountMinor > 0 && distTotal === amountMinor;

  const generalBalance = creditBalances.find((c) => c.feeDefinitionId === null && c.creditType === 'general');

  const handleSubmit = () => {
    if (!valid) return;
    onSubmit({
      amountMinor: String(amountMinor),
      distribution: [
        ...feeDefinitions.map((d) => ({ amountMinor: String(Math.round(Number(distribution[d.id] ?? 0) * 100)), feeDefinitionId: d.id })),
        { amountMinor: String(Math.round(Number(distribution['general'] ?? 0) * 100)), feeDefinitionId: null },
      ].filter((d) => d.amountMinor !== '0'),
    });
  };

  return (
    <section className="space-y-space-lg">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to advance credit
      </button>
      <div>
        <p className="font-label-md text-label-md text-[var(--on-surface-variant)]">{beneficiary.organisationName}</p>
        <h1 className="font-headline-lg text-headline-lg text-[var(--on-surface)]">Add Advance Funds</h1>
        <p className="mt-1 text-sm text-[var(--on-surface-variant)]">Fund advance credit for {beneficiary.firstName} {beneficiary.lastName}.</p>
      </div>

      {error && <div role="alert" className="rounded-2xl border border-[var(--error)] bg-[var(--error-container)] p-4 text-sm text-[var(--on-error-container)]">{error}</div>}

      <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-4">
        <label className="block text-sm font-semibold text-[var(--on-surface)]">
          Funding amount (GHS)
          <input
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="mt-1.5 w-full rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-3 py-2 text-sm"
          />
        </label>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--on-surface)]">Distribution</p>
          <p className="text-xs text-[var(--on-surface-variant)]">Allocate the funding amount across your organisation’s fee definitions, or leave unallocated as General credit.</p>
          {feeDefinitions.length === 0 ? (
            <p className="text-sm text-[var(--on-surface-variant)]">No active fee definitions are configured for this organisation. Funds can only be added as General credit.</p>
          ) : (
            feeDefinitions.map((d) => (
              <label key={d.id} className="flex items-center gap-3 text-sm">
                <span className="w-32 text-[var(--on-surface-variant)]">{d.name}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={distribution[d.id] ?? ''}
                  onChange={(e) => setDistribution((draft) => ({ ...draft, [d.id]: e.target.value }))}
                  placeholder="0.00"
                  className="flex-1 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-3 py-2 text-sm"
                />
              </label>
            ))
          )}
          <label className="flex items-center gap-3 text-sm border-t border-[var(--outline-variant)] pt-2">
            <span className="w-32 text-[var(--on-surface-variant)]">General (unallocated)</span>
            <input
              type="text"
              inputMode="decimal"
              value={distribution['general'] ?? ''}
              onChange={(e) => setDistribution((draft) => ({ ...draft, general: e.target.value }))}
              placeholder="0.00"
              className="flex-1 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] px-3 py-2 text-sm"
            />
            {generalBalance && (
              <span className="text-xs text-[var(--on-surface-variant)]">Existing: {formatCedi(generalBalance.balanceMinor, generalBalance.currency)}</span>
            )}
          </label>
          <p className="text-xs text-[var(--on-surface-variant)]">
            Allocated: {formatCedi(String(distTotal), 'GHS')} of {formatCedi(String(amountMinor), 'GHS')}
          </p>
        </div>

        <button
          type="button"
          disabled={!valid || busy}
          onClick={handleSubmit}
          className="w-full rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy ? 'Processing…' : 'Continue to review'}
        </button>
      </div>
    </section>
  );
}
