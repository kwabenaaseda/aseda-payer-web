import { formatCedi, formatPlainAmount } from './format';

export type MoneyAmount = { currency: string; amountMinor: string };

export function hasPositive(amounts: MoneyAmount[] | null | undefined): boolean {
  return (amounts ?? []).some((item) => BigInt(item.amountMinor) > 0n);
}

export function positiveAmounts(amounts: MoneyAmount[] | null | undefined): MoneyAmount[] {
  return (amounts ?? []).filter((item) => BigInt(item.amountMinor) > 0n);
}

/** Joins per-currency amounts without ever adding different currencies together. */
export function formatAmounts(amounts: MoneyAmount[] | null | undefined): string {
  return (amounts ?? []).map((item) => formatCedi(item.amountMinor, item.currency)).join(' · ');
}

export function formatAmount(amountMinor: string | bigint, currency?: string | null): string {
  return currency ? formatCedi(amountMinor, currency) : formatPlainAmount(amountMinor);
}

export function plural(count: number, singular: string, pluralForm: string = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
