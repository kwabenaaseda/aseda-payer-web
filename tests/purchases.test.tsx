import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { PortalApp } from '@/components/portal-app';
import { ObligationDetailsPage } from '@/components/pages/obligation-details';
import { PaymentAmountPage } from '@/components/pages/payment-amount';
import {
  cartCurrency,
  cartSubtotalMinor,
  generalCreditBalance,
  isCreditOnlyReceipt,
  isPurchasePaid,
  isValidIdempotencyKey,
  normalizeProductPage,
  normalizePurchaseOrder,
  normalizePurchasePage,
  purchaseSignature,
  readPendingPurchase,
  type PortalProduct,
  type PortalPurchaseOrder,
} from '@/lib/portal-purchases';
import { parsePortalRoute, portalRouteToSearch } from '@/lib/portal-routes';
import { purchaseStatusInfo } from '@/lib/status';
import {
  apiError,
  designatedFeedingBalance,
  generalBalance,
  installPortalMock,
  jsonBody,
  makeCreditOnlyPurchaseOrder,
  makeObligationDetail,
  makeOverview,
  makeProduct,
  makePurchaseOrder,
  beneficiarySummary,
} from './portal-test-helpers';

beforeEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState({}, '', '/');
  window.sessionStorage.clear();
});

function paidMixedOrder(overrides: Partial<PortalPurchaseOrder> = {}): PortalPurchaseOrder {
  const base = makePurchaseOrder();
  return {
    ...base,
    status: 'paid',
    paymentRequest: { ...base.paymentRequest!, status: 'confirmed' },
    payment: {
      id: 33,
      status: 'confirmed',
      method: 'mobile_money',
      amountMinor: '11240',
      currency: 'GHS',
      providerReference: 'ASEDA-PURCHASE-0001',
      checkoutUrl: null,
    },
    receipt: {
      id: 81,
      paymentId: 33,
      receiptNumber: 'RCP-PUR-0300',
      method: 'mobile_money',
      amountMinor: '12000',
      creditAppliedMinor: '1000',
      currency: 'GHS',
      issuedAt: '2026-12-20T10:06:00.000Z',
    },
    totals: {
      itemsMinor: '12000',
      creditAppliedMinor: '1000',
      totalMinor: '12000',
      platformFeeMinor: '240',
      paymentAmountMinor: '11240',
    },
    creditApplications: [
      { id: 901, amountMinor: '1000', reason: 'purchase_credit_applied', createdAt: '2026-12-20T10:06:00.000Z' },
    ],
    paidAt: '2026-12-20T10:06:00.000Z',
    ...overrides,
  };
}

function inventoryRequest(productId: number, quantity: number) {
  return { productId, quantity };
}

