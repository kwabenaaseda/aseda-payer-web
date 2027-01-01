'use client';

import { useState, type FormEvent } from 'react';
import { formatAmount, formatAmounts } from '@/lib/amounts';
import { minorToAmountInput, parseAmountToMinor } from '@/lib/format';
import type { PortalCreditBalance, PortalFeeDefinition } from '@/lib/portal-api';
import type { FundingDraft } from '@/lib/portal-types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, ErrorNotice, InlineNotice, LoadingCard } from '@/components/ui/feedback';
import { StepTrail } from '@/components/ui/flow';
import { Input } from '@/components/ui/input';

type AdvanceFundsPageProps = {
  beneficiary: { id: number; firstName: string; lastName: string; organisationName: string };
  currency: string | null;
  creditBalances: PortalCreditBalance[] | null;
  feeDefinitions: PortalFeeDefinition[];
  feeDefinitionsLoading: boolean;
  feeDefinitionsError: boolean;
  initialDraft: FundingDraft | null;
  busy: boolean;
  error: string;
  onRetryFeeDefinitions: () => void;
  onBack: () => void;
  onSubmit: (draft: FundingDraft) => void;
};

function initialInputs(initialDraft: FundingDraft | null): Record<string, string> {
  if (!initialDraft) return {};
  const result: Record<string, string> = {};
  for (const line of initialDraft.distribution) {
    result[line.feeDefinitionId === null ? 'general' : `fee:${line.feeDefinitionId}`] = minorToAmountInput(line.amountMinor);
  }
  return result;
}

