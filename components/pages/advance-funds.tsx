'use client';

import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { formatCedi } from '@/lib/format';
import type { PortalCreditBalance, PortalFeeDefinition } from '@/lib/portal-api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';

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
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to advance credit
      </button>

      <header>
        <p className="text-sm text-ink-2">{beneficiary.organisationName}</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Add Advance Funds</h1>
        <p className="mt-1.5 text-sm text-ink-2 sm:text-base">
          Fund advance credit for {beneficiary.firstName} {beneficiary.lastName}.
        </p>
      </header>

      {error && <Notice tone="danger" role="alert">{error}</Notice>}

      <Card className="flex max-w-2xl flex-col gap-5 p-5 sm:p-6">
        <label className="flex flex-col gap-2 text-sm font-semibold text-ink">
          Funding amount (GHS)
          <Input
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="font-semibold tabular-nums"
          />
        </label>

        <div className="flex flex-col gap-3 border-t border-line pt-5">
          <div>
            <p className="text-sm font-semibold text-ink">Distribution</p>
            <p className="mt-1 text-sm text-ink-2">
              Allocate the funding amount across your organisation’s fee definitions, or leave unallocated as General credit.
            </p>
          </div>

          {feeDefinitions.length === 0 ? (
            <p className="text-sm text-ink-2">No active fee definitions are configured for this organisation. Funds can only be added as General credit.</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {feeDefinitions.map((d) => (
                <label key={d.id} className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-3 text-sm text-ink-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
                  <span className="truncate">{d.name}</span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={distribution[d.id] ?? ''}
                    onChange={(e) => setDistribution((draft) => ({ ...draft, [d.id]: e.target.value }))}
                    placeholder="0.00"
                    className="text-right tabular-nums sm:text-left"
                  />
                </label>
              ))}
            </div>
          )}

          <div className="border-t border-line pt-3">
            <label className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-3 text-sm text-ink-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
              <span className="truncate">General (unallocated)</span>
              <Input
                type="text"
                inputMode="decimal"
                value={distribution['general'] ?? ''}
                onChange={(e) => setDistribution((draft) => ({ ...draft, general: e.target.value }))}
                placeholder="0.00"
                className="text-right tabular-nums sm:text-left"
              />
            </label>
            {generalBalance && (
              <p className="mt-2 text-xs text-ink-2">
                Existing general credit: {formatCedi(generalBalance.balanceMinor, generalBalance.currency)}
              </p>
            )}
          </div>

          <p className="text-sm tabular-nums text-ink-2">
            Allocated: <span className="font-semibold text-ink">{formatCedi(String(distTotal), 'GHS')}</span> of{' '}
            <span className="font-semibold text-ink">{formatCedi(String(amountMinor), 'GHS')}</span>
          </p>
        </div>

        <Button type="button" size="lg" disabled={!valid || busy} onClick={handleSubmit} className="w-full sm:self-start sm:px-8">
          {busy ? 'Processing…' : 'Continue to review'}
        </Button>
      </Card>
    </div>
  );
}
