'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { formatAmount, plural } from '@/lib/amounts';
import { formatPlainAmount, minorToAmountInput, parseAmountToMinor } from '@/lib/format';
import {
  cartCurrency,
  cartSubtotalMinor,
  generalCreditBalance,
  MAX_ITEM_QUANTITY,
  type CartLine,
} from '@/lib/portal-purchases';
import type { PortalCreditBalance } from '@/lib/portal-api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorNotice, InlineNotice } from '@/components/ui/feedback';
import { StepTrail } from '@/components/ui/flow';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

type PurchaseCheckoutPageProps = {
  lines: CartLine[];
  beneficiaries: Array<{ id: number; firstName: string; lastName: string }>;
  beneficiaryId: number | null;
  onBeneficiaryChange: (beneficiaryId: number) => void;
  creditBalances: PortalCreditBalance[] | null;
  creditError: boolean;
  onRetryCredit: () => void;
  busy: boolean;
  error: string;
  onQuantityChange: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
  onContinueShopping: () => void;
  onBack: () => void;
  onSubmit: (submission: { beneficiaryId: number; creditAmountMinor?: string }) => void;
};

function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.trunc(value)));
}

export function PurchaseCheckoutPage({
  lines,
  beneficiaries,
  beneficiaryId,
  onBeneficiaryChange,
  creditBalances,
  creditError,
  onRetryCredit,
  busy,
  error,
  onQuantityChange,
  onRemove,
  onContinueShopping,
  onBack,
  onSubmit,
}: PurchaseCheckoutPageProps) {
  const [useCredit, setUseCredit] = useState(false);
  const [creditInput, setCreditInput] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    setUseCredit(false);
    setCreditInput('');
    setShowErrors(false);
  }, [beneficiaryId]);

  const currency = cartCurrency(lines);
  const subtotalMinor = cartSubtotalMinor(lines, currency);
  const priced = lines.length > 0 && subtotalMinor !== null && currency !== null;
  const hasUnpricedItem = lines.some((line) => line.product.priceMinor === null || line.product.currency === null);
  const mixedCurrency = !hasUnpricedItem && currency === null;

  const money = (amountMinor: string) => (currency !== null ? formatAmount(amountMinor, currency) : formatPlainAmount(amountMinor));

  const subtotalBig = subtotalMinor !== null ? BigInt(subtotalMinor) : null;
  const generalCredit = generalCreditBalance(creditBalances, currency);
  const maxCredit = subtotalBig !== null && generalCredit < subtotalBig ? generalCredit : subtotalBig ?? generalCredit;
  const canOfferCredit = currency !== null && creditBalances !== null && !creditError && generalCredit > 0n && subtotalBig !== null;

  const creditMinor = useCredit ? parseAmountToMinor(creditInput) : null;
  const creditBalanceLabel = currency !== null ? formatAmount(generalCredit.toString(), currency) : '';
  const subtotalLabel = subtotalMinor !== null ? money(subtotalMinor) : null;

  let itemsIssue = '';
  if (lines.length > 0) {
    if (hasUnpricedItem) itemsIssue = 'Some items do not have a price from the shop service. Remove them or check back later.';
    else if (mixedCurrency) itemsIssue = 'Items in different currencies cannot be paid in one order. Remove an item to continue.';
  }

  let creditAmountError = '';
  if (useCredit) {
    if (creditMinor === null) {
      creditAmountError = 'Enter a credit amount like 10 or 10.50.';
    } else if (BigInt(creditMinor) === 0n) {
      creditAmountError = 'Enter a credit amount greater than zero, or choose not to use advance credit.';
    } else if (BigInt(creditMinor) > generalCredit) {
      creditAmountError = `This beneficiary has ${creditBalanceLabel} in general advance credit.`;
    } else if (subtotalBig !== null && BigInt(creditMinor) > subtotalBig) {
      creditAmountError = 'Credit applied cannot be more than the items total.';
    }
  }

  const beneficiaryError = beneficiaryId === null ? 'Choose who this purchase is for.' : '';
  const canSubmit = lines.length > 0 && !itemsIssue && !beneficiaryError && !creditAmountError;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (!canSubmit || beneficiaryId === null) return;
    onSubmit({
      beneficiaryId,
      ...(useCredit && creditMinor !== null ? { creditAmountMinor: creditMinor } : {}),
    });
  }

  if (lines.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <StepTrail steps={['Shop', 'Review', 'Payment', 'Status']} current={2} />
        <p className="text-sm text-ink-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-control font-semibold text-ink-2 underline-offset-2 hover:text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Back to shop
          </button>
        </p>
        <EmptyState
          title="Your cart is empty"
          icon={<ShoppingCart className="h-5 w-5" />}
          action={
            <Button type="button" onClick={onContinueShopping}>
              Browse the shop
            </Button>
          }
        >
          Add a product from the shop to review it here before paying.
        </EmptyState>
      </div>
    );
  }

  const itemCount = lines.reduce((total, line) => total + line.quantity, 0);

  return (
    <div className="flex flex-col gap-6">
      <StepTrail steps={['Shop', 'Review', 'Payment', 'Status']} current={2} />

      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          ← Back to shop
        </button>
      </div>

      <header>
        <p className="text-sm text-ink-2">Purchases</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance text-ink sm:text-3xl">Review your purchase</h1>
        <p className="mt-1.5 text-sm leading-6 text-pretty text-ink-2 sm:text-base">
          {plural(itemCount, 'item')} in your cart. Choose who this is for and whether to use general advance credit, then the
          payment service confirms the exact total.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex flex-col gap-6">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Items</h2>
              <button
                type="button"
                onClick={onContinueShopping}
                className="rounded-control text-sm font-semibold text-brand-strong underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                Add more
              </button>
            </div>

            <ul className="mt-4 flex flex-col divide-y divide-line">
              {lines.map((line) => {
                const { product, quantity } = line;
                const lineTotal =
                  product.priceMinor !== null && product.currency !== null
                    ? (BigInt(product.priceMinor) * BigInt(quantity)).toString()
                    : null;
                return (
                  <li key={product.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-ink">{product.name}</p>
                        <p className="mt-0.5 text-sm text-ink-2">
                          {product.priceMinor !== null ? `${formatAmount(product.priceMinor, product.currency)} each` : 'Price unavailable'}
                        </p>
                      </div>
                      <p className="shrink-0 text-base font-semibold tabular-nums text-ink">
                        {lineTotal !== null ? formatAmount(lineTotal, product.currency) : '—'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${product.name}`}
                        disabled={busy || quantity <= 1}
                        onClick={() => onQuantityChange(product.id, clampQuantity(quantity - 1))}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line-2 bg-surface text-ink transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <div className="w-16 shrink-0">
                        <Input
                          aria-label={`Quantity for ${product.name}`}
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          disabled={busy}
                          value={String(quantity)}
                          onChange={(event) => {
                            const digits = event.target.value.replace(/[^\d]/g, '');
                            onQuantityChange(product.id, clampQuantity(digits === '' ? 1 : Number(digits)));
                          }}
                          className="px-2 text-center font-semibold tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${product.name}`}
                        disabled={busy || quantity >= MAX_ITEM_QUANTITY}
                        onClick={() => onQuantityChange(product.id, clampQuantity(quantity + 1))}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line-2 bg-surface text-ink transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remove ${product.name} from cart`}
                        className="ml-auto inline-flex h-11 items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-brand-strong transition-colors duration-150 hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Who is this for?</h2>
            {beneficiaries.length === 1 ? (
              <p className="mt-3 text-base font-semibold text-ink">
                {beneficiaries[0].firstName} {beneficiaries[0].lastName}
              </p>
            ) : (
              <label className="mt-3 flex flex-col gap-2 text-sm font-semibold text-ink">
                Beneficiary
                <Select
                  value={beneficiaryId === null ? '' : String(beneficiaryId)}
                  disabled={busy}
                  onChange={(event) => onBeneficiaryChange(Number(event.target.value))}
                >
                  <option value="">Choose a beneficiary</option>
                  {beneficiaries.map((beneficiary) => (
                    <option key={beneficiary.id} value={beneficiary.id}>
                      {beneficiary.firstName} {beneficiary.lastName}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {showErrors && beneficiaryError && (
              <p role="alert" className="mt-2 text-sm font-semibold text-danger">
                {beneficiaryError}
              </p>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <fieldset className="flex flex-col gap-3">
              <legend className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Advance credit (optional)</legend>

              {currency === null ? (
                <p className="text-sm leading-6 text-ink-2">Resolve the items above to see available advance credit.</p>
              ) : creditError ? (
                <ErrorNotice
                  title="Advance credit could not be loaded"
                  message="You can still continue without applying credit."
                  onRetry={onRetryCredit}
                />
              ) : beneficiaryId === null ? (
                <p className="text-sm leading-6 text-ink-2">Choose a beneficiary to see the general advance credit available.</p>
              ) : creditBalances === null ? (
                <p className="text-sm text-ink-2">Checking available general advance credit…</p>
              ) : generalCredit === 0n ? (
                <p className="text-sm leading-6 text-ink-2">
                  No general advance credit is available for this beneficiary. Only general advance credit can be used for
                  purchases; designated credit stays with the fee it was added for.
                </p>
              ) : (
                <>
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
                    <input
                      type="radio"
                      name="purchase-credit"
                      className="mt-1 h-4 w-4 accent-[var(--brand-strong)]"
                      checked={!useCredit}
                      disabled={busy}
                      onChange={() => {
                        setUseCredit(false);
                        setCreditInput('');
                      }}
                    />
                    <span>
                      <span className="block font-semibold">Do not use advance credit</span>
                      <span className="block text-xs text-ink-2">You pay the full amount with money.</span>
                    </span>
                  </label>

                  {canOfferCredit && (
                    <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
                      <input
                        type="radio"
                        name="purchase-credit"
                        className="mt-1 h-4 w-4 accent-[var(--brand-strong)]"
                        checked={useCredit}
                        disabled={busy}
                        onChange={() => {
                          setUseCredit(true);
                          setCreditInput(minorToAmountInput(maxCredit.toString()));
                        }}
                      />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-semibold">Use general advance credit</span>
                          <span className="text-xs text-ink-2">{creditBalanceLabel} available</span>
                        </span>
                        <span className="block text-xs text-ink-2">
                          Only general advance credit can be used for purchases. Designated credit is not used.
                        </span>
                      </span>
                    </label>
                  )}

                  {useCredit && (
                    <div className="flex flex-col gap-2 border-t border-line pt-3">
                      <label htmlFor="purchase-credit-amount" className="text-sm font-semibold text-ink">
                        Credit to apply ({currency})
                      </label>
                      <Input
                        id="purchase-credit-amount"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        disabled={busy}
                        value={creditInput}
                        onChange={(event) => setCreditInput(event.target.value)}
                        aria-invalid={showErrors && !!creditAmountError}
                        className="font-semibold tabular-nums"
                      />
                      {showErrors && creditAmountError && (
                        <p role="alert" className="text-sm font-semibold text-danger">
                          {creditAmountError}
                        </p>
                      )}
                      <p className="text-xs leading-5 text-ink-2">
                        Up to {formatAmount(maxCredit.toString(), currency)} can be applied to this purchase.
                      </p>
                    </div>
                  )}
                </>
              )}
            </fieldset>
          </Card>
        </div>

        <Card className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Purchase summary</h2>
          <dl className="mt-4 flex flex-col divide-y divide-line">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">Items total (listed prices)</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">{subtotalLabel ?? '—'}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-ink-2">General advance credit to apply</dt>
              <dd className="text-sm font-semibold tabular-nums text-ink">
                {useCredit && creditMinor !== null && !creditAmountError ? money(creditMinor) : 'None'}
              </dd>
            </div>
          </dl>

          {itemsIssue && (
            <div className="mt-4">
              <InlineNotice tone="warning" title="This cart cannot be paid as one order">
                {itemsIssue}
              </InlineNotice>
            </div>
          )}

          <p className="mt-4 text-sm leading-6 text-ink-2">
            The payment service confirms the exact order total, any platform fee and the amount to pay on the next step
            before you are sent to pay. Purchases are not fee obligations and do not change your fee balances.
          </p>

          {error && (
            <div className="mt-4">
              <InlineNotice tone="danger" title="The purchase could not be started">
                {error}
              </InlineNotice>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5" noValidate>
            <Button type="submit" size="lg" disabled={busy || !!itemsIssue} className="w-full">
              {busy ? 'Checking your order…' : 'Continue to review'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
