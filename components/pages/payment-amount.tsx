'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { CreditCard } from 'lucide-react';
import { formatCalendarDate, minorToAmountInput, parseAmountToMinor } from '@/lib/format';
import { formatAmounts } from '@/lib/amounts';
import { dueStateLabel, humanise } from '@/lib/status';
import type { PortalCreditBalance, PortalObligationDetail } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BackLink, ErrorNotice, InlineNotice } from '@/components/ui/feedback';
import { StepTrail } from '@/components/ui/flow';
import { Input } from '@/components/ui/input';

type CreditCategory = 'feeding' | 'tuition' | 'stationery' | 'general';

export type PaymentAmountSubmission = {
  amountMinor: string;
  creditAllocation?: { creditCategory: CreditCategory; amountMinor: string; feeDefinitionId?: number };
};

type CreditOption = {
  key: string;
  label: string;
  category: CreditCategory;
  feeDefinitionId?: number;
  balance: PortalCreditBalance;
};

const CREDIT_CATEGORIES: readonly string[] = ['feeding', 'tuition', 'stationery', 'general'];

function buildCreditOption(balance: PortalCreditBalance): CreditOption | null {
  if (BigInt(balance.balanceMinor) <= 0n) return null;
  const category = balance.creditCategory && CREDIT_CATEGORIES.includes(balance.creditCategory)
    ? (balance.creditCategory as CreditCategory)
    : balance.creditType === 'general'
      ? 'general'
      : null;
  if (!category) return null;
  const label = balance.creditType === 'general'
    ? 'General credit'
    : `Designated · ${balance.feeDefinitionName ?? humanise(category)}`;
  return {
    key: `${balance.creditType}|${balance.feeDefinitionId ?? ''}|${balance.creditCategory ?? ''}|${balance.currency}|${balance.feeDefinitionName ?? ''}`,
    label,
    category,
    feeDefinitionId: balance.feeDefinitionId ?? undefined,
    balance,
  };
}

type PaymentAmountPageProps = {
  obligation: PortalObligationDetail;
  creditBalances: PortalCreditBalance[] | null;
  creditError: boolean;
  onRetryCredit: () => void;
  busy: boolean;
  error: string;
  onBack: () => void;
  onSubmit: (input: PaymentAmountSubmission) => void;
};

