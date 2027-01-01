import {
  normalizeProduct,
  normalizeProductPage,
  normalizePurchaseOrder,
  normalizePurchasePage,
  normalizePurchaseResult,
  type PortalProduct,
  type PortalProductPage,
  type PortalPurchaseOrder,
  type PortalPurchasePage,
  type PortalPurchaseRequest,
  type PortalPurchaseResult,
} from './portal-purchases';

export type {
  PortalProduct,
  PortalProductPage,
  PortalPurchaseOrder,
  PortalPurchasePage,
  PortalPurchaseRequest,
  PortalPurchaseResult,
};

export class PortalApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

async function portalRequest<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const code = payload?.error?.code ?? 'REQUEST_FAILED';
    const message = payload?.error?.message ?? 'Unable to complete request.';
    throw new PortalApiError(response.status, code, message);
  }
  return (payload?.data ?? payload) as T;
}

export type PortalPerson = {
  id: number;
  phoneE164: string;
  displayName: string | null;
};

export type OtpDeliveryChannel = 'email' | 'sms' | 'whatsapp' | 'local';

export type PortalOrganisation = {
  organisationId: number;
  name: string;
};

export type CurrencyAmount = {
  currency: string;
  amountMinor: string;
};

export type PortalOverview = {
  beneficiaryCount: number;
  outstandingByCurrency: CurrencyAmount[];
  overdueByCurrency: CurrencyAmount[];
  paidByCurrency: CurrencyAmount[];
  beneficiaries: Array<{
    beneficiaryId: number;
    firstName: string;
    lastName: string;
    externalReference: string | null;
    organisationId: number;
    organisationName: string;
    accessRoles: string[];
    accessProfile: 'primary_financial' | 'secondary_balance_and_obligations';
    overdueCount: number;
    outstandingByCurrency: CurrencyAmount[];
    paidByCurrency: CurrencyAmount[];
  }>;
  recentTransactions: PortalTransaction[];
};

export type PortalObligation = {
  id: number;
  feeNameSnapshot: string;
  periodLabel: string;
  dueDate: string | null;
  isOverdue: boolean;
  dueState: 'overdue' | 'due_today' | 'upcoming' | 'no_due_date';
  currency: string;
  originalAmountMinor: string;
  dueMinor: string;
  paidMinor?: string;
  outstandingMinor: string;
  status: 'outstanding' | 'partially_paid' | 'settled' | 'cancelled';
};

export type PortalBeneficiaryDetail = {
  beneficiary: {
    id: number;
    firstName: string;
    lastName: string;
    externalReference: string | null;
    organisationId: number;
    organisationName: string;
    organisationTimezone: string;
    accessProfile: 'primary_financial' | 'secondary_balance_and_obligations';
  };
  outstandingByCurrency: CurrencyAmount[];
  obligations: PortalObligation[];
  recentTransactions: PortalTransaction[];
};

export type PortalObligationDetail = PortalObligation & {
  beneficiary: { id: number; firstName: string; lastName: string };
  organisationName: string;
  accessProfile: 'primary_financial' | 'secondary_balance_and_obligations';
  adjustments: Array<{ id: number; amountDeltaMinor: string; reason: string; createdAt: string }>;
  allocations: Array<{ id: number; paymentId: number; amountMinor: string; createdAt: string }>;
  /** Credit already allocated to this fee. Included in outstandingMinor. */
  creditAllocatedMinor?: string;
  /** Amount held by active reservations. Included in outstandingMinor. */
  reservedMinor?: string;
  reservations?: Array<{ id?: number; amountMinor: string; status?: string | null; expiresAt?: string | null; createdAt?: string | null }>;
};

export type PortalTransaction = {
  id: number;
  amountMinor: string;
  currency: string;
  method: string;
  status: string;
  receivedAt: string;
  receiptNumber: string | null;
  beneficiary: { id: number; firstName: string; lastName: string };
};

export type PortalTransactionDetail = PortalTransaction & {
  organisationName: string;
  paymentReference: string | null;
  receiptIssuedAt: string | null;
  allocations: Array<{ id: number; obligationId: number; feeNameSnapshot: string; amountMinor: string }>;
  allocationStatus?: 'none' | 'pending' | 'completed' | 'failed';
  paymentStatus?: string;
  totalChargedMinor?: string;
  allocatedAmountMinor?: string;
  creditAppliedMinor?: string;
  newMoneyPrincipalMinor?: string;
  payerContributionMinor?: string | null;
  principalAmountMinor?: string;
  outstandingBalanceMinor?: string;
};

export type PortalCheckoutResult = {
  paymentRequestId: number;
  attemptId: number;
  providerReference: string;
  status: string;
  checkoutUrl?: string;
  replayed?: boolean;
  /** Gross amount the payer is charged. */
  amountMinor: string;
  currency: string;
  /** Obligation principal the payer is paying towards. */
  principalAmountMinor: string;
  /** Credit applied to this checkout. */
  creditAppliedMinor?: string;
  /** New-money principal after credit. */
  newMoneyPrincipalMinor?: string;
  /** Payer contribution (2% of principal), rounded down. */
  payerContributionMinor: string;
  /** Organisation contribution (2% of principal), not shown to the payer as income. */
  organisationContributionMinor: string;
  /** Organisation net receipt after its contribution. */
  organisationNetMinor: string;
  /** Payer + organisation contributions. */
  platformGrossMinor: string;
  grossChargeAmountMinor: string;
  obligationAmountMinor: string;
  platformFeeMinor: string;
};

