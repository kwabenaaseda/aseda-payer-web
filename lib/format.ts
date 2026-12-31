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

export function formatCedi(amountMinor: string | bigint, currency: string = 'GHS'): string {
  const value = typeof amountMinor === 'bigint' ? amountMinor : BigInt(amountMinor || '0');
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / 100n;
  const minor = abs % 100n;
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const symbol = currency === 'GHS' ? 'GH₵' : currency;
  return `${negative ? '-' : ''}${symbol}${wholeStr}.${minor.toString().padStart(2, '0')}`;
}