describe('purchase helpers and normalisers', () => {
  it('normalises products and cursor pages without inventing prices', () => {
    const page = normalizeProductPage({
      products: [
        { id: 50, name: 'Uniform', description: 'Term set', currency: 'GHS', priceMinor: '12000' },
        { productId: 51, productName: 'Exercise book', unitAmountMinor: 1500, currency: 'GHS' },
        { id: 52, title: 'Unpriced item' },
      ],
      nextCursor: '51',
    });
    expect(page.nextCursor).toBe('51');
    expect(page.items).toEqual([
      { id: 50, name: 'Uniform', description: 'Term set', currency: 'GHS', priceMinor: '12000' },
      { id: 51, name: 'Exercise book', description: null, currency: 'GHS', priceMinor: '1500' },
      { id: 52, name: 'Unpriced item', description: null, currency: null, priceMinor: null },
    ]);
    expect(normalizeProductPage([{ id: 1, name: 'Direct array' }])).toEqual({
      items: [{ id: 1, name: 'Direct array', description: null, currency: null, priceMinor: null }],
      nextCursor: null,
    });
  });

  it('normalises a purchase order from the flat and wrapped contract shapes', () => {
    const flat = normalizePurchaseOrder({
      id: 300,
      status: 'pending',
      currency: 'GHS',
      items: [{ productId: 50, productName: 'Uniform', quantity: 2, unitAmountMinor: '12000' }],
      totals: { itemsMinor: '24000', creditAppliedMinor: '1000', totalMinor: '24000', platformFeeMinor: '480', grossChargeAmountMinor: '23480' },
      paymentRequest: { id: 70, status: 'pending', providerReference: 'ASEDA-PURCHASE-0001', checkoutUrl: 'https://checkout.paystack.com/purchase-abc', amountMinor: '23480' },
      creditApplications: [{ id: 1, ledgerAmountMinor: '1000', reason: 'purchase_credit_reserved', createdAt: '2026-12-20T10:00:00.000Z' }],
    });
    expect(flat.id).toBe(300);
    expect(flat.status).toBe('pending');
    expect(flat.items[0]).toMatchObject({ productId: 50, name: 'Uniform', quantity: 2, lineTotalMinor: '24000' });
    expect(flat.totals).toMatchObject({ itemsMinor: '24000', creditAppliedMinor: '1000', totalMinor: '24000', paymentAmountMinor: '23480' });
    expect(flat.providerReference).toBe('ASEDA-PURCHASE-0001');
    expect(flat.checkoutUrl).toBe('https://checkout.paystack.com/purchase-abc');
    expect(flat.creditApplications[0]).toMatchObject({ amountMinor: '1000', reason: 'purchase_credit_reserved' });
    expect(isPurchasePaid(flat)).toBe(false);
    expect(purchaseStatusInfo(flat.status)).toEqual({ label: 'Pending payment', tone: 'pending' });

    const wrapped = normalizePurchaseOrder({
      purchaseOrder: { id: 301, status: 'paid', currency: 'GHS', items: [] },
      receipt: { id: 2, paymentId: null, method: 'credit', amountMinor: '5000', creditAppliedMinor: '5000', currency: 'GHS' },
      alreadyReconciled: true,
    });
    expect(wrapped.status).toBe('paid');
    expect(isPurchasePaid(wrapped)).toBe(true);
    expect(isCreditOnlyReceipt(wrapped.receipt)).toBe(true);
    expect(wrapped.alreadyReconciled).toBe(true);
    expect(wrapped.totals.totalMinor).toBe('5000');
    expect(purchaseStatusInfo('paid')).toEqual({ label: 'Paid', tone: 'settled' });

    const page = normalizePurchasePage({ items: [{ id: 300, status: 'pending' }, { status: 'paid' }], nextCursor: '300' });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe('300');
  });

  it('only counts general credit, validates idempotency keys, and signs requests without order sensitivity', () => {
    expect(generalCreditBalance([generalBalance, designatedFeedingBalance], 'GHS')).toBe(1500n);
    expect(generalCreditBalance([designatedFeedingBalance], 'GHS')).toBe(0n);
    expect(generalCreditBalance([generalBalance], 'USD')).toBe(0n);

    expect(isValidIdempotencyKey('purchase-1234')).toBe(true);
    expect(isValidIdempotencyKey('short')).toBe(false);
    expect(isValidIdempotencyKey('bad key with\nnewline')).toBe(false);
    expect(isValidIdempotencyKey('x'.repeat(129))).toBe(false);

    const signatureA = purchaseSignature({ beneficiaryId: 7, items: [inventoryRequest(51, 1), inventoryRequest(50, 2)], creditAmountMinor: '1000' });
    const signatureB = purchaseSignature({ beneficiaryId: 7, items: [inventoryRequest(50, 2), inventoryRequest(51, 1)], creditAmountMinor: '1000' });
    const signatureC = purchaseSignature({ beneficiaryId: 7, items: [inventoryRequest(50, 2), inventoryRequest(51, 1)] });
    expect(signatureA).toBe(signatureB);
    expect(signatureA).not.toBe(signatureC);

    const lines = [
      { product: makeProduct(), quantity: 2 },
      { product: makeProduct({ id: 51, priceMinor: '500' }), quantity: 3 },
    ];
    expect(cartCurrency(lines)).toBe('GHS');
    expect(cartSubtotalMinor(lines, 'GHS')).toBe('25500');
    expect(cartSubtotalMinor([...lines, { product: makeProduct({ id: 52, currency: 'USD' }), quantity: 1 }], 'GHS')).toBeNull();
    expect(cartCurrency([...lines, { product: makeProduct({ id: 52, currency: 'USD' }), quantity: 1 }])).toBeNull();
  });

  it('serialises and parses purchase deep links', () => {
    const routes = [
      { view: 'products' as const },
      { view: 'product' as const, productId: 50 },
      { view: 'purchase-checkout' as const },
      { view: 'purchases' as const },
      { view: 'purchase' as const, purchaseOrderId: 300 },
    ];
    for (const route of routes) {
      expect(parsePortalRoute(portalRouteToSearch(route))).toEqual(route);
    }
    expect(parsePortalRoute('?view=product&productId=0')).toBeNull();
    expect(parsePortalRoute('?view=purchase&purchaseOrderId=abc')).toBeNull();
  });

  it('reads a stored pending purchase only when it is well formed', () => {
    expect(readPendingPurchase()).toBeNull();
    window.sessionStorage.setItem(
      'aseda.payer.pendingPurchase',
      JSON.stringify({
        purchaseOrderId: 300,
        providerReference: 'ASEDA-PURCHASE-0001',
        request: {
          beneficiaryId: 7,
          items: [{ productId: 50, quantity: 1 }],
          creditAmountMinor: '1000',
          idempotencyKey: 'purchase-1234',
        },
        lines: [{ product: makeProduct(), quantity: 1 }],
      }),
    );
    const stored = readPendingPurchase();
    expect(stored?.purchaseOrderId).toBe(300);
    expect(stored?.providerReference).toBe('ASEDA-PURCHASE-0001');
    expect(stored?.request.idempotencyKey).toBe('purchase-1234');
    expect(stored?.lines[0]?.product.id).toBe(50);

    window.sessionStorage.setItem(
      'aseda.payer.pendingPurchase',
      JSON.stringify({ purchaseOrderId: 300, providerReference: 'ASEDA-PURCHASE-0001', request: { beneficiaryId: 7, items: [], idempotencyKey: 'purchase-1234' } }),
    );
    expect(readPendingPurchase()).toBeNull();
  });
});

