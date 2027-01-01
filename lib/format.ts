export function formatMinorUnits(minorUnits: string | bigint, currency: string): string {
  const value = typeof minorUnits === 'bigint' ? minorUnits : BigInt(minorUnits || '0');
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / 100n;
  const frac = abs % 100n;
  const formattedWhole = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formatted = `${formattedWhole}.${frac.toString().padStart(2, '0')}`;
  return `${negative ? '-' : ''}${currency} ${formatted}`;
}

/** Formats minor units with the local currency mark (GH₵ for GHS). Never changes the amount. */
export function formatCedi(amountMinor: string | bigint, currency: string = 'GHS'): string {
  const value = typeof amountMinor === 'bigint' ? amountMinor : BigInt(amountMinor || '0');
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / 100n;
  const minor = abs % 100n;
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const symbol = currency === 'GHS' ? 'GH₵' : `${currency} `;
  return `${negative ? '-' : ''}${symbol}${wholeStr}.${minor.toString().padStart(2, '0')}`;
}

/** Formats a plain decimal amount when the backend has not supplied a currency. */
export function formatPlainAmount(amountMinor: string | bigint): string {
  const value = typeof amountMinor === 'bigint' ? amountMinor : BigInt(amountMinor || '0');
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${frac}`;
}

export function formatCalendarDate(value: string | null | undefined, emptyLabel = 'No due date'): string {
  if (!value) return emptyLabel;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return value;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    return value;
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utc);
}

export function formatDateTime(value: string | null | undefined, emptyLabel = 'Not recorded'): string {
  if (!value) return emptyLabel;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }).format(date);
  return `${day}, ${time} UTC`;
}

const AMOUNT_INPUT = /^(0|[1-9]\d{0,11})(?:\.(\d{1,2}))?$/;

/** Parses a typed decimal amount ("50", "50.5", "50.25") into integer minor units without using floating point. */
export function parseAmountToMinor(value: string): string | null {
  const match = AMOUNT_INPUT.exec(value.trim());
  if (!match) return null;
  const fraction = (match[2] ?? '').padEnd(2, '0');
  return (BigInt(match[1]!) * 100n + BigInt(fraction)).toString();
}

/** Converts integer minor units into the decimal string used by amount inputs. */
export function minorToAmountInput(value: string): string {
  const amount = BigInt(value || '0');
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  return `${negative ? '-' : ''}${abs / 100n}.${(abs % 100n).toString().padStart(2, '0')}`;
}
