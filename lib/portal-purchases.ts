import { humanise, purchaseStatusInfo } from './status';
import type { PortalCreditBalance } from './portal-api';

export type PortalProduct = {
  id: number;
  name: string;
  description: string | null;
  currency: string | null;
  /** Unit price in integer minor units, exactly as returned by the shop service. */
  priceMinor: string | null;
};

export type PortalProductPage = {
  items: PortalProduct[];
  nextCursor: string | null;
};

export type PortalPurchaseItemInput = {
  productId: number;
  quantity: number;
};

/** Request body for POST /api/v1/portal/purchases. Prices are never sent; the server computes every amount. */
export type PortalPurchaseRequest = {
  beneficiaryId: number;
  items: PortalPurchaseItemInput[];
  creditAmountMinor?: string;
  idempotencyKey: string;
};

export type PortalPurchaseItem = {
  productId: number | null;
  name: string;
  quantity: number | null;
  unitAmountMinor: string | null;
  lineTotalMinor: string | null;
};

export type PortalPurchaseCreditApplication = {
  id: number | null;
  amountMinor: string;
  reason: string | null;
  createdAt: string | null;
};

export type PortalPurchaseReceipt = {
  id: number | null;
  /** Null for a purchase paid entirely with advance credit. */
  paymentId: number | null;
  receiptNumber: string | null;
  method: string | null;
  amountMinor: string | null;
  creditAppliedMinor: string | null;
  currency: string | null;
  issuedAt: string | null;
};

export type PortalPurchasePayment = {
  id: number | null;
  status: string | null;
  method: string | null;
  amountMinor: string | null;
  currency: string | null;
  providerReference: string | null;
  checkoutUrl: string | null;
};

export type PortalPurchaseTotals = {
  itemsMinor: string | null;
  creditAppliedMinor: string | null;
  totalMinor: string | null;
  platformFeeMinor: string | null;
  /** Gross amount charged through the payment provider, including the platform fee. */
  paymentAmountMinor: string | null;
};

export type PortalPurchaseOrder = {
  id: number | null;
  status: string | null;
  currency: string | null;
  beneficiaryName: string | null;
  items: PortalPurchaseItem[];
  totals: PortalPurchaseTotals;
  paymentRequest: PortalPurchasePayment | null;
  payment: PortalPurchasePayment | null;
  receipt: PortalPurchaseReceipt | null;
  creditApplications: PortalPurchaseCreditApplication[];
  providerReference: string | null;
  checkoutUrl: string | null;
  createdAt: string | null;
  paidAt: string | null;
  alreadyReconciled: boolean;
};

export type PortalPurchaseResult = {
  order: PortalPurchaseOrder;
  providerReference: string | null;
  checkoutUrl: string | null;
  alreadyReconciled: boolean;
};

export type PortalPurchasePage = {
  items: PortalPurchaseOrder[];
  nextCursor: string | null;
};

export type CartLine = {
  product: PortalProduct;
  quantity: number;
};

export type PortalPendingPurchase = {
  purchaseOrderId: number;
  providerReference: string;
  request: PortalPurchaseRequest;
  lines: CartLine[];
};

export const MAX_ITEM_QUANTITY = 99;
export const CREDIT_HOLD_MINUTES = 30;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as UnknownRecord) : null;
}

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function pickString(record: UnknownRecord | null, keys: readonly string[]): string | null {
  if (!record) return null;
  for (const key of keys) {
    const value = nonEmptyString(record[key]);
    if (value !== null) return value;
  }
  return null;
}

function pickMinor(record: UnknownRecord | null, keys: readonly string[]): string | null {
  if (!record) return null;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return value.trim();
    if (typeof value === 'number' && Number.isInteger(value)) return String(value);
  }
  return null;
}

