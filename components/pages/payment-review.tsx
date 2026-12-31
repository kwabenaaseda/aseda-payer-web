import { formatCalendarDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, CreditCard, Receipt } from 'lucide-react';
import type { PortalObligationDetail } from '@/lib/portal-api';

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
    <section className="space-y-space-lg">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to obligation
      </button>

      <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-space-lg overflow-hidden">
        <div className="flex items-center gap-3 mb-space-md">
          <div className="w-10 h-10 rounded-full bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center shrink-0">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-headline-md text-headline-md text-on-surface">Review payment</h1>
            <p className="font-body-sm text-body-sm text-on-surface-variant">{obligation.feeNameSnapshot} · {obligation.organisationName}</p>
          </div>
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant">{obligation.beneficiary.firstName} {obligation.beneficiary.lastName} · {obligation.periodLabel}</p>

        <dl className="mt-space-md grid grid-cols-2 gap-space-md border-t border-outline-variant pt-space-md text-sm">
          <div>
            <dt className="font-body-sm text-body-sm text-on-surface-variant">Outstanding</dt>
            <dd className="font-title-lg text-title-lg tabular-nums text-on-surface">{formatCedi(obligation.outstandingMinor, obligation.currency)}</dd>
          </div>
          <div>
            <dt className="font-body-sm text-body-sm text-on-surface-variant">Due date</dt>
            <dd className="font-title-lg text-title-lg text-on-surface">{formatCalendarDate(obligation.dueDate)}</dd>
          </div>
        </dl>

        {checkoutAmount && BigInt(decimalToMinor(checkoutAmount)) > 0n && (
          <dl className="mt-space-md grid grid-cols-2 sm:grid-cols-3 gap-space-md border-t border-outline-variant pt-space-md text-sm">
            <div>
              <dt className="font-body-sm text-body-sm text-on-surface-variant">Original obligation</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatCedi(obligation.originalAmountMinor, obligation.currency)}</dd>
            </div>
            <div>
              <dt className="font-body-sm text-body-sm text-on-surface-variant">Outstanding</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatCedi(obligation.outstandingMinor, obligation.currency)}</dd>
            </div>
            {creditAmount && BigInt(decimalToMinor(creditAmount)) > 0n && (
              <div>
                <dt className="font-body-sm text-body-sm text-on-surface-variant">Credit applied</dt>
                <dd className="font-bold tabular-nums text-on-surface">{formatCedi(decimalToMinor(creditAmount), obligation.currency)}</dd>
              </div>
            )}
            <div>
              <dt className="font-body-sm text-body-sm text-on-surface-variant">Amount towards obligation</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatCedi(decimalToMinor(checkoutAmount), obligation.currency)}</dd>
            </div>
            <div>
              <dt className="font-body-sm text-body-sm text-on-surface-variant">Remaining principal</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatCedi(newMoneyPrincipal, obligation.currency)}</dd>
            </div>
            <div>
              <dt className="font-body-sm text-body-sm text-on-surface-variant">Payer contribution (2%)</dt>
              <dd className="font-bold tabular-nums text-on-surface">{formatCedi(payerContribution, obligation.currency)}</dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="font-body-sm text-body-sm text-on-surface-variant">Total payable</dt>
              <dd className="font-headline-sm text-headline-sm tabular-nums text-on-surface">{formatCedi(totalPayable, obligation.currency)}</dd>
            </div>
          </dl>
        )}

        <div className="mt-space-md space-y-space-md">
          <label className="block text-sm font-semibold text-on-surface">
            Amount towards obligation ({obligation.currency})
            <Input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              max={minorToInput(obligation.outstandingMinor)}
              value={checkoutAmount}
              onChange={(event) => onCheckoutAmountChange(event.target.value)}
              className="mt-1.5"
            />
          </label>

          <label className="block text-sm font-semibold text-on-surface">
            Credit to apply (optional)
            <Input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={creditAmount}
              onChange={(event) => onCreditAmountChange(event.target.value)}
              className="mt-1.5"
            />
          </label>

          {creditAmount && BigInt(decimalToMinor(creditAmount)) > 0n && (
            <label className="block text-sm font-semibold text-on-surface">
              Credit category
              <select
                value={creditCategory}
                onChange={(event) => onCreditCategoryChange(event.target.value)}
                className="mt-1.5 w-full h-11 rounded-lg bg-surface-container-lowest border border-outline-variant font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors px-3"
              >
                <option value="general">General</option>
                <option value="feeding">Feeding</option>
                <option value="tuition">Tuition</option>
                <option value="stationery">Stationery</option>
              </select>
            </label>
          )}

          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Enter the principal amount towards the obligation. A 2% payer contribution is added to calculate the total payable. The organisation&apos;s separate contribution is not shown as payer income. A partial amount is allowed when it does not exceed the outstanding balance.
          </p>
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">This local checkout uses Paystack Test Mode. It will not charge real funds.</p>

          {checkoutError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{checkoutError}</p>}

          <Button
            type="button"
            disabled={checkoutBusy}
            onClick={onContinue}
            className="w-full sm:w-auto"
          >
            {checkoutBusy ? 'Connecting to Paystack…' : 'Continue to Mobile Money'}
          </Button>
        </div>
      </div>
    </section>
  );
}

function minorToInput(value: string) {
  const amount = BigInt(value);
  return `${amount / 100n}.${String(amount % 100n).padStart(2, '0')}`;
}
