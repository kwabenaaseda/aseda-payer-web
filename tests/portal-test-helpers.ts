import { vi } from 'vitest';
import type {
  PortalBeneficiaryDetail,
  PortalCreditBalance,
  PortalCreditHistoryEntry,
  PortalFeeDefinition,
  PortalObligation,
  PortalObligationDetail,
  PortalOverview,
  PortalProduct,
  PortalPurchaseOrder,
  PortalTransaction,
} from '@/lib/portal-api';

export function jsonBody(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ data }), { status, headers: { 'Content-Type': 'application/json' } });
}

export function apiError(code: string, message: string, status: number): Response {
  return new Response(JSON.stringify({ error: { code, message } }), { status, headers: { 'Content-Type': 'application/json' } });
}

export const beneficiarySummary = {
  beneficiaryId: 7,
  firstName: 'Ama',
  lastName: 'Mensah',
  externalReference: 'NR-2017',
  organisationId: 5,
  organisationName: 'North School',
  accessRoles: ['payer'],
  accessProfile: 'primary_financial' as const,
  overdueCount: 0,
  outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
  paidByCurrency: [] as Array<{ currency: string; amountMinor: string }>,
};

export const defaultObligation: PortalObligation = {
  id: 9,
  feeNameSnapshot: 'Term fee',
  periodLabel: 'Term 1',
  dueDate: '2026-12-31',
  isOverdue: false,
  dueState: 'upcoming',
  currency: 'GHS',
  originalAmountMinor: '5000',
  dueMinor: '5000',
  paidMinor: '0',
  outstandingMinor: '5000',
  status: 'outstanding',
};

export function makeObligationDetail(overrides: Partial<PortalObligationDetail> = {}): PortalObligationDetail {
  return {
    ...defaultObligation,
    beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' },
    organisationName: 'North School',
    accessProfile: 'primary_financial',
    adjustments: [],
    allocations: [],
    ...overrides,
  };
}

export function makeBeneficiaryDetail(overrides: Partial<PortalBeneficiaryDetail> = {}): PortalBeneficiaryDetail {
  return {
    beneficiary: {
      id: 7,
      firstName: 'Ama',
      lastName: 'Mensah',
      externalReference: 'NR-2017',
      organisationId: 5,
      organisationName: 'North School',
      organisationTimezone: 'Africa/Accra',
      accessProfile: 'primary_financial',
    },
    outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
    obligations: [defaultObligation],
    recentTransactions: [],
    ...overrides,
  };
}

export function makeOverview(overrides: Partial<PortalOverview> = {}): PortalOverview {
  return {
    beneficiaryCount: 1,
    outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
    overdueByCurrency: [],
    paidByCurrency: [],
    beneficiaries: [beneficiarySummary],
    recentTransactions: [],
    ...overrides,
  };
}

export const generalBalance: PortalCreditBalance = {
  creditType: 'general',
  creditCategory: 'general',
  currency: 'GHS',
  balanceMinor: '1500',
  feeDefinitionId: null,
  feeDefinitionName: null,
};

export const designatedFeedingBalance: PortalCreditBalance = {
  creditType: 'designated',
  creditCategory: null,
  currency: 'GHS',
  balanceMinor: '10000',
  feeDefinitionId: 1,
  feeDefinitionName: 'Feeding',
};

export const designatedTuitionBalance: PortalCreditBalance = {
  creditType: 'designated',
  creditCategory: 'tuition',
  currency: 'GHS',
  balanceMinor: '2000',
  feeDefinitionId: 2,
  feeDefinitionName: 'Tuition',
};