export function AdvanceFundsPage({
  beneficiary,
  currency,
  creditBalances,
  feeDefinitions,
  feeDefinitionsLoading,
  feeDefinitionsError,
  initialDraft,
  busy,
  error,
  onRetryFeeDefinitions,
  onBack,
  onSubmit,
}: AdvanceFundsPageProps) {
  const [amountInput, setAmountInput] = useState(() => (initialDraft ? minorToAmountInput(initialDraft.amountMinor) : ''));
  const [inputs, setInputs] = useState<Record<string, string>>(() => initialInputs(initialDraft));

  const activeFeeDefinitions = feeDefinitions.filter(
    (definition) => definition.status === 'active' && (currency === null || definition.currency === currency),
  );
  const rows: Array<{ key: string; feeDefinitionId: number | null; label: string; hint: string }> = [
    ...(feeDefinitionsError || feeDefinitionsLoading
      ? []
      : activeFeeDefinitions.map((definition) => ({
          key: `fee:${definition.id}`,
          feeDefinitionId: definition.id,
          label: definition.name,
          hint: 'Reserved for this fee',
        }))),
    { key: 'general', feeDefinitionId: null, label: 'General credit', hint: 'For any eligible fee' },
  ];

  const amountMinor = amountInput.trim() === '' ? null : parseAmountToMinor(amountInput);
  const amountError = amountInput.trim() === ''
    ? ''
    : amountMinor === null
      ? 'Enter an amount like 50 or 50.00.'
      : BigInt(amountMinor) <= 0n
        ? 'Enter a funding amount greater than zero.'
        : '';

  const parsedRows = rows.map((row) => {
    const raw = (inputs[row.key] ?? '').trim();
    return { ...row, raw, amountMinor: raw === '' ? '0' : parseAmountToMinor(raw) };
  });
  const invalidRow = parsedRows.find((row) => row.amountMinor === null);
  const allocatedMinor = parsedRows.reduce((total, row) => total + (row.amountMinor === null ? 0n : BigInt(row.amountMinor)), 0n);
  const amountMinorValue = amountMinor !== null && BigInt(amountMinor) > 0n ? BigInt(amountMinor) : null;
  const unallocatedMinor = amountMinorValue !== null ? amountMinorValue - allocatedMinor : null;

  let validationMessage = '';
  if (amountError) validationMessage = amountError;
  else if (invalidRow) validationMessage = 'Check the distribution amounts. Use amounts like 25 or 25.50.';
  else if (amountMinorValue === null) validationMessage = 'Enter a funding amount greater than zero.';
  else if (allocatedMinor > amountMinorValue) validationMessage = 'The distribution is more than the funding amount.';
  else if (allocatedMinor < amountMinorValue) {
    validationMessage = `Allocate the full funding amount. ${formatAmount(unallocatedMinor!.toString(), currency)} is still unallocated.`;
  }

  const isValid = validationMessage === '' && amountMinor !== null && amountMinorValue !== null && allocatedMinor === amountMinorValue;
  const hasAnyDistribution = parsedRows.some((row) => row.raw !== '');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValid || amountMinor === null) return;
    onSubmit({
      amountMinor,
      distribution: parsedRows
        .filter((row) => row.amountMinor !== null && row.amountMinor !== '0')
        .map((row) => ({ feeDefinitionId: row.feeDefinitionId, amountMinor: row.amountMinor as string })),
    });
  }

  const existingGeneral = creditBalances?.filter((balance) => balance.creditType === 'general' && balance.feeDefinitionId === null) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <BackLink label="Back to advance credit" onClick={onBack} />
      <StepTrail steps={['Amount', 'Review', 'Pay', 'Status']} current={1} label="Advance credit funding steps" />

      <header>
        <p className="text-sm text-ink-2">{beneficiary.organisationName}</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">Add advance funds</h1>
        <p className="mt-1.5 text-sm text-ink-2 sm:text-base">
          Add credit for {beneficiary.firstName} {beneficiary.lastName}, then choose which fees it is set aside for.
        </p>
      </header>

      {error && <InlineNotice tone="danger" title="Funding could not be started">{error}</InlineNotice>}

      <Card className="flex max-w-2xl flex-col gap-5 p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-2">
            <label htmlFor="funding-amount" className="text-sm font-semibold text-ink">
              Funding amount{currency ? ` (${currency})` : ''}
            </label>
            <Input
              id="funding-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={amountInput}
              onChange={(event) => setAmountInput(event.target.value)}
              placeholder="0.00"
              aria-invalid={!!amountError}
              className="text-lg font-semibold tabular-nums"
            />
            {amountError && <p role="alert" className="text-sm font-semibold text-danger">{amountError}</p>}
          </div>

          <div className="flex flex-col gap-3 border-t border-line pt-5">
            <div>
              <h2 className="text-sm font-semibold text-ink">Where should this credit go?</h2>
              <p className="mt-1 text-sm leading-6 text-ink-2">
                Split the amount across fee definitions, or leave it as General credit for any eligible fee.
              </p>
            </div>

            {feeDefinitionsLoading ? (
              <LoadingCard label="Loading fee options" rows={1} />
            ) : (
              <>
                {feeDefinitionsError && (
                  <ErrorNotice
                    title="Fee options could not be loaded"
                    message="You can still add General credit. Try again to choose a specific fee."
                    onRetry={onRetryFeeDefinitions}
                  />
                )}

                {!feeDefinitionsError && activeFeeDefinitions.length === 0 && (
                  <p className="text-sm leading-6 text-ink-2">
                    No active fee definitions are available to choose in this currency. You can add General credit.
                  </p>
                )}

                <div className="flex flex-col gap-3">
                  {rows.map((row) => (
                    <label key={row.key} className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-3 sm:grid-cols-[minmax(0,12rem)_9rem]">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{row.label}</span>
                        <span className="block text-xs text-ink-2">{row.hint}</span>
                      </span>
                      <Input
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        aria-label={`${row.label} amount`}
                        value={inputs[row.key] ?? ''}
                        onChange={(event) => setInputs((current) => ({ ...current, [row.key]: event.target.value }))}
                        placeholder="0.00"
                        className="text-right tabular-nums"
                      />
                    </label>
                  ))}
                </div>
              </>
            )}

            {existingGeneral.length > 0 && (
              <p className="text-xs leading-5 text-ink-2">
                Existing general credit:{' '}
                {formatAmounts(existingGeneral.map((balance) => ({ currency: balance.currency, amountMinor: balance.balanceMinor })))}
              </p>
            )}
          </div>

          <dl className="flex flex-col gap-1.5 rounded-control bg-surface-2 px-4 py-3 text-sm tabular-nums">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-2">Funding amount</dt>
              <dd className="font-semibold text-ink">{amountMinorValue !== null ? formatAmount(amountMinorValue.toString(), currency) : '—'}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-2">Allocated</dt>
              <dd className="font-semibold text-ink">{formatAmount(allocatedMinor.toString(), currency)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-ink-2">Left to allocate</dt>
              <dd className={`font-semibold ${unallocatedMinor !== null && unallocatedMinor < 0n ? 'text-danger' : 'text-ink'}`}>
                {unallocatedMinor !== null
                  ? formatAmount((unallocatedMinor < 0n ? -unallocatedMinor : unallocatedMinor).toString(), currency)
                  : '—'}
              </dd>
            </div>
          </dl>

          <p aria-live="polite" className={`text-sm font-semibold ${validationMessage ? 'text-ink-2' : 'sr-only'}`}>
            {validationMessage || 'Ready to review.'}
          </p>

          <Button type="submit" size="lg" disabled={!isValid || busy || !hasAnyDistribution} className="w-full sm:self-start sm:px-8">
            {busy ? 'Checking…' : 'Review funding'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
