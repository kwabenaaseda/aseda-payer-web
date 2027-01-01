import { ArrowLeft, CreditCard } from 'lucide-react';
import { formatCalendarDate } from '@/lib/format';
import type { PortalObligationDetail } from '@/lib/portal-api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';

interface PaymentReviewPageProps {
  obligation: PortalObligationDetail;
  checkoutAmount: string;
  creditAmount: string;
  creditCategory: string;
  checkoutBusy: boolean;
  checkoutError: string;
  onCheckoutAmountChange: (value: string) => void;
  onCreditAmountChange: (value: string) => void;
  onCreditCategoryChange: (value: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

function formatCedi(amountMinor: string, currency: string = 'GHS'): string {
  const units = BigInt(amountMinor);
  const whole = units / 100n;
  const minor = units % 100n;
  const minorStr = minor.toString().padStart(2, '0');
  const wholeStr = whole.toLocaleString('en-GH');
  return `GH₵${wholeStr}.${minorStr}`;
}

function decimalToMinor(value: string): string {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return '0';
  const fraction = (match[2] ?? '').padEnd(2, '0');
  return (BigInt(match[1]!) * 100n + BigInt(fraction || '0')).toString();
}

export function PaymentReviewPage({
  obligation,
  checkoutAmount,
  creditAmount,
  creditCategory,
  checkoutBusy,
  checkoutError,
  onCheckoutAmountChange,
  onCreditAmountChange,
  onCreditCategoryChange,
  onBack,
  onContinue,
}: PaymentReviewPageProps) {
  const principalMinor = decimalToMinor(checkoutAmount);
  const creditMinor = decimalToMinor(creditAmount);
  const newMoneyPrincipal = (BigInt(principalMinor) - BigInt(creditMinor)).toString();
  const payerContribution = (BigInt(newMoneyPrincipal) * 200n / 10000n).toString();
  const totalPayable = (BigInt(newMoneyPrincipal) + BigInt(payerContribution)).toString();

  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to obligation
      </button>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong" aria-hidden="true">
              <CreditCard className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">Review payment</h1>
              <p className="mt-0.5 truncate text-sm text-ink-2">
                {obligation.feeNameSnapshot} · {obligation.organisationName}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm text-ink-2">
            {obligation.beneficiary.firstName} {obligation.beneficiary.lastName} · {obligation.periodLabel}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4">
            <div>
              <dt className="text-sm text-ink-2">Outstanding</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">
                {formatCedi(obligation.outstandingMinor, obligation.currency)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-ink-2">Due date</dt>
              <dd className="mt-0.5 text-lg font-semibold text-ink">{formatCalendarDate(obligation.dueDate)}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-4 border-t border-line pt-6">
            <label className="flex flex-col gap-2 text-sm font-semibold text-ink">
              Amount towards obligation ({obligation.currency})
              <Input
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                max={minorToInput(obligation.outstandingMinor)}
                value={checkoutAmount}
                onChange={(event) => onCheckoutAmountChange(event.target.value)}
                className="font-semibold tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-2 text-sm font-semibold text-ink">
              Credit to apply (optional)
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={creditAmount}
                onChange={(event) => onCreditAmountChange(event.target.value)}
                className="font-semibold tabular-nums"
              />
            </label>

            {creditAmount && BigInt(decimalToMinor(creditAmount)) > 0n && (
              <label className="flex flex-col gap-2 text-sm font-semibold text-ink">
                Credit category
                <select
                  value={creditCategory}
                  onChange={(event) => onCreditCategoryChange(event.target.value)}
                  className="h-12 w-full rounded-control border border-line-2 bg-surface px-3 text-base text-ink transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                >
                  <option value="general">General</option>
                  <option value="feeding">Feeding</option>
                  <option value="tuition">Tuition</option>
                  <option value="stationery">Stationery</option>
                </select>
              </label>
            )}

            <p className="text-sm leading-6 text-ink-2">
              Enter the principal amount towards the obligation. A 2% payer contribution is added to calculate the total payable. The organisation&apos;s separate contribution is not shown as payer income. A partial amount is allowed when it does not exceed the outstanding balance.
            </p>

            <Notice tone="warning">This local checkout uses Paystack Test Mode. It will not charge real funds.</Notice>

            {checkoutError && (
              <Notice tone="danger" role="alert">{checkoutError}</Notice>
            )}

            <Button type="button" size="lg" disabled={checkoutBusy} onClick={onContinue} className="w-full sm:w-auto sm:self-start sm:px-8">
              {checkoutBusy ? 'Connecting to Paystack…' : 'Continue to Mobile Money'}
            </Button>
          </div>
        </Card>

        {checkoutAmount && BigInt(decimalToMinor(checkoutAmount)) > 0n && (
          <Card className="p-5 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-2">Payment breakdown</h2>
            <dl className="mt-4 flex flex-col divide-y divide-line">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Original obligation</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">
                  {formatCedi(obligation.originalAmountMinor, obligation.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Outstanding</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">
                  {formatCedi(obligation.outstandingMinor, obligation.currency)}
                </dd>
              </div>
              {creditAmount && BigInt(decimalToMinor(creditAmount)) > 0n && (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-sm text-ink-2">Credit applied</dt>
                  <dd className="text-sm font-semibold tabular-nums text-ink">
                    {formatCedi(decimalToMinor(creditAmount), obligation.currency)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Amount towards obligation</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">
                  {formatCedi(decimalToMinor(checkoutAmount), obligation.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Remaining principal</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">
                  {formatCedi(newMoneyPrincipal, obligation.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">Payer contribution (2%)</dt>
                <dd className="text-sm font-semibold tabular-nums text-ink">
                  {formatCedi(payerContribution, obligation.currency)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 pt-4">
                <dt className="text-base font-semibold text-ink">Total payable</dt>
                <dd className="text-xl font-semibold tabular-nums text-ink">
                  {formatCedi(totalPayable, obligation.currency)}
                </dd>
              </div>
            </dl>
          </Card>
        )}
      </div>
    </div>
  );
}

function minorToInput(value: string) {
  const amount = BigInt(value);
  return `${amount / 100n}.${String(amount % 100n).padStart(2, '0')}`;
}