export function PaymentAmountPage({
  obligation,
  creditBalances,
  creditError,
  onRetryCredit,
  busy,
  error,
  onBack,
  onSubmit,
}: PaymentAmountPageProps) {
  const [amountInput, setAmountInput] = useState(() => minorToAmountInput(obligation.outstandingMinor));
  const [selectedKey, setSelectedKey] = useState('');
  const [creditInput, setCreditInput] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const money = (amountMinor: string) => formatAmounts([{ currency: obligation.currency, amountMinor }]);
  const beneficiaryName = `${obligation.beneficiary.firstName} ${obligation.beneficiary.lastName}`;
  const reservedMinor =
    obligation.reservedMinor !== undefined && BigInt(obligation.reservedMinor) > 0n ? obligation.reservedMinor : null;
  const creditAllocatedMinor =
    obligation.creditAllocatedMinor !== undefined && BigInt(obligation.creditAllocatedMinor) > 0n
      ? obligation.creditAllocatedMinor
      : null;

  const { options, hiddenDesignatedNames } = useMemo(() => {
    const relevant = (creditBalances ?? []).filter((balance) => balance.currency === obligation.currency);
    const selectable = relevant
      .map(buildCreditOption)
      .filter((option): option is CreditOption => option !== null);
    const hidden = relevant
      .filter((balance) => balance.creditType === 'designated' && !balance.creditCategory && BigInt(balance.balanceMinor) > 0n)
      .map((balance) => balance.feeDefinitionName ?? 'a designated fee');
    return { options: selectable, hiddenDesignatedNames: hidden };
  }, [creditBalances, obligation.currency]);

  const selectedOption = options.find((option) => option.key === selectedKey) ?? null;
  const principalMinor = parseAmountToMinor(amountInput);
  const creditMinor = selectedOption ? parseAmountToMinor(creditInput) : null;

  const amountError = principalMinor === null
    ? 'Enter an amount like 50 or 50.00.'
    : BigInt(principalMinor) <= 0n
      ? 'Enter an amount greater than zero.'
      : BigInt(principalMinor) > BigInt(obligation.outstandingMinor)
        ? `You can pay up to ${money(obligation.outstandingMinor)}.`
        : '';

  let creditAmountError = '';
  if (selectedOption) {
    if (creditMinor === null) {
      creditAmountError = 'Enter a credit amount like 10 or 10.50.';
    } else if (BigInt(creditMinor) <= 0n) {
      creditAmountError = 'Enter a credit amount greater than zero, or choose not to use credit.';
    } else if (BigInt(creditMinor) > BigInt(selectedOption.balance.balanceMinor)) {
      creditAmountError = `This balance has ${money(selectedOption.balance.balanceMinor)} available.`;
    } else if (principalMinor !== null && BigInt(creditMinor) > BigInt(principalMinor)) {
      creditAmountError = 'Credit applied cannot be more than the amount towards this fee.';
    }
  }

  const isValid = !amountError && !creditAmountError;

  function handleSelectCredit(option: CreditOption | null) {
    if (!option) {
      setSelectedKey('');
      return;
    }
    setSelectedKey(option.key);
    const balanceMinor = BigInt(option.balance.balanceMinor);
    const cap = principalMinor !== null && BigInt(principalMinor) < balanceMinor ? BigInt(principalMinor) : balanceMinor;
    setCreditInput(minorToAmountInput(cap.toString()));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (!isValid || principalMinor === null) return;
    onSubmit({
      amountMinor: principalMinor,
      creditAllocation: selectedOption && creditMinor
        ? {
            creditCategory: selectedOption.category,
            amountMinor: creditMinor,
            ...(selectedOption.feeDefinitionId !== undefined ? { feeDefinitionId: selectedOption.feeDefinitionId } : {}),
          }
        : undefined,
    });
  }

  const showAmountError = showErrors || amountInput.trim() !== minorToAmountInput(obligation.outstandingMinor);

  return (
    <div className="flex flex-col gap-6">
      <BackLink label="Back to fee" onClick={onBack} />
      <StepTrail steps={['Fee', 'Amount', 'Review & pay', 'Status']} current={2} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong" aria-hidden="true">
              <CreditCard className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-balance text-ink sm:text-2xl">How much are you paying?</h1>
              <p className="mt-0.5 truncate text-sm text-ink-2">
                {obligation.feeNameSnapshot} · {obligation.organisationName}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm text-ink-2">
            {beneficiaryName} · {obligation.periodLabel} ·{' '}
            {obligation.dueDate ? formatCalendarDate(obligation.dueDate) : dueStateLabel(obligation.dueState)}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4">
            <div>
              <dt className="text-sm text-ink-2">Outstanding now</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">{money(obligation.outstandingMinor)}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-2">Fee status</dt>
              <dd className="mt-1">
                <Badge tone="partial">{obligation.status === 'partially_paid' ? 'Partially paid' : humanise(obligation.status)}</Badge>
              </dd>
            </div>
          </dl>

          {(reservedMinor !== null || creditAllocatedMinor !== null) && (
            <p className="mt-3 text-xs leading-5 text-ink-2">
              {reservedMinor !== null && `Includes ${money(reservedMinor)} held by active reservations. `}
              {creditAllocatedMinor !== null && `${money(creditAllocatedMinor)} of advance credit has already been applied to this fee. `}
              Your outstanding balance already accounts for these.
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5 border-t border-line pt-6" noValidate>
            <div className="flex flex-col gap-2">
              <label htmlFor="payment-amount" className="text-sm font-semibold text-ink">
                Amount towards this fee ({obligation.currency})
              </label>
              <Input
                id="payment-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amountInput}
                onChange={(event) => setAmountInput(event.target.value)}
                aria-invalid={showAmountError && !!amountError}
                aria-describedby="payment-amount-hint"
                className="text-lg font-semibold tabular-nums"
              />
              <p id="payment-amount-hint" className="text-xs leading-5 text-ink-2">
                Keep the full amount to pay everything, or enter a smaller part of the outstanding balance.
              </p>
              {showAmountError && amountError && <p role="alert" className="text-sm font-semibold text-danger">{amountError}</p>}
            </div>

            <fieldset className="flex flex-col gap-3 rounded-control border border-line bg-surface-2 p-4">
              <legend className="px-1 text-sm font-semibold text-ink">Apply advance credit (optional)</legend>

              {creditError ? (
                <ErrorNotice
                  title="Advance credit could not be loaded"
                  message="You can still pay this fee without applying credit."
                  onRetry={onRetryCredit}
                />
              ) : creditBalances === null ? (
                <p className="text-sm text-ink-2">Checking available advance credit…</p>
              ) : (
                <>
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
                    <input
                      type="radio"
                      name="credit-option"
                      className="mt-1 h-4 w-4 accent-[var(--brand-strong)]"
                      checked={selectedKey === ''}
                      onChange={() => handleSelectCredit(null)}
                    />
                    <span>
                      <span className="block font-semibold">Do not use credit on this payment</span>
                      <span className="block text-xs text-ink-2">You pay the amount above from your own funds.</span>
                    </span>
                  </label>

                  {options.map((option) => (
                    <label key={option.key} className="flex cursor-pointer items-start gap-3 text-sm text-ink">
                      <input
                        type="radio"
                        name="credit-option"
                        className="mt-1 h-4 w-4 accent-[var(--brand-strong)]"
                        checked={selectedKey === option.key}
                        onChange={() => handleSelectCredit(option)}
                      />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-semibold">{option.label}</span>
                          <span className="text-xs text-ink-2">
                            {formatAmounts([{ currency: option.balance.currency, amountMinor: option.balance.balanceMinor }])} available
                          </span>
                        </span>
                      </span>
                    </label>
                  ))}

                  {options.length === 0 && (
                    <p className="text-sm leading-6 text-ink-2">
                      {hiddenDesignatedNames.length > 0
                        ? `Designated credit for ${hiddenDesignatedNames.join(', ')} is not available to select on this payment. You can still continue without applying credit.`
                        : 'No advance credit is available to apply to this payment.'}
                    </p>
                  )}

                  {options.length > 0 && hiddenDesignatedNames.length > 0 && (
                    <p className="text-xs leading-5 text-ink-2">
                      Designated credit for {hiddenDesignatedNames.join(', ')} is not available to select on this payment.
                    </p>
                  )}
                </>
              )}

              {selectedOption && (
                <div className="flex flex-col gap-2 border-t border-line pt-3">
                  <label htmlFor="credit-amount" className="text-sm font-semibold text-ink">
                    Credit to apply ({obligation.currency})
                  </label>
                  <Input
                    id="credit-amount"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={creditInput}
                    onChange={(event) => setCreditInput(event.target.value)}
                    aria-invalid={showErrors && !!creditAmountError}
                    className="font-semibold tabular-nums"
                  />
                  {showErrors && creditAmountError && <p role="alert" className="text-sm font-semibold text-danger">{creditAmountError}</p>}
                </div>
              )}
            </fieldset>

            {error && <InlineNotice tone="danger" title="The payment could not be started">{error}</InlineNotice>}

            <Button type="submit" size="lg" disabled={busy} className="w-full sm:w-auto sm:self-start sm:px-8">
              {busy ? 'Preparing payment…' : 'Continue to payment summary'}
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Payment summary</h2>
          <dl className="mt-4 flex flex-col divide-y divide-line">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">Outstanding now</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{money(obligation.outstandingMinor)}</dd>
            </div>
            {creditAllocatedMinor !== null && (
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Advance credit already applied</dt>
                <dd className="text-sm font-semibold tabular-nums text-ok">{money(creditAllocatedMinor)}</dd>
              </div>
            )}
            {reservedMinor !== null && (
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Held by active reservations</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">{money(reservedMinor)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">Amount towards this fee</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{principalMinor ? money(principalMinor) : '—'}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">Credit to apply</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">
                {selectedOption ? (creditMinor ? money(creditMinor) : '—') : 'None'}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm leading-6 text-ink-2">
            Credit you apply reduces the amount you pay now. A payer contribution is added to the new amount, and the payment
            service confirms the exact total on the next step before you are sent to pay.
          </p>
        </Card>
      </div>
    </div>
  );
}