function pickPositiveInt(record: UnknownRecord | null, keys: readonly string[]): number | null {
  if (!record) return null;
  for (const key of keys) {
    const value = record[key];
    const text = typeof value === 'number' && Number.isInteger(value) ? String(value) : typeof value === 'string' ? value.trim() : '';
    if (/^[1-9]\d{0,15}$/.test(text)) {
      const parsed = Number(text);
      if (Number.isSafeInteger(parsed)) return parsed;
    }
  }
  return null;
}

function pickCount(record: UnknownRecord | null, keys: readonly string[]): number | null {
  if (!record) return null;
  for (const key of keys) {
    const value = record[key];
    const text = typeof value === 'number' && Number.isInteger(value) ? String(value) : typeof value === 'string' ? value.trim() : '';
    if (/^[1-9]\d{0,9}$/.test(text)) {
      const parsed = Number(text);
      if (Number.isSafeInteger(parsed)) return parsed;
    }
  }
  return null;
}

function firstNonNull<T>(values: ReadonlyArray<T | null | undefined>): T | null {
  for (const value of values) if (value !== null && value !== undefined) return value;
  return null;
}

export function normalizeProduct(raw: unknown): PortalProduct | null {
  const root = asRecord(raw);
  if (!root) return null;
  const record = asRecord(root.product) ?? asRecord(root.item) ?? root;
  const id = pickPositiveInt(record, ['id', 'productId']);
  if (id === null) return null;
  const price = asRecord(record.price) ?? asRecord(record.unitPrice);
  return {
    id,
    name: pickString(record, ['name', 'productName', 'title']) ?? `Product #${id}`,
    description: pickString(record, ['description', 'details', 'summary']),
    currency: pickString(record, ['currency', 'currencyCode']) ?? pickString(price, ['currency', 'currencyCode']),
    priceMinor:
      pickMinor(record, ['priceMinor', 'unitAmountMinor', 'amountMinor', 'priceAmountMinor']) ??
      pickMinor(price, ['amountMinor', 'minor']),
  };
}

export function normalizeProductPage(raw: unknown): PortalProductPage {
  if (Array.isArray(raw)) {
    return { items: raw.map(normalizeProduct).filter(isPresent), nextCursor: null };
  }
  const root = asRecord(raw) ?? {};
  let list: unknown[] = [];
  for (const key of ['items', 'products', 'entries', 'results']) {
    const value = root[key];
    if (Array.isArray(value)) {
      list = value;
      break;
    }
  }
  return {
    items: list.map(normalizeProduct).filter(isPresent),
    nextCursor: pickString(root, ['nextCursor', 'next_cursor']),
  };
}

function normalizePaymentRecord(raw: unknown): PortalPurchasePayment | null {
  const record = asRecord(raw);
  if (!record) return null;
  const checkout = asRecord(record.checkout) ?? asRecord(record.authorization);
  const recognizable = ['id', 'status', 'amountMinor', 'providerReference', 'checkoutUrl', 'reference', 'attemptId', 'paymentRequestId'].some(
    (key) => record[key] !== undefined,
  );
  if (!recognizable) return null;
  return {
    id: pickPositiveInt(record, ['id', 'paymentRequestId', 'attemptId']),
    status: pickString(record, ['status', 'paymentStatus', 'attemptStatus']),
    method: pickString(record, ['method', 'paymentMethod']),
    amountMinor: pickMinor(record, ['amountMinor', 'amount', 'grossChargeAmountMinor', 'totalMinor']),
    currency: pickString(record, ['currency', 'currencyCode']),
    providerReference:
      pickString(record, ['providerReference', 'paymentReference', 'reference']) ??
      pickString(checkout, ['providerReference', 'reference']),
    checkoutUrl:
      pickString(record, ['checkoutUrl', 'authorizationUrl', 'paymentUrl', 'url']) ??
      pickString(checkout, ['checkoutUrl', 'authorizationUrl', 'url']),
  };
}