export type PortalPaymentStatus = {
  providerReference: string;
  attemptId: number;
  organisationId: number;
  status: 'initiated' | 'pending' | 'unresolved' | 'confirmed' | 'failed' | 'expired' | 'cancelled';
  attemptStatus: string;
  amountMinor: string;
  currency: string;
  paymentId: number | null;
  safeFailureCode: string | null;
  allocationStatus?: 'none' | 'pending' | 'completed' | 'failed';
  receipt: PortalTransactionDetail | null;
};

export type PortalCreditBalance = {
  creditType: 'general' | 'designated';
  creditCategory: 'feeding' | 'tuition' | 'stationery' | 'general' | null;
  currency: string;
  balanceMinor: string;
  feeDefinitionId: number | null;
  feeDefinitionName: string | null;
};

export type PortalCreditHistoryEntry = {
  id: number;
  creditType: 'general' | 'designated';
  creditCategory: 'feeding' | 'tuition' | 'stationery' | 'general' | null;
  currency: string;
  amountDeltaMinor: string;
  feeDefinitionId: number | null;
  createdAt: string;
};

export type PortalFeeDefinition = {
  id: number;
  name: string;
  description: string | null;
  currency: string;
  amountMinor: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  status: string;
};

export type PortalAccessRelationship = {
  id: number;
  accessRole: 'payer' | 'beneficiary';
  grantMethod: string;
  status: 'pending' | 'active' | 'suspended' | 'revoked';
  createdAt: string;
  revokedAt: string | null;
  beneficiary: { id: number; firstName: string; lastName: string; externalReference: string | null };
  organisation: { id: number; name: string };
};

export function getOtpDeliveryChannels() {
  return portalRequest<{ channels: OtpDeliveryChannel[] }>('/api/v1/portal/auth/channels');
}

export function requestOtp(phone: string, channel: OtpDeliveryChannel) {
  return portalRequest<{ challengeId: number; phoneE164: string; expiresAt: string; resendAvailableAt: string }>(
    '/api/v1/portal/auth/otp/request',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, channel }) },
  );
}

export function getLocalOtp(challengeId: number) {
  if (process.env.NODE_ENV !== 'development' || process.env.NEXT_PUBLIC_PAYER_OTP_TEST_MODE !== 'true') {
    return Promise.reject(new Error('Local OTP outbox is not enabled.'));
  }
  return portalRequest<{ code: string }>(`/api/v1/portal/dev/outbox/otp/${challengeId}`);
}

export function verifyOtp(challengeId: number, code: string) {
  return portalRequest<{ person: PortalPerson; sessionExpiresAt: string; sessionToken: string }>(
    '/api/v1/portal/auth/otp/verify',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ challengeId, code }) },
  );
}

export function logoutPortal(token?: string) {
  return portalRequest<{ loggedOut: boolean }>('/api/v1/portal/auth/logout', { method: 'POST' }, token);
}

export function getPortalMe(token?: string) {
  return portalRequest<{ person: PortalPerson; activeOrganisationId: number | null }>('/api/v1/portal/me', {}, token);
}

export function getPortalOrganisations(token?: string) {
  return portalRequest<{ organisations: PortalOrganisation[] }>('/api/v1/portal/organisations', {}, token);
}

export function setPortalActiveOrganisation(organisationId: number, token?: string) {
  return portalRequest<{ activeOrganisationId: number }>('/api/v1/portal/active-organisation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ organisationId }),
  }, token);
}

export function getPortalOverview(token?: string) {
  return portalRequest<PortalOverview>('/api/v1/portal/overview', {}, token);
}

export function getPortalBeneficiary(beneficiaryId: number, token?: string) {
  return portalRequest<PortalBeneficiaryDetail>(`/api/v1/portal/beneficiaries/${beneficiaryId}`, {}, token);
}

export function getPortalObligation(obligationId: number, token?: string) {
  return portalRequest<PortalObligationDetail>(`/api/v1/portal/obligations/${obligationId}`, {}, token);
}

export type PortalCreditAllocationInput = {
  creditCategory: 'feeding' | 'tuition' | 'stationery' | 'general';
  amountMinor: string;
  feeDefinitionId?: number;
};

export function initiatePortalCheckout(input: { obligationId: number; amountMinor: string; idempotencyKey: string; creditAllocation?: PortalCreditAllocationInput }, token?: string) {
  return portalRequest<PortalCheckoutResult>('/api/v1/portal/payments/checkout', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  }, token);
}

export function getPortalPaymentStatus(providerReference: string, token?: string) {
  return portalRequest<PortalPaymentStatus>(`/api/v1/portal/payments/${encodeURIComponent(providerReference)}`, {}, token);
}