describe('shop catalogue and purchase checkout', () => {
  it('loads products by cursor, checks out with general credit, and sends no prices', async () => {
    const products: PortalProduct[] = [
      makeProduct(),
      makeProduct({ id: 51, name: 'Exercise book', priceMinor: '1500' }),
      makeProduct({ id: 52, name: 'School bag', priceMinor: '8000' }),
    ];
    const postedBodies: any[] = [];
    const mock = installPortalMock({
      creditBalances: [{ ...generalBalance, balanceMinor: '20000' }, designatedFeedingBalance],
      products: (params) => {
        if (params.get('cursor') === '51') {
          return jsonBody({ items: [products[2]], nextCursor: null });
        }
        return jsonBody({ items: products.slice(0, 2), nextCursor: '51' });
      },
      extra: [
        { path: '/api/v1/portal/products/50', handle: () => jsonBody(makeProduct()) },
        {
          path: '/api/v1/portal/purchases',
          method: 'POST',
          handle: ({ body }) => {
            postedBodies.push(body);
            return jsonBody(
              makePurchaseOrder({
                totals: { itemsMinor: '12000', creditAppliedMinor: '1000', totalMinor: '12000', platformFeeMinor: '240', paymentAmountMinor: '11240' },
                paymentRequest: { ...makePurchaseOrder().paymentRequest!, amountMinor: '11240' },
              }),
            );
          },
        },
        {
          path: '/api/v1/portal/purchases/300',
          handle: () => jsonBody(makePurchaseOrder()),
        },
      ],
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Shop' })[0]);
    expect(await screen.findByRole('heading', { name: 'Shop' })).toBeInTheDocument();

    expect(await screen.findByText('School uniform')).toBeInTheDocument();
    expect(screen.getByText('Exercise book')).toBeInTheDocument();
    expect(screen.getByText('GH₵120.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Load more products' }));
    expect(await screen.findByText('School bag')).toBeInTheDocument();
    expect(mock.callsFor('/api/v1/portal/products?limit=24&cursor=51')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Load more products' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /School uniform/ }));
    expect(await screen.findByRole('heading', { name: 'School uniform', level: 1 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(await screen.findByText('Added to cart')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review cart' }));

    expect(await screen.findByRole('heading', { name: 'Review your purchase' })).toBeInTheDocument();
    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(await screen.findByText('GH₵200.00 available')).toBeInTheDocument();
    expect(screen.queryByText(/Feeding/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Use general advance credit/ }));
    const creditInput = screen.getByLabelText(/Credit to apply/);
    expect(creditInput).toHaveValue('120.00');
    fireEvent.change(creditInput, { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to review' }));

    expect(await screen.findByRole('heading', { name: 'Complete your payment' })).toBeInTheDocument();
    expect(postedBodies).toHaveLength(1);
    const body = postedBodies[0];
    expect(body).toMatchObject({
      beneficiaryId: 7,
      items: [{ productId: 50, quantity: 1 }],
      creditAmountMinor: '1000',
    });
    expect(Object.keys(body).sort()).toEqual(['beneficiaryId', 'creditAmountMinor', 'idempotencyKey', 'items']);
    expect(Object.keys(body.items[0]).sort()).toEqual(['productId', 'quantity']);
    expect(isValidIdempotencyKey(body.idempotencyKey)).toBe(true);
    expect(JSON.stringify(body)).not.toMatch(/priceMinor|amountMinor|12000|11240/);

    expect(screen.getByText('GH₵112.40')).toBeInTheDocument();
    expect(screen.getByText(/reserved for 30 minutes/)).toBeInTheDocument();
    expect(readPendingPurchase()).toMatchObject({
      purchaseOrderId: 300,
      providerReference: 'ASEDA-PURCHASE-0001',
      request: { idempotencyKey: body.idempotencyKey },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Check payment status' }));
    expect(await screen.findByRole('heading', { name: 'Purchase #300' })).toBeInTheDocument();
    expect(screen.getByText('Payment not confirmed yet')).toBeInTheDocument();
    expect(screen.queryByText('Purchase complete')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Verify payment' })).toBeInTheDocument();
  });

  it('completes a credit-only purchase immediately and uses a fresh key for a later identical order', async () => {
    const postedBodies: any[] = [];
    const creditOnly = makeCreditOnlyPurchaseOrder();
    installPortalMock({
      creditBalances: [{ ...generalBalance, balanceMinor: '20000' }, designatedFeedingBalance],
      products: () => jsonBody({ items: [makeProduct()], nextCursor: null }),
      extra: [
        { path: '/api/v1/portal/products/50', handle: () => jsonBody(makeProduct()) },
        {
          path: '/api/v1/portal/purchases',
          method: 'POST',
          handle: ({ body }) => {
            postedBodies.push(body);
            return jsonBody(creditOnly);
          },
        },
        {
          path: '/api/v1/portal/purchases/300',
          handle: () => jsonBody(creditOnly),
        },
      ],
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Shop' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /School uniform/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Buy now' }));
    expect(await screen.findByRole('heading', { name: 'Review your purchase' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('radio', { name: /Use general advance credit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue to review' }));

    expect(await screen.findByRole('heading', { name: 'Receipt RCP-PUR-0300' })).toBeInTheDocument();
    expect(screen.getByText('Purchase complete')).toBeInTheDocument();
    expect(screen.getAllByText(/Advance credit \(no separate payment\)/).length).toBeGreaterThan(0);
    expect(screen.getByText('Purchase credit applied')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue to secure payment/ })).not.toBeInTheDocument();
    expect(postedBodies[0].creditAmountMinor).toBe('12000');
    expect(window.sessionStorage.getItem('aseda.payer.pendingPurchase')).toBeNull();

    // Buying the same item again must be a new order with a new idempotency key, not a replay.
    fireEvent.click(screen.getAllByRole('button', { name: 'Shop' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /School uniform/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Buy now' }));
    fireEvent.click(await screen.findByRole('radio', { name: /Use general advance credit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue to review' }));
    await waitFor(() => expect(postedBodies).toHaveLength(2));
    expect(postedBodies[1].idempotencyKey).not.toBe(postedBodies[0].idempotencyKey);
    expect(isValidIdempotencyKey(postedBodies[1].idempotencyKey)).toBe(true);
  });

  it('shows empty, error and permission states for the shop', async () => {
    installPortalMock({ products: () => jsonBody({ items: [], nextCursor: null }) });
    window.history.replaceState({}, '', '/?view=products');
    const { unmount } = render(<PortalApp />);
    expect(await screen.findByText('No products available')).toBeInTheDocument();
    unmount();

    vi.restoreAllMocks();
    let attempts = 0;
    installPortalMock({
      products: () => {
        attempts += 1;
        if (attempts === 1) return apiError('SHOP_UNAVAILABLE', 'The shop is temporarily unavailable.', 503);
        return jsonBody({ items: [makeProduct()], nextCursor: null });
      },
    });
    window.history.replaceState({}, '', '/?view=products');
    const second = render(<PortalApp />);
    expect(await screen.findByText('Shop could not be loaded')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('School uniform')).toBeInTheDocument();
    second.unmount();

    vi.restoreAllMocks();
    installPortalMock({
      overview: makeOverview({
        beneficiaries: [
          {
            ...beneficiarySummary,
            accessProfile: 'secondary_balance_and_obligations',
            accessRoles: ['payer'],
          },
        ],
      }),
      products: () => jsonBody({ items: [makeProduct()], nextCursor: null }),
    });
    window.history.replaceState({}, '', '/?view=products');
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Purchasing is not available for this access' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Shop' })).not.toBeInTheDocument();
  });

  it('reports a product that is no longer purchasable without resetting the organisation', async () => {
    installPortalMock({
      extra: [
        {
          path: '/api/v1/portal/products/999',
          handle: () => apiError('PRODUCT_NOT_FOUND', 'Product not found', 404),
        },
      ],
    });
    window.history.replaceState({}, '', '/?view=product&productId=999');
    render(<PortalApp />);
    expect(await screen.findByText(/no longer available to buy/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Choose your organisation' })).not.toBeInTheDocument();
  });
});

describe('purchase verification, receipts and history', () => {
  it('returns from the provider to the saved order and verifies the same key to a receipt', async () => {
    const pending = makePurchaseOrder();
    const paid = paidMixedOrder();
    const postedBodies: any[] = [];
    const pendingRequest = {
      beneficiaryId: 7,
      items: [{ productId: 50, quantity: 1 }],
      creditAmountMinor: '1000',
      idempotencyKey: 'purchase-saved-key-1234',
    };
    window.sessionStorage.setItem(
      'aseda.payer.pendingPurchase',
      JSON.stringify({
        purchaseOrderId: 300,
        providerReference: 'ASEDA-PURCHASE-0001',
        request: pendingRequest,
        lines: [{ product: makeProduct(), quantity: 1 }],
      }),
    );
    window.history.replaceState({}, '', '/?paymentReference=ASEDA-PURCHASE-0001');
    installPortalMock({
      extra: [
        {
          path: '/api/v1/portal/purchases/300',
          handle: () => jsonBody(pending),
        },
        {
          path: '/api/v1/portal/purchases',
          method: 'POST',
          handle: ({ body }) => {
            postedBodies.push(body);
            return jsonBody({ purchaseOrder: paid, alreadyReconciled: true });
          },
        },
      ],
    });

    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Purchase #300' })).toBeInTheDocument();
    expect(screen.getByText('Payment not confirmed yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Verify payment' }));

    expect(await screen.findByRole('heading', { name: 'Receipt RCP-PUR-0300' })).toBeInTheDocument();
    expect(postedBodies).toHaveLength(1);
    expect(postedBodies[0]).toEqual(pendingRequest);
    expect(screen.getAllByText('GH₵120.00').length).toBeGreaterThan(0);
    expect(screen.getByText('GH₵112.40')).toBeInTheDocument();
    expect(screen.getAllByText('GH₵10.00').length).toBeGreaterThan(0);
    expect(screen.getByText('Purchase complete')).toBeInTheDocument();
    expect(screen.getByText(/already confirmed/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verify payment' })).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem('aseda.payer.pendingPurchase')).toBeNull();
  });

  it('keeps a terminal provider failure pending and starts a new order with a new key', async () => {
    let postCalls = 0;
    const pending = makePurchaseOrder();
    const postedBodies: any[] = [];
    window.sessionStorage.setItem(
      'aseda.payer.pendingPurchase',
      JSON.stringify({
        purchaseOrderId: 300,
        providerReference: 'ASEDA-PURCHASE-0001',
        request: {
          beneficiaryId: 7,
          items: [{ productId: 50, quantity: 1 }],
          creditAmountMinor: '1000',
          idempotencyKey: 'purchase-old-key-1234',
        },
        lines: [{ product: makeProduct(), quantity: 1 }],
      }),
    );
    window.history.replaceState({}, '', '/?paymentReference=ASEDA-PURCHASE-0001');
    installPortalMock({
      creditBalances: [{ ...generalBalance, balanceMinor: '20000' }],
      extra: [
        {
          path: '/api/v1/portal/purchases/300',
          handle: () => jsonBody(pending),
        },
        {
          path: '/api/v1/portal/purchases',
          method: 'POST',
          handle: ({ body }) => {
            postCalls += 1;
            postedBodies.push(body);
            if (postCalls === 1) return apiError('PURCHASE_PAYMENT_TERMINAL', 'Payment failed at the provider', 409);
            return jsonBody(pending);
          },
        },
      ],
    });

    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Purchase #300' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Verify payment' }));

    expect(await screen.findByText('This payment did not complete')).toBeInTheDocument();
    expect(screen.getByText(/remains pending and will not be marked as paid/)).toBeInTheDocument();
    expect(screen.getByText('Pending payment')).toBeInTheDocument();
    expect(screen.queryByText('Purchase complete')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verify payment' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Start a new order' }));
    expect(await screen.findByRole('heading', { name: 'Review your purchase' })).toBeInTheDocument();
    expect(screen.getByText('School uniform')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('radio', { name: /Use general advance credit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue to review' }));
    await waitFor(() => expect(postedBodies).toHaveLength(2));
    expect(postedBodies[0].idempotencyKey).toBe('purchase-old-key-1234');
    expect(postedBodies[1].idempotencyKey).not.toBe('purchase-old-key-1234');
    expect(isValidIdempotencyKey(postedBodies[1].idempotencyKey)).toBe(true);
  });

  it('lists purchases with cursor pagination, empty and error states', async () => {
    let pageCalls = 0;
    const first = makePurchaseOrder();
    const second = paidMixedOrder({ id: 301, receipt: { ...paidMixedOrder().receipt!, receiptNumber: 'RCP-PUR-0301' } });
    installPortalMock({
      purchases: (params) => {
        pageCalls += 1;
        if (params.get('cursor') === '300') return jsonBody({ items: [second], nextCursor: null });
        return jsonBody({ items: [first], nextCursor: '300' });
      },
      extra: [
        { path: '/api/v1/portal/purchases/300', handle: () => jsonBody(first) },
        { path: '/api/v1/portal/purchases/301', handle: () => jsonBody(second) },
      ],
    });
    window.history.replaceState({}, '', '/?view=purchases');
    const { unmount } = render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Purchase history' })).toBeInTheDocument();
    expect(await screen.findByText(/Purchase #300/)).toBeInTheDocument();
    expect(screen.getByText('Pending payment')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Load more purchases' }));
    expect(await screen.findByText(/Purchase #301/)).toBeInTheDocument();
    expect(pageCalls).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole('button', { name: 'Load more purchases' })).not.toBeInTheDocument();
    unmount();

    vi.restoreAllMocks();
    installPortalMock({ purchases: () => jsonBody({ items: [], nextCursor: null }) });
    window.history.replaceState({}, '', '/?view=purchases');
    const empty = render(<PortalApp />);
    expect(await screen.findByText('No purchases yet')).toBeInTheDocument();
    empty.unmount();

    vi.restoreAllMocks();
    let historyAttempts = 0;
    installPortalMock({
      purchases: () => {
        historyAttempts += 1;
        if (historyAttempts === 1) return apiError('PURCHASES_UNAVAILABLE', 'Purchases could not be loaded right now.', 503);
        return jsonBody({ items: [first], nextCursor: null });
      },
    });
    window.history.replaceState({}, '', '/?view=purchases');
    render(<PortalApp />);
    expect(await screen.findByText('Purchases could not be loaded')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Purchase #300/)).toBeInTheDocument();
  });

  it('shows loading and error states for a purchase detail and retries', async () => {
    let detailCalls = 0;
    installPortalMock({
      extra: [
        {
          path: '/api/v1/portal/purchases/300',
          handle: () => {
            detailCalls += 1;
            if (detailCalls === 1) return apiError('PURCHASE_UNAVAILABLE', 'This purchase could not be loaded right now.', 503);
            return jsonBody(paidMixedOrder());
          },
        },
      ],
    });
    window.history.replaceState({}, '', '/?view=purchase&purchaseOrderId=300');
    render(<PortalApp />);
    expect(await screen.findByText('Purchase could not be loaded')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Receipt RCP-PUR-0300' })).toBeInTheDocument();
  });
});

describe('outstanding balance, fresh fee review and allocation holds', () => {
  it('shows credit applied and active holds on fee details and payment review', async () => {
    const obligation = makeObligationDetail({
      dueMinor: '5000',
      paidMinor: '0',
      outstandingMinor: '3500',
      reservedMinor: '500',
      creditAllocatedMinor: '1000',
    });
    const { unmount } = render(
      <ObligationDetailsPage
        obligation={obligation}
        canViewPrimaryFinancialData
        onBack={() => undefined}
        onStartPayment={() => undefined}
        onOpenReceipt={() => undefined}
      />,
    );
    expect(screen.getByText('Advance credit applied')).toBeInTheDocument();
    expect(screen.getByText('GH₵10.00')).toBeInTheDocument();
    expect(screen.getByText('Reserved by active holds')).toBeInTheDocument();
    expect(screen.getByText('GH₵5.00')).toBeInTheDocument();
    expect(screen.getByText('GH₵35.00')).toBeInTheDocument();
    unmount();

    render(
      <PaymentAmountPage
        obligation={obligation}
        creditBalances={[generalBalance]}
        creditError={false}
        onRetryCredit={() => undefined}
        busy={false}
        error=""
        onBack={() => undefined}
        onSubmit={() => undefined}
      />,
    );
    expect(screen.getByLabelText(/Amount towards this fee/)).toHaveValue('35.00');
    expect(screen.getByText('Advance credit already applied')).toBeInTheDocument();
    expect(screen.getByText('Held by active reservations')).toBeInTheDocument();
  });

  it('reloads fresh obligation detail when opening payment and explains an allocation hold conflict', async () => {
    let checkoutCalls = 0;
    const mock = installPortalMock({
      creditBalances: [generalBalance],
      extra: [
        {
          path: '/api/v1/portal/payments/checkout',
          method: 'POST',
          handle: () => {
            checkoutCalls += 1;
            return apiError('ALLOCATION_EXCEEDS_BALANCE', 'Allocation exceeds available balance', 409);
          },
        },
      ],
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    await screen.findByRole('heading', { name: 'Ama Mensah', level: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Pay or view' }));
    expect(await screen.findByRole('heading', { name: 'Term fee' })).toBeInTheDocument();
    const obligationCallsBefore = mock.callsFor('/api/v1/portal/obligations/9').length;

    fireEvent.click(screen.getByRole('button', { name: /Continue to payment/ }));
    expect(await screen.findByRole('heading', { name: 'How much are you paying?' })).toBeInTheDocument();
    await waitFor(() => expect(mock.callsFor('/api/v1/portal/obligations/9').length).toBeGreaterThan(obligationCallsBefore));

    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(await screen.findByText(/active hold now reduces what can be applied/)).toBeInTheDocument();
    expect(checkoutCalls).toBe(1);
    await waitFor(() => expect(mock.callsFor('/api/v1/portal/obligations/9').length).toBeGreaterThanOrEqual(obligationCallsBefore + 2));
    expect(screen.getByRole('heading', { name: 'How much are you paying?' })).toBeInTheDocument();
    expect(checkoutCalls).toBe(1);
  });
});