function normalizeReceipt(raw: UnknownRecord | null): PortalPurchaseReceipt | null {
  if (!raw) return null;
  const paymentIdValue = raw.paymentId ?? raw.payment_id;
  const paymentId = typeof paymentIdValue === 'number' && Number.isInteger(paymentIdValue) && paymentIdValue > 0 ? paymentIdValue : null;
  const hasPaymentIdField = Object.prototype.hasOwnProperty.call(raw, 'paymentId') || Object.prototype.hasOwnProperty.call(raw, 'payment_id');
  const receipt: PortalPurchaseReceipt = {
    id: pickPositiveInt(raw, ['id', 'receiptId']),
    paymentId,
    receiptNumber: pickString(raw, ['receiptNumber', 'number', 'receiptReference']),
    method: pickString(raw, ['method', 'paymentMethod']),
    amountMinor: pickMinor(raw, ['amountMinor', 'totalMinor']),
    creditAppliedMinor: pickMinor(raw, ['creditAppliedMinor']),
    currency: pickString(raw, ['currency', 'currencyCode']),
    issuedAt: pickString(raw, ['issuedAt', 'createdAt', 'issued_at']),
  };
  const recognizable =
    hasPaymentIdField ||
    receipt.id !== null ||
    receipt.receiptNumber !== null ||
    receipt.method !== null ||
    receipt.amountMinor !== null ||
    receipt.creditAppliedMinor !== null ||
    receipt.issuedAt !== null;
  return recognizable ? receipt : null;
}

function normalizePurchaseItem(raw: unknown): PortalPurchaseItem | null {
  const record = asRecord(raw);
  if (!record) return null;
  const product = asRecord(record.product);
  const productId = pickPositiveInt(record, ['productId', 'product_id']) ?? pickPositiveInt(product, ['id']);
  const name =
    pickString(record, ['productName', 'name', 'productNameSnapshot', 'title']) ??
    pickString(product, ['name', 'productName']);
  if (productId === null && name === null) return null;
  const quantity = pickCount(record, ['quantity', 'qty']);
  const unitAmountMinor =
    pickMinor(record, ['unitAmountMinor', 'unitPriceMinor', 'priceMinor']) ??
    pickMinor(product, ['priceMinor', 'amountMinor']);
  const explicitLineTotal = pickMinor(record, ['lineTotalMinor', 'lineAmountMinor', 'totalMinor', 'subtotalMinor', 'amountMinor']);
  return {
    productId,
    name: name ?? `Product #${productId}`,
    quantity,
    unitAmountMinor,
    lineTotalMinor:
      explicitLineTotal ??
      (unitAmountMinor !== null && quantity !== null ? (BigInt(unitAmountMinor) * BigInt(quantity)).toString() : null),
  };
}

function normalizeCreditApplication(raw: unknown): PortalPurchaseCreditApplication | null {
  const record = asRecord(raw);
  if (!record) return null;
  const amountMinor = pickMinor(record, ['amountMinor', 'ledgerAmountMinor', 'amount', 'amountDeltaMinor']);
  if (amountMinor === null) return null;
  return {
    id: pickPositiveInt(record, ['id', 'ledgerEntryId', 'entryId']),
    amountMinor,
    reason: pickString(record, ['reason', 'description', 'note']),
    createdAt: pickString(record, ['createdAt', 'recordedAt', 'timestamp', 'postedAt']),
  };
}