export const defaultFeeDefinitions: PortalFeeDefinition[] = [
  { id: 1, name: 'Feeding', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
  { id: 2, name: 'Tuition', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
];

export function makeTransaction(overrides: Partial<PortalTransaction> = {}): PortalTransaction {
  return {
    id: 30,
    amountMinor: '5100',
    currency: 'GHS',
    method: 'mobile_money',
    status: 'confirmed',
    receivedAt: '2026-11-14T09:12:00.000Z',
    receiptNumber: 'RCP-2026-0130',
    beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' },
    ...overrides,
  };
}

export function makeCreditHistoryEntry(overrides: Partial<PortalCreditHistoryEntry> = {}): PortalCreditHistoryEntry {
  return {
    id: 1,
    creditType: 'general',
    creditCategory: 'general',
    currency: 'GHS',
    amountDeltaMinor: '15000',
    feeDefinitionId: null,
    createdAt: '2026-03-18T10:00:00.000Z',
    ...overrides,
  };
}

type Ctx = { url: URL; method: string; body: any; init?: RequestInit };
type ExtraRoute = { path: string; method?: string; handle: (ctx: Ctx) => Response | Promise<Response> };

export function makeProduct(overrides: Partial<PortalProduct> = {}): PortalProduct {
  return {
    id: 50,
    name: 'School uniform',
    description: 'Term uniform set',
    currency: 'GHS',
    priceMinor: '12000',
    ...overrides,
  };
}

export function makePurchaseOrder(overrides: Partial<PortalPurchaseOrder> = {}): PortalPurchaseOrder {
  return {
    id: 300,
    status: 'pending',
    currency: 'GHS',
    beneficiaryName: 'Ama Mensah',
    items: [
      { productId: 50, name: 'School uniform', quantity: 1, unitAmountMinor: '12000', lineTotalMinor: '12000' },
    ],
    totals: {
      itemsMinor: '12000',
      creditAppliedMinor: null,
      totalMinor: '12000',
      platformFeeMinor: '240',
      paymentAmountMinor: '12240',
    },
    paymentRequest: {
      id: 70,
      status: 'pending',
      method: null,
      amountMinor: '12240',
      currency: 'GHS',
      providerReference: 'ASEDA-PURCHASE-0001',
      checkoutUrl: 'https://checkout.paystack.com/purchase-abc',
    },
    payment: null,
    receipt: null,
    creditApplications: [],
    providerReference: 'ASEDA-PURCHASE-0001',
    checkoutUrl: 'https://checkout.paystack.com/purchase-abc',
    createdAt: '2026-12-20T10:00:00.000Z',
    paidAt: null,
    alreadyReconciled: false,
    ...overrides,
  };
}

export function makeCreditOnlyPurchaseOrder(overrides: Partial<PortalPurchaseOrder> = {}): PortalPurchaseOrder {
  const base = makePurchaseOrder();
  return {
    ...base,
    status: 'paid',
    paymentRequest: null,
    payment: null,
    receipt: {
      id: 80,
      paymentId: null,
      receiptNumber: 'RCP-PUR-0300',
      method: 'credit',
      amountMinor: '12000',
      creditAppliedMinor: '12000',
      currency: 'GHS',
      issuedAt: '2026-12-20T10:05:00.000Z',
    },
    totals: {
      itemsMinor: '12000',
      creditAppliedMinor: '12000',
      totalMinor: '12000',
      platformFeeMinor: null,
      paymentAmountMinor: null,
    },
    creditApplications: [
      { id: 900, amountMinor: '12000', reason: 'purchase_credit_applied', createdAt: '2026-12-20T10:05:00.000Z' },
    ],
    providerReference: null,
    checkoutUrl: null,
    paidAt: '2026-12-20T10:05:00.000Z',
    ...overrides,
  };
}

export type MockOptions = {
  signedIn?: boolean;
  activeOrganisationId?: number | null;
  overview?: PortalOverview;
  beneficiaryDetail?: PortalBeneficiaryDetail;
  obligationDetail?: PortalObligationDetail;
  creditBalances?:
    | PortalCreditBalance[]
    | ((beneficiaryId: number) => Response | Promise<Response>);
  creditHistory?: (params: URLSearchParams) => Response | Promise<Response>;
  feeDefinitions?: PortalFeeDefinition[];
  transactions?: (params: URLSearchParams) => Response | Promise<Response>;
  products?: (params: URLSearchParams) => Response | Promise<Response>;
  purchases?: (params: URLSearchParams) => Response | Promise<Response>;
  access?: unknown[];
  channels?: string[];
  extra?: ExtraRoute[];
};

export function installPortalMock(options: MockOptions = {}) {
  const calls: Array<{ path: string; method: string; body: any; headers: Headers }> = [];
  const signedIn = options.signedIn ?? true;
  const activeOrganisationId = options.activeOrganisationId === undefined ? 5 : options.activeOrganisationId;
  const overview = options.overview ?? makeOverview();
  const beneficiaryDetail = options.beneficiaryDetail ?? makeBeneficiaryDetail();
  const obligationDetail = options.obligationDetail ?? makeObligationDetail();
  const feeDefinitions = options.feeDefinitions ?? defaultFeeDefinitions;
  const creditBalances = options.creditBalances ?? [generalBalance];

  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers = new Headers(init?.headers);
    let body: any = null;
    if (typeof init?.body === 'string') {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = init.body;
      }
    }
    calls.push({ path: `${url.pathname}${url.search}`, method, body, headers });

    for (const extra of options.extra ?? []) {
      if (url.pathname === extra.path && (extra.method ?? 'GET') === method) {
        return extra.handle({ url, method, body, init });
      }
    }

    if (url.pathname === '/api/v1/portal/me') {
      if (!signedIn && !headers.has('Authorization')) return apiError('PORTAL_UNAUTHENTICATED', 'Authentication is required', 401);
      return jsonBody({ person: { id: 3, phoneE164: '+233241234567', displayName: null }, activeOrganisationId });
    }
    if (url.pathname === '/api/v1/portal/organisations') {
      return jsonBody({ organisations: [
        { organisationId: 5, name: 'North School' },
        { organisationId: 8, name: 'South School' },
      ] });
    }
    if (url.pathname === '/api/v1/portal/active-organisation') {
      return jsonBody({ activeOrganisationId: body?.organisationId ?? 5 });
    }
    if (url.pathname === '/api/v1/portal/overview') return jsonBody(overview);
    if (url.pathname === '/api/v1/portal/beneficiaries/7') return jsonBody(beneficiaryDetail);
    if (url.pathname === '/api/v1/portal/beneficiaries/8') {
      return jsonBody({
        beneficiary: {
          id: 8,
          firstName: 'Kofi',
          lastName: 'Mensah',
          externalReference: null,
          organisationId: 5,
          organisationName: 'North School',
          organisationTimezone: 'Africa/Accra',
          accessProfile: 'primary_financial',
        },
        outstandingByCurrency: [],
        obligations: [],
        recentTransactions: [],
      });
    }
    if (url.pathname === '/api/v1/portal/obligations/9') return jsonBody(obligationDetail);
    if (url.pathname === '/api/v1/portal/credit/balances') {
      if (typeof creditBalances === 'function') return creditBalances(Number(url.searchParams.get('beneficiaryId')));
      return jsonBody(creditBalances);
    }
    if (url.pathname === '/api/v1/portal/credit/history') {
      if (options.creditHistory) return options.creditHistory(url.searchParams);
      return jsonBody({ entries: [], nextCursor: null });
    }
    if (url.pathname === '/api/v1/portal/fee-definitions') return jsonBody(feeDefinitions);
    if (url.pathname === '/api/v1/portal/transactions') {
      if (options.transactions) return options.transactions(url.searchParams);
      return jsonBody({ items: [], total: 0 });
    }
    if (url.pathname === '/api/v1/portal/products') {
      if (options.products) return options.products(url.searchParams);
      return jsonBody({ items: [], nextCursor: null });
    }
    if (url.pathname === '/api/v1/portal/purchases' && method === 'GET') {
      if (options.purchases) return options.purchases(url.searchParams);
      return jsonBody({ items: [], nextCursor: null });
    }
    if (url.pathname === '/api/v1/portal/access') return jsonBody(options.access ?? []);
    if (url.pathname === '/api/v1/portal/auth/channels') return jsonBody({ channels: options.channels ?? ['email'] });
    if (url.pathname === '/api/v1/portal/auth/otp/request') {
      return jsonBody({ challengeId: 40, phoneE164: '+233241234567', expiresAt: '2026-12-19T12:10:00.000Z', resendAvailableAt: '2026-12-19T12:01:00.000Z' });
    }
    if (url.pathname === '/api/v1/portal/auth/otp/verify') {
      return jsonBody({ person: { id: 3, phoneE164: '+233241234567', displayName: null }, sessionExpiresAt: '2026-12-19T13:00:00.000Z', sessionToken: 'test-session-token' });
    }
    return apiError('NOT_FOUND', `No mock route for ${method} ${url.pathname}`, 404);
  });

  return { calls, spy, callsFor: (path: string) => calls.filter((call) => call.path === path) };
}
