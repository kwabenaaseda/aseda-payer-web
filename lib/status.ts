export type BadgeTone = 'settled' | 'partial' | 'pending' | 'error' | 'neutral';

export type StatusInfo = { label: string; tone: BadgeTone };

export function humanise(value: string): string {
  const spaced = value.replace(/[_-]+/g, ' ').trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : value;
}

export function obligationStatusInfo(status: string): StatusInfo {
  switch (status) {
    case 'outstanding':
      return { label: 'Outstanding', tone: 'partial' };
    case 'partially_paid':
      return { label: 'Partially paid', tone: 'partial' };
    case 'settled':
      return { label: 'Settled', tone: 'settled' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'neutral' };
    default:
      return { label: humanise(status), tone: 'neutral' };
  }
}

export function obligationStatusLabel(status: string): string {
  return obligationStatusInfo(status).label;
}

export function isOpenObligationStatus(status: string): boolean {
  return status === 'outstanding' || status === 'partially_paid';
}

export function dueStateLabel(dueState: string): string {
  switch (dueState) {
    case 'overdue':
      return 'Overdue';
    case 'due_today':
      return 'Due today';
    case 'upcoming':
      return 'Upcoming';
    case 'no_due_date':
      return 'No due date';
    default:
      return humanise(dueState);
  }
}

export function paymentStatusInfo(status: string | null | undefined): StatusInfo {
  switch (status) {
    case 'initiated':
      return { label: 'Started', tone: 'pending' };
    case 'pending':
      return { label: 'Pending', tone: 'pending' };
    case 'unresolved':
      return { label: 'Being verified', tone: 'pending' };
    case 'confirmed':
      return { label: 'Confirmed', tone: 'settled' };
    case 'failed':
      return { label: 'Failed', tone: 'error' };
    case 'expired':
      return { label: 'Expired', tone: 'neutral' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'neutral' };
    default:
      return { label: status ? humanise(status) : 'Not recorded', tone: 'neutral' };
  }
}

export function allocationStatusInfo(status: string | null | undefined): StatusInfo | null {
  if (status === null || status === undefined) return null;
  switch (status) {
    case 'none':
      return { label: 'Not started', tone: 'neutral' };
    case 'pending':
      return { label: 'Pending', tone: 'pending' };
    case 'completed':
      return { label: 'Applied', tone: 'settled' };
    case 'failed':
      return { label: 'Failed', tone: 'error' };
    default:
      return { label: humanise(status), tone: 'neutral' };
  }
}

export function transactionStatusInfo(status: string | null | undefined): StatusInfo {
  // Payment history entries use the same vocabulary as payment attempts.
  if (status === 'completed' || status === 'succeeded' || status === 'successful') return { label: 'Confirmed', tone: 'settled' };
  return paymentStatusInfo(status);
}

export const IN_FLIGHT_PAYMENT_STATUSES = ['initiated', 'pending', 'unresolved'] as const;

export function isPaymentInFlight(status: string | null | undefined): boolean {
  return !!status && (IN_FLIGHT_PAYMENT_STATUSES as readonly string[]).includes(status);
}

/** Statuses where a new payment is safe because the previous attempt definitely did not go through. */
export function isTerminalUnpaidStatus(status: string | null | undefined): boolean {
  return status === 'failed' || status === 'expired' || status === 'cancelled';
}

/** purchase_order.status is only pending or paid; paid is the completed state for the payer. */
export function purchaseStatusInfo(status: string | null | undefined): StatusInfo {
  switch (status) {
    case 'paid':
    case 'completed':
      return { label: 'Paid', tone: 'settled' };
    case 'pending':
      return { label: 'Pending payment', tone: 'pending' };
    default:
      return { label: status ? humanise(status) : 'Status unavailable', tone: 'neutral' };
  }
}

export function accessStatusInfo(status: string): StatusInfo {
  switch (status) {
    case 'active':
      return { label: 'Active', tone: 'settled' };
    case 'pending':
      return { label: 'Pending', tone: 'pending' };
    case 'suspended':
      return { label: 'Suspended', tone: 'error' };
    case 'revoked':
      return { label: 'Revoked', tone: 'neutral' };
    default:
      return { label: humanise(status), tone: 'neutral' };
  }
}