export function normalizePurchaseOrder(raw: unknown): PortalPurchaseOrder {
  const root = asRecord(raw) ?? {};
  const wrapped = asRecord(root.purchaseOrder) ?? asRecord(root.order);
  const order = wrapped ?? root;
  const sources: UnknownRecord[] = wrapped && wrapped !== root ? [order, root] : [order];

  const readString = (keys: string[]) => firstNonNull(sources.map((source) => pickString(source, keys)));
  const readMinor = (keys: string[]) => firstNonNull(sources.map((source) => pickMinor(source, keys)));
  const readRecord = (keys: string[]) => {
    for (const source of sources) {
      for (const key of keys) {
        const value = asRecord(source[key]);
        if (value) return value;
      }
    }
    return null;
  };
  const readArray = (keys: string[]) => {
    for (const source of sources) {
      for (const key of keys) {
        const value = source[key];
        if (Array.isArray(value)) return value;
      }
    }
    return [];
  };

  const totalsRaw = readRecord(['totals', 'summary']);
  const paymentRequestRaw = readRecord(['paymentRequest', 'payment_request']);
  const paymentRaw = readRecord(['payment']) ?? asRecord(paymentRequestRaw?.payment);
  const receiptRaw = readRecord(['receipt']);
  const checkoutRaw = readRecord(['checkout']);

  const payment = normalizePaymentRecord(paymentRaw);
  const paymentRequest = normalizePaymentRecord(paymentRequestRaw);
  const receipt = normalizeReceipt(receiptRaw);

  const currency =
    readString(['currency', 'currencyCode']) ??
    payment?.currency ??
    paymentRequest?.currency ??
    receipt?.currency ??
    null;

  const items = readArray(['items', 'lines', 'orderItems']).map(normalizePurchaseItem).filter(isPresent);
  const creditApplications = readArray(['creditApplications', 'credit_applications'])
    .map(normalizeCreditApplication)
    .filter(isPresent);

  const itemsMinor =
    pickMinor(totalsRaw, ['itemsMinor', 'subtotalMinor', 'itemsSubtotalMinor', 'itemsAmountMinor']) ??
    readMinor(['itemsMinor', 'subtotalMinor']);
  const creditAppliedMinor =
    pickMinor(totalsRaw, ['creditAppliedMinor', 'creditMinor']) ??
    readMinor(['creditAppliedMinor']) ??
    pickMinor(receiptRaw, ['creditAppliedMinor']);
  const totalMinor =
    pickMinor(totalsRaw, ['totalMinor', 'orderTotalMinor', 'totalAmountMinor', 'grandTotalMinor', 'amountMinor']) ??
    readMinor(['totalMinor', 'orderTotalMinor', 'amountMinor']) ??
    receipt?.amountMinor ??
    null;
  const platformFeeMinor =
    pickMinor(totalsRaw, ['platformFeeMinor', 'payerContributionMinor', 'platformContributionMinor']) ??
    readMinor(['platformFeeMinor', 'payerContributionMinor']);
  const paymentAmountMinor =
    payment?.amountMinor ??
    paymentRequest?.amountMinor ??
    pickMinor(totalsRaw, ['paymentAmountMinor', 'grossChargeMinor', 'grossChargeAmountMinor', 'payableMinor', 'amountDueMinor']) ??
    readMinor(['grossChargeAmountMinor', 'grossChargeMinor']);

  const beneficiaryRaw = readRecord(['beneficiary']);
  const personName = [pickString(beneficiaryRaw, ['firstName']), pickString(beneficiaryRaw, ['lastName'])]
    .filter(isPresent)
    .join(' ');
  const beneficiaryName =
    pickString(beneficiaryRaw, ['displayName', 'name']) ??
    (personName !== '' ? personName : readString(['beneficiaryName']));

  const id = firstNonNull(sources.map((source) => pickPositiveInt(source, ['id', 'purchaseOrderId', 'orderId'])));
  const providerReference =
    readString(['providerReference', 'paymentReference']) ??
    paymentRequest?.providerReference ??
    payment?.providerReference ??
    null;
  const checkoutUrl =
    readString(['checkoutUrl', 'authorizationUrl']) ??
    paymentRequest?.checkoutUrl ??
    payment?.checkoutUrl ??
    pickString(checkoutRaw, ['checkoutUrl', 'authorizationUrl', 'url']);

  return {
    id,
    status: readString(['status', 'orderStatus', 'purchaseStatus']),
    currency,
    beneficiaryName,
    items,
    totals: { itemsMinor, creditAppliedMinor, totalMinor, platformFeeMinor, paymentAmountMinor },
    paymentRequest,
    payment,
    receipt,
    creditApplications,
    providerReference,
    checkoutUrl,
    createdAt: readString(['createdAt', 'orderedAt', 'created_at']),
    paidAt: readString(['paidAt', 'completedAt', 'paid_at']) ?? receipt?.issuedAt ?? null,
    alreadyReconciled: Boolean(
      root.alreadyReconciled ?? root.already_reconciled ?? order.alreadyReconciled ?? order.already_reconciled,
    ),
  };
}