export function resolvePortalPaymentAttempt(attemptId: number, fields: { action: 'mark_failed' | 'retry'; reason: string; idempotencyKey?: string }, token?: string) {
  return portalRequest<{ attemptId: number; paymentRequestId: number; status: string; action: 'mark_failed' | 'retry'; changed: boolean }>(`/api/v1/portal/payments/attempts/${attemptId}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  }, token);
}

export function listPortalTransactions(params: { beneficiaryId?: number; limit?: number; offset?: number } = {}, token?: string) {
  const qs = new URLSearchParams();
  if (params.beneficiaryId) qs.set('beneficiaryId', String(params.beneficiaryId));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset !== undefined) qs.set('offset', String(params.offset));
  const query = qs.toString();
  return portalRequest<{ items: PortalTransaction[]; total: number }>(`/api/v1/portal/transactions${query ? `?${query}` : ''}`, {}, token);
}

export function getPortalTransaction(paymentId: number, token?: string) {
  return portalRequest<PortalTransactionDetail>(`/api/v1/portal/transactions/${paymentId}`, {}, token);
}

export function getPortalReceipt(paymentId: number, token?: string) {
  return portalRequest<PortalTransactionDetail>(`/api/v1/portal/receipts/${paymentId}`, {}, token);
}

export function getPortalCreditBalances(beneficiaryId: number, token?: string) {
  return portalRequest<PortalCreditBalance[]>(`/api/v1/portal/credit/balances?beneficiaryId=${beneficiaryId}`, {}, token);
}

export function getPortalCreditHistory(params: { beneficiaryId: number; creditType?: 'general' | 'designated'; creditCategory?: 'feeding' | 'tuition' | 'stationery' | 'general'; limit?: number; cursor?: number }, token?: string) {
  const qs = new URLSearchParams();
  qs.set('beneficiaryId', String(params.beneficiaryId));
  if (params.creditType) qs.set('creditType', params.creditType);
  if (params.creditCategory) qs.set('creditCategory', params.creditCategory);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.cursor !== undefined) qs.set('cursor', String(params.cursor));
  return portalRequest<{ entries: PortalCreditHistoryEntry[]; nextCursor: string | null }>(`/api/v1/portal/credit/history?${qs.toString()}`, {}, token);
}

export type PortalCreditFundingResult = {
  paymentRequestId: number;
  attemptId: number;
  providerReference: string;
  status: string;
  amountMinor: string;
  currency: string;
  principalAmountMinor: string;
  payerContributionMinor: string;
  organisationContributionMinor: string;
  organisationNetMinor: string;
  platformGrossMinor: string;
  grossChargeAmountMinor: string;
  platformFeeMinor: string;
  checkoutUrl?: string;
  distribution: Array<{ creditCategory: string | null; feeDefinitionId: number | null; amountMinor: string; currency: string }>;
};

export function initiatePortalCreditFunding(input: { beneficiaryId: number; amountMinor: string; idempotencyKey: string; distribution: Array<{ amountMinor: string; feeDefinitionId: number | null }> }, token?: string) {
  return portalRequest<PortalCreditFundingResult>('/api/v1/portal/credit/fund', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  }, token);
}

export function getPortalFeeDefinitions(beneficiaryId: number, token?: string) {
  return portalRequest<PortalFeeDefinition[]>(`/api/v1/portal/fee-definitions?beneficiaryId=${beneficiaryId}`, {}, token);
}

export function listPortalAccess(token?: string) {
  return portalRequest<PortalAccessRelationship[]>('/api/v1/portal/access', {}, token);
}

function paginationQuery(params: { limit?: number; cursor?: string }): string {
  const qs = new URLSearchParams();
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.cursor) qs.set('cursor', params.cursor);
  const query = qs.toString();
  return query ? `?${query}` : '';
}

export function listPortalProducts(params: { limit?: number; cursor?: string } = {}, token?: string) {
  return portalRequest<unknown>(`/api/v1/portal/products${paginationQuery(params)}`, {}, token).then(normalizeProductPage);
}

export function getPortalProduct(productId: number, token?: string) {
  return portalRequest<unknown>(`/api/v1/portal/products/${productId}`, {}, token).then((raw) => {
    const product = normalizeProduct(raw);
    if (!product) throw new Error('The product could not be read from the shop service.');
    return product;
  });
}

export function createPortalPurchase(input: PortalPurchaseRequest, token?: string) {
  return portalRequest<unknown>('/api/v1/portal/purchases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }, token).then(normalizePurchaseResult);
}

export function listPortalPurchases(params: { limit?: number; cursor?: string } = {}, token?: string) {
  return portalRequest<unknown>(`/api/v1/portal/purchases${paginationQuery(params)}`, {}, token).then(normalizePurchasePage);
}

export function getPortalPurchase(purchaseOrderId: number, token?: string) {
  return portalRequest<unknown>(`/api/v1/portal/purchases/${purchaseOrderId}`, {}, token).then((raw) => {
    const order = normalizePurchaseOrder(raw);
    if (order.id === null) order.id = purchaseOrderId;
    return order;
  });
}
