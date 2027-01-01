export const PROVIDER_REFERENCE_PATTERN = /^ASEDA-[A-Za-z0-9-]{8,190}$/;

export type PortalPaymentPurpose = 'fee' | 'credit' | 'unknown';

export type PortalRoute =
  | { view: 'overview' }
  | { view: 'beneficiaries' }
  | { view: 'beneficiary'; beneficiaryId: number }
  | { view: 'obligation'; obligationId: number }
  | { view: 'payment'; obligationId: number }
  | { view: 'payment-status'; reference: string; purpose: PortalPaymentPurpose }
  | { view: 'payments' }
  | { view: 'transaction'; paymentId: number }
  | { view: 'advance-credit' }
  | { view: 'advance-credit-account'; beneficiaryId: number }
  | { view: 'advance-credit-fund'; beneficiaryId: number }
  | { view: 'products' }
  | { view: 'product'; productId: number }
  | { view: 'purchase-checkout' }
  | { view: 'purchases' }
  | { view: 'purchase'; purchaseOrderId: number }
  | { view: 'access' };

const POSITIVE_ID = /^[1-9]\d{0,15}$/;

function positiveId(value: string | null): number | null {
  if (!value || !POSITIVE_ID.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function purposeFromParam(value: string | null): PortalPaymentPurpose {
  return value === 'fee' || value === 'credit' ? value : 'unknown';
}

/** Serialises a screen into the query string used for deep links. Overview uses the bare path. */
export function portalRouteToSearch(route: PortalRoute): string {
  const params = new URLSearchParams();
  params.set('view', route.view);
  if (route.view === 'beneficiary' || route.view === 'advance-credit-account' || route.view === 'advance-credit-fund') {
    params.set('beneficiaryId', String(route.beneficiaryId));
  }
  if (route.view === 'obligation' || route.view === 'payment') params.set('obligationId', String(route.obligationId));
  if (route.view === 'transaction') params.set('paymentId', String(route.paymentId));
  if (route.view === 'product') params.set('productId', String(route.productId));
  if (route.view === 'purchase') params.set('purchaseOrderId', String(route.purchaseOrderId));
  if (route.view === 'payment-status') {
    params.set('reference', route.reference);
    if (route.purpose !== 'unknown') params.set('purpose', route.purpose);
  }
  return route.view === 'overview' ? '' : `?${params.toString()}`;
}

/** Reads a deep link back into a screen. Returns null for anything that is not a known portal link. */
export function parsePortalRoute(search: string): PortalRoute | null {
  const params = new URLSearchParams(search);
  const view = params.get('view');
  if (view === null) return search === '' ? { view: 'overview' } : null;

  switch (view) {
    case 'overview':
      return { view: 'overview' };
    case 'beneficiaries':
      return { view: 'beneficiaries' };
    case 'payments':
      return { view: 'payments' };
    case 'advance-credit':
      return { view: 'advance-credit' };
    case 'access':
      return { view: 'access' };
    case 'products':
      return { view: 'products' };
    case 'purchase-checkout':
      return { view: 'purchase-checkout' };
    case 'purchases':
      return { view: 'purchases' };
    case 'product': {
      const productId = positiveId(params.get('productId'));
      return productId === null ? null : { view: 'product', productId };
    }
    case 'purchase': {
      const purchaseOrderId = positiveId(params.get('purchaseOrderId'));
      return purchaseOrderId === null ? null : { view: 'purchase', purchaseOrderId };
    }
    case 'beneficiary': {
      const beneficiaryId = positiveId(params.get('beneficiaryId'));
      return beneficiaryId === null ? null : { view: 'beneficiary', beneficiaryId };
    }
    case 'obligation': {
      const obligationId = positiveId(params.get('obligationId'));
      return obligationId === null ? null : { view: 'obligation', obligationId };
    }
    case 'payment': {
      const obligationId = positiveId(params.get('obligationId'));
      return obligationId === null ? null : { view: 'payment', obligationId };
    }
    case 'transaction': {
      const paymentId = positiveId(params.get('paymentId'));
      return paymentId === null ? null : { view: 'transaction', paymentId };
    }
    case 'advance-credit-account': {
      const beneficiaryId = positiveId(params.get('beneficiaryId'));
      return beneficiaryId === null ? null : { view: 'advance-credit-account', beneficiaryId };
    }
    case 'advance-credit-fund': {
      const beneficiaryId = positiveId(params.get('beneficiaryId'));
      return beneficiaryId === null ? null : { view: 'advance-credit-fund', beneficiaryId };
    }
    case 'payment-status': {
      const reference = params.get('reference');
      if (!reference || !PROVIDER_REFERENCE_PATTERN.test(reference)) return null;
      return { view: 'payment-status', reference, purpose: purposeFromParam(params.get('purpose')) };
    }
    default:
      return null;
  }
}