export function normalizePurchaseResult(raw: unknown): PortalPurchaseResult {
  const root = asRecord(raw) ?? {};
  const order = normalizePurchaseOrder(raw);
  const checkout = asRecord(root.checkout);
  const providerReference =
    order.providerReference ??
    pickString(checkout, ['providerReference', 'reference']) ??
    pickString(root, ['providerReference', 'paymentReference']);
  const checkoutUrl =
    order.checkoutUrl ??
    pickString(checkout, ['checkoutUrl', 'authorizationUrl', 'url']) ??
    pickString(root, ['checkoutUrl', 'authorizationUrl']);
  const alreadyReconciled =
    order.alreadyReconciled ||
    Boolean(root.alreadyReconciled ?? root.already_reconciled ?? asRecord(root.verification)?.alreadyReconciled);
  return { order, providerReference, checkoutUrl, alreadyReconciled };
}

export function normalizePurchasePage(raw: unknown): PortalPurchasePage {
  if (Array.isArray(raw)) {
    return { items: raw.map(normalizePurchaseOrder).filter((order) => order.id !== null), nextCursor: null };
  }
  const root = asRecord(raw) ?? {};
  let list: unknown[] = [];
  for (const key of ['items', 'purchases', 'orders', 'entries', 'results']) {
    const value = root[key];
    if (Array.isArray(value)) {
      list = value;
      break;
    }
  }
  return {
    items: list.map(normalizePurchaseOrder).filter((order) => order.id !== null),
    nextCursor: pickString(root, ['nextCursor', 'next_cursor']),
  };
}

/** purchase_order.status is only pending or paid; paid is the completed state for the payer. */
export function isPurchasePaid(order: PortalPurchaseOrder): boolean {
  return order.status === 'paid' || order.status === 'completed';
}

export function isPurchasePending(order: PortalPurchaseOrder): boolean {
  return !isPurchasePaid(order);
}

export function isCreditOnlyReceipt(receipt: PortalPurchaseReceipt | null): boolean {
  return receipt !== null && receipt.paymentId === null && (receipt.method ?? '').toLowerCase() === 'credit';
}

export function paymentMethodLabel(method: string | null | undefined): string {
  if (!method) return 'Not recorded';
  return method.toLowerCase() === 'credit' ? 'Advance credit' : humanise(method);
}

export function reasonLabel(reason: string | null | undefined): string | null {
  if (!reason) return null;
  return /^[a-z0-9_]+$/i.test(reason) ? humanise(reason) : reason;
}

/** Sums general (unallocated) advance credit for one currency. Designated credit is never used for purchases. */
export function generalCreditBalance(balances: PortalCreditBalance[] | null | undefined, currency: string | null): bigint {
  if (!balances || !currency) return 0n;
  return balances
    .filter((balance) => balance.creditType === 'general' && balance.currency === currency)
    .reduce((total, balance) => total + BigInt(balance.balanceMinor), 0n);
}

export function cartCurrency(lines: CartLine[]): string | null {
  const currencies = new Set(lines.map((line) => line.product.currency));
  if (currencies.size !== 1) return null;
  const [currency] = [...currencies];
  return currency ?? null;
}

/** Sum of listed prices for the cart. Display-only; the server computes the order total and platform split. */
export function cartSubtotalMinor(lines: CartLine[], currency: string | null): string | null {
  if (lines.length === 0 || !currency) return null;
  let total = 0n;
  for (const line of lines) {
    if (line.product.currency !== currency || line.product.priceMinor === null) return null;
    total += BigInt(line.product.priceMinor) * BigInt(line.quantity);
  }
  return total.toString();
}

export function purchaseSignature(request: {
  beneficiaryId: number;
  items: PortalPurchaseItemInput[];
  creditAmountMinor?: string;
}): string {
  const items = request.items
    .map((item) => `${item.productId}:${item.quantity}`)
    .sort()
    .join(',');
  return `purchase|${request.beneficiaryId}|${items}|credit:${request.creditAmountMinor ?? '0'}`;
}

const IDEMPOTENCY_KEY_PATTERN = /^[\x20-\x7E]{8,128}$/;
const CREDIT_AMOUNT_PATTERN = /^(0|[1-9]\d*)$/;

export function isValidIdempotencyKey(value: string): boolean {
  return IDEMPOTENCY_KEY_PATTERN.test(value);
}

export function purchaseRequestFromUnknown(value: unknown): PortalPurchaseRequest | null {
  const record = asRecord(value);
  if (!record) return null;
  const beneficiaryId = pickPositiveInt(record, ['beneficiaryId']);
  const idempotencyKey = typeof record.idempotencyKey === 'string' ? record.idempotencyKey : null;
  const rawItems = record.items;
  if (beneficiaryId === null || idempotencyKey === null || !isValidIdempotencyKey(idempotencyKey)) return null;
  if (!Array.isArray(rawItems) || rawItems.length === 0) return null;
  const items: PortalPurchaseItemInput[] = [];
  for (const rawItem of rawItems) {
    const line = asRecord(rawItem);
    const productId = pickPositiveInt(line, ['productId']);
    const quantity = pickCount(line, ['quantity']);
    if (productId === null || quantity === null) return null;
    items.push({ productId, quantity });
  }
  const credit = record.creditAmountMinor;
  if (credit !== undefined && (typeof credit !== 'string' || !CREDIT_AMOUNT_PATTERN.test(credit))) return null;
  return {
    beneficiaryId,
    items,
    ...(typeof credit === 'string' ? { creditAmountMinor: credit } : {}),
    idempotencyKey,
  };
}

const PENDING_PURCHASE_KEY = 'aseda.payer.pendingPurchase';

export function readPendingPurchase(): PortalPendingPurchase | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.sessionStorage.getItem(PENDING_PURCHASE_KEY);
    if (!stored) return null;
    const record = asRecord(JSON.parse(stored));
    if (!record) return null;
    const purchaseOrderId = pickPositiveInt(record, ['purchaseOrderId']);
    const providerReference = pickString(record, ['providerReference']);
    const request = purchaseRequestFromUnknown(record.request);
    if (purchaseOrderId === null || providerReference === null || request === null) return null;
    const rawLines = Array.isArray(record.lines) ? record.lines : [];
    const lines: CartLine[] = [];
    for (const rawLine of rawLines) {
      const line = asRecord(rawLine);
      const product = normalizeProduct(line?.product);
      const quantity = pickCount(line, ['quantity']);
      if (product && quantity !== null) lines.push({ product, quantity: Math.min(MAX_ITEM_QUANTITY, quantity) });
    }
    return { purchaseOrderId, providerReference, request, lines };
  } catch {
    return null;
  }
}

export function savePendingPurchase(pending: PortalPendingPurchase): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_PURCHASE_KEY, JSON.stringify(pending));
  } catch {
    // Session storage can be unavailable (private mode); the in-memory copy still covers this page session.
  }
}

export function clearPendingPurchase(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PENDING_PURCHASE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export { purchaseStatusInfo };
