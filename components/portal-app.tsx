'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CircleHelp, CreditCard, Home, Receipt, ShieldCheck, Users } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { BrandLogo } from '@/components/ui/brand-logo';
import { ErrorNotice, LoadingCard } from '@/components/ui/feedback';
import { Sidebar } from '@/components/sidebar';
import { TopNavBar } from '@/components/nav/top-navbar';
import { OverviewPage } from '@/components/pages/overview';
import { BeneficiaryDirectoryPage } from '@/components/pages/beneficiary-directory';
import { BeneficiaryDetailsPage } from '@/components/pages/beneficiary-details';
import { ObligationDetailsPage } from '@/components/pages/obligation-details';
import { PaymentAmountPage, type PaymentAmountSubmission } from '@/components/pages/payment-amount';
import { PaymentHandoffPage } from '@/components/pages/payment-handoff';
import { PaymentStatusPage, type PaymentPurpose } from '@/components/pages/payment-status';
import { TransactionHistoryPage } from '@/components/pages/transaction-history';
import { TransactionDetailPage } from '@/components/pages/transaction-detail';
import { AdvanceCreditLanding } from '@/components/pages/advance-credit-landing';
import { AdvanceCreditPage } from '@/components/pages/advance-credits';
import { AdvanceFundsPage } from '@/components/pages/advance-funds';
import { AdvanceFundingReviewPage } from '@/components/pages/advance-funding-review';
import { AdvanceFundingHandoffPage } from '@/components/pages/advance-funding-handoff';
import { AccessPage } from '@/components/pages/access';
import { formatDateTime } from '@/lib/format';
import {
  parsePortalRoute,
  portalRouteToSearch,
  PROVIDER_REFERENCE_PATTERN,
  type PortalRoute,
} from '@/lib/portal-routes';
import type { FundingDraft, PortalCreditSummary } from '@/lib/portal-types';
import {
  getOtpDeliveryChannels,
  getPortalBeneficiary,
  getPortalCreditBalances,
  getPortalCreditHistory,
  getPortalFeeDefinitions,
  getPortalMe,
  getPortalObligation,
  getPortalOrganisations,
  getPortalOverview,
  getPortalPaymentStatus,
  getPortalReceipt,
  getPortalTransaction,
  getLocalOtp,
  initiatePortalCheckout,
  initiatePortalCreditFunding,
  listPortalAccess,
  listPortalTransactions,
  logoutPortal,
  PortalApiError,
  requestOtp,
  resolvePortalPaymentAttempt,
  setPortalActiveOrganisation,
  verifyOtp,
  type OtpDeliveryChannel,
  type PortalAccessRelationship,
  type PortalBeneficiaryDetail,
  type PortalCheckoutResult,
  type PortalCreditBalance,
  type PortalCreditFundingResult,
  type PortalCreditHistoryEntry,
  type PortalFeeDefinition,
  type PortalObligation,
  type PortalObligationDetail,
  type PortalOrganisation,
  type PortalOverview,
  type PortalPaymentStatus,
  type PortalPerson,
  type PortalTransaction,
  type PortalTransactionDetail,
} from '@/lib/portal-api';
import { isPaymentInFlight } from '@/lib/status';

type ReturnTarget = { label: string; view: PortalView };

type PortalView =
  | { kind: 'auth_phone' }
  | { kind: 'auth_channel'; phoneE164: string }
  | { kind: 'auth_otp'; challengeId: number; phoneE164: string; expiresAt: string | null }
  | { kind: 'organisation_select' }
  | { kind: 'overview' }
  | { kind: 'directory' }
  | { kind: 'beneficiary'; beneficiaryId: number; back: ReturnTarget }
  // null back means the screen was opened from a link; its parent is derived from the loaded record.
  | { kind: 'obligation'; obligationId: number; back: ReturnTarget | null }
  | { kind: 'payment_amount'; obligationId: number; back: ReturnTarget | null }
  | { kind: 'payment_handoff'; checkout: PortalCheckoutResult; obligation: PortalObligationDetail }
  | {
      kind: 'payment_status';
      providerReference: string;
      purpose: PaymentPurpose;
      back: ReturnTarget;
      creditAccount?: ReturnTarget;
      restart?: { obligationId: number; beneficiaryId: number };
    }
  | { kind: 'transactions'; back?: ReturnTarget }
  | { kind: 'transaction_detail'; paymentId: number; back: ReturnTarget }
  | { kind: 'credit_overview' }
  | { kind: 'credit_account'; beneficiaryId: number; back: ReturnTarget }
  | { kind: 'credit_fund'; beneficiaryId: number; back: ReturnTarget; initialDraft: FundingDraft | null }
  | { kind: 'credit_review'; beneficiaryId: number; draft: FundingDraft; idempotencyKey: string; back: ReturnTarget }
  | { kind: 'credit_handoff'; beneficiaryId: number; result: PortalCreditFundingResult }
  | { kind: 'access' };

type CreditAccountState = {
  beneficiary: PortalBeneficiaryDetail;
  balances: PortalCreditBalance[] | null;
  balancesError: boolean;
  history: PortalCreditHistoryEntry[];
  historyError: boolean;
  nextCursor: string | null;
  feeDefinitions: PortalFeeDefinition[];
};

const TRANSACTIONS_PAGE_SIZE = 20;
const CREDIT_HISTORY_PAGE_SIZE = 20;
const MAX_STATUS_CHECKS = 12;
const STATUS_POLL_INTERVAL_MS = 4000;
const PAYSTACK_ORIGIN = 'https://checkout.paystack.com';

function newKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `${prefix}-${crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function keyFor(store: Map<string, string>, signature: string): string {
  let key = store.get(signature);
  if (!key) {
    key = newKey('payer');
    store.set(signature, key);
  }
  return key;
}

function errorInfo(err: unknown): { kind: 'auth' | 'org' | 'other'; message: string } {
  if (err instanceof PortalApiError && err.status === 401) {
    return { kind: 'auth', message: err.message || 'Your session has ended. Sign in again to continue.' };
  }
  if (err instanceof PortalApiError && (err.status === 404 || err.code === 'PORTAL_ORGANISATION_REQUIRED')) {
    return { kind: 'org', message: 'Your access changed. Choose an organisation to continue.' };
  }
  if (err instanceof PortalApiError) return { kind: 'other', message: err.message };
  return { kind: 'other', message: err instanceof Error ? err.message : 'Unable to complete the request.' };
}

function errorMessage(err: unknown): string {
  return errorInfo(err).message;
}

function backToOverview(): ReturnTarget {
  return { label: 'Back to overview', view: { kind: 'overview' } };
}

function beneficiaryView(beneficiaryId: number, back: ReturnTarget): PortalView {
  return { kind: 'beneficiary', beneficiaryId, back };
}

function clearPortalUrl() {
  window.history.replaceState({}, '', window.location.pathname);
}

/** Returns the link for a screen, or null for in-progress screens that should not be linked to. */
function viewToRoute(view: PortalView): PortalRoute | null {
  switch (view.kind) {
    case 'overview':
      return { view: 'overview' };
    case 'directory':
      return { view: 'beneficiaries' };
    case 'beneficiary':
      return { view: 'beneficiary', beneficiaryId: view.beneficiaryId };
    case 'obligation':
      return { view: 'obligation', obligationId: view.obligationId };
    case 'payment_amount':
      return { view: 'payment', obligationId: view.obligationId };
    case 'payment_status':
      if (!PROVIDER_REFERENCE_PATTERN.test(view.providerReference)) return null;
      return { view: 'payment-status', reference: view.providerReference, purpose: view.purpose };
    case 'transactions':
      return { view: 'payments' };
    case 'transaction_detail':
      return { view: 'transaction', paymentId: view.paymentId };
    case 'credit_overview':
      return { view: 'advance-credit' };
    case 'credit_account':
      return { view: 'advance-credit-account', beneficiaryId: view.beneficiaryId };
    case 'credit_fund':
      return { view: 'advance-credit-fund', beneficiaryId: view.beneficiaryId };
    case 'access':
      return { view: 'access' };
    default:
      return null;
  }
}

function routeToView(route: PortalRoute): PortalView {
  switch (route.view) {
    case 'overview':
      return { kind: 'overview' };
    case 'beneficiaries':
      return { kind: 'directory' };
    case 'beneficiary':
      return { kind: 'beneficiary', beneficiaryId: route.beneficiaryId, back: { label: 'Beneficiaries', view: { kind: 'directory' } } };
    case 'obligation':
      return { kind: 'obligation', obligationId: route.obligationId, back: null };
    case 'payment':
      return { kind: 'payment_amount', obligationId: route.obligationId, back: null };
    case 'payment-status':
      return {
        kind: 'payment_status',
        providerReference: route.reference,
        purpose: route.purpose,
        back: route.purpose === 'credit' ? { label: 'Back to advance credit', view: { kind: 'credit_overview' } } : backToOverview(),
        creditAccount: route.purpose === 'credit' ? { label: 'View advance credit', view: { kind: 'credit_overview' } } : undefined,
      };
    case 'payments':
      return { kind: 'transactions' };
    case 'transaction':
      return {
        kind: 'transaction_detail',
        paymentId: route.paymentId,
        back: { label: 'Back to payments', view: { kind: 'transactions' } },
      };
    case 'advance-credit':
      return { kind: 'credit_overview' };
    case 'advance-credit-account':
      return {
        kind: 'credit_account',
        beneficiaryId: route.beneficiaryId,
        back: { label: 'Back to advance credit', view: { kind: 'credit_overview' } },
      };
    case 'advance-credit-fund':
      return {
        kind: 'credit_fund',
        beneficiaryId: route.beneficiaryId,
        back: { label: 'Back to advance credit', view: { kind: 'credit_overview' } },
        initialDraft: null,
      };
    case 'access':
      return { kind: 'access' };
  }
}

/** The screen described by the current browser URL, when the URL is a recognised portal link. */
function viewFromLocation(): PortalView | null {
  const route = parsePortalRoute(window.location.search);
  return route ? routeToView(route) : null;
}

export function PortalApp() {
  const [view, setView] = useState<PortalView>({ kind: 'auth_phone' });
  const [person, setPerson] = useState<PortalPerson | null>(null);
  const [token, setToken] = useState<string | undefined>(undefined);
  const [organisations, setOrganisations] = useState<PortalOrganisation[]>([]);
  const [activeOrganisation, setActiveOrganisation] = useState<PortalOrganisation | null>(null);
  const [booting, setBooting] = useState(true);
  const [selectionBusy, setSelectionBusy] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [primaryAccess, setPrimaryAccess] = useState(false);

  const [phoneInput, setPhoneInput] = useState('');
  const [showAuthHelp, setShowAuthHelp] = useState(false);
  const [deliveryChannels, setDeliveryChannels] = useState<OtpDeliveryChannel[]>([]);
  const [otpInput, setOtpInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [localOtp, setLocalOtp] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'outstanding' | 'settled'>('all');
  const [callbackReference, setCallbackReference] = useState<string | null>(null);
  const callbackHandledRef = useRef(false);

  // Overview
  const [overview, setOverview] = useState<PortalOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState('');
  const [overviewObligations, setOverviewObligations] = useState<Record<number, PortalObligation[]>>({});
  const [overviewObligationsLoading, setOverviewObligationsLoading] = useState(false);
  const [overviewObligationsFailed, setOverviewObligationsFailed] = useState<number[]>([]);
  const [overviewCredit, setOverviewCredit] = useState<PortalCreditBalance[] | null>(null);
  const [overviewCreditError, setOverviewCreditError] = useState(false);
  const [overviewKey, setOverviewKey] = useState(0);

  // Beneficiary
  const [beneficiaryDetail, setBeneficiaryDetail] = useState<PortalBeneficiaryDetail | null>(null);
  const [beneficiaryLoading, setBeneficiaryLoading] = useState(false);
  const [beneficiaryError, setBeneficiaryError] = useState('');
  const [beneficiaryCredit, setBeneficiaryCredit] = useState<PortalCreditBalance[] | null>(null);
  const [beneficiaryCreditError, setBeneficiaryCreditError] = useState(false);
  const [beneficiaryKey, setBeneficiaryKey] = useState(0);

  // Obligation
  const [obligationDetail, setObligationDetail] = useState<PortalObligationDetail | null>(null);
  const [obligationLoading, setObligationLoading] = useState(false);
  const [obligationError, setObligationError] = useState('');
  const [obligationKey, setObligationKey] = useState(0);

  // Fee payment
  const [paymentCredit, setPaymentCredit] = useState<PortalCreditBalance[] | null>(null);
  const [paymentCreditError, setPaymentCreditError] = useState(false);
  const [paymentCreditKey, setPaymentCreditKey] = useState(0);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [handoffError, setHandoffError] = useState('');
  const checkoutKeysRef = useRef(new Map<string, string>());

  // Payment status
  const [paymentStatus, setPaymentStatus] = useState<PortalPaymentStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusRefreshing, setStatusRefreshing] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [pollStopped, setPollStopped] = useState(false);
  const [resolveAction, setResolveAction] = useState<'mark_failed' | 'retry' | null>(null);
  const [resolveReason, setResolveReason] = useState('');
  const [resolveError, setResolveError] = useState('');
  const [resolveResult, setResolveResult] = useState<string | null>(null);
  const [resolvingAttempt, setResolvingAttempt] = useState(false);
  const [statusKey, setStatusKey] = useState(0);

  // Transactions and receipts
  const [transactions, setTransactions] = useState<PortalTransaction[]>([]);
  const [transactionsTotal, setTransactionsTotal] = useState(0);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState('');
  const [transactionsMoreLoading, setTransactionsMoreLoading] = useState(false);
  const [transactionsMoreError, setTransactionsMoreError] = useState('');
  const [transactionsKey, setTransactionsKey] = useState(0);
  const [transactionDetail, setTransactionDetail] = useState<PortalTransactionDetail | null>(null);
  const [transactionIsReceipt, setTransactionIsReceipt] = useState(false);
  const [transactionLoading, setTransactionLoading] = useState(false);
  const [transactionError, setTransactionError] = useState('');
  const [transactionKey, setTransactionKey] = useState(0);

  // Advance credit
  const [creditSummaries, setCreditSummaries] = useState<PortalCreditSummary[] | null>(null);
  const [creditOverviewLoading, setCreditOverviewLoading] = useState(false);
  const [creditOverviewError, setCreditOverviewError] = useState('');
  const [creditOverviewKey, setCreditOverviewKey] = useState(0);
  const [creditAccount, setCreditAccount] = useState<CreditAccountState | null>(null);
  const [creditAccountLoading, setCreditAccountLoading] = useState(false);
  const [creditAccountError, setCreditAccountError] = useState('');
  const [creditAccountKey, setCreditAccountKey] = useState(0);
  const [creditHistoryMoreLoading, setCreditHistoryMoreLoading] = useState(false);
  const [creditHistoryMoreError, setCreditHistoryMoreError] = useState('');
  const [fundingFeeDefinitions, setFundingFeeDefinitions] = useState<PortalFeeDefinition[]>([]);
  const [fundingFeeDefinitionsLoading, setFundingFeeDefinitionsLoading] = useState(false);
  const [fundingFeeDefinitionsError, setFundingFeeDefinitionsError] = useState(false);
  const [fundingFeeDefinitionsKey, setFundingFeeDefinitionsKey] = useState(0);
  const [fundingBusy, setFundingBusy] = useState(false);
  const [fundingError, setFundingError] = useState('');
  const [fundingHandoffError, setFundingHandoffError] = useState('');
  const fundingKeysRef = useRef(new Map<string, string>());

  // Access
  const [accessList, setAccessList] = useState<PortalAccessRelationship[]>([]);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState('');
  const [accessKey, setAccessKey] = useState(0);

  const canViewPrimaryFinancialData = primaryAccess;

  function clearOrgData() {
    setOverview(null);
    setOverviewError('');
    setOverviewObligations({});
    setOverviewObligationsFailed([]);
    setOverviewCredit(null);
    setOverviewCreditError(false);
    setPrimaryAccess(false);
    setBeneficiaryDetail(null);
    setBeneficiaryError('');
    setBeneficiaryCredit(null);
    setBeneficiaryCreditError(false);
    setObligationDetail(null);
    setObligationError('');
    setPaymentCredit(null);
    setPaymentCreditError(false);
    setPaymentError('');
    setHandoffError('');
    setPaymentStatus(null);
    setStatusError('');
    setResolveResult(null);
    setTransactions([]);
    setTransactionsTotal(0);
    setTransactionsError('');
    setTransactionsMoreError('');
    setTransactionDetail(null);
    setTransactionError('');
    setCreditSummaries(null);
    setCreditOverviewError('');
    setCreditAccount(null);
    setCreditAccountError('');
    setCreditHistoryMoreError('');
    setFundingError('');
    setFundingHandoffError('');
    setAccessList([]);
    setAccessError('');
    checkoutKeysRef.current.clear();
    fundingKeysRef.current.clear();
  }

  function expireSession(message?: string) {
    setPerson(null);
    setToken(undefined);
    setOrganisations([]);
    setActiveOrganisation(null);
    clearOrgData();
    clearPortalUrl();
    setAuthError(message ?? 'Your session has ended. Sign in again to continue.');
    setView({ kind: 'auth_phone' });
  }

  function resetToOrganisationSelect(message: string) {
    clearOrgData();
    clearPortalUrl();
    setActiveOrganisation(null);
    setSessionError(message);
    setView({ kind: 'organisation_select' });
    void getPortalOrganisations(token)
      .then((result) => setOrganisations(result.organisations))
      .catch(() => undefined);
  }

  /** Applies the shared session rules to a failed request. Returns true when the session or organisation was reset. */
  function applyRequestError(err: unknown, setError: (message: string) => void): boolean {
    const info = errorInfo(err);
    if (info.kind === 'auth') {
      expireSession(info.message);
      return true;
    }
    if (info.kind === 'org') {
      resetToOrganisationSelect(info.message);
      return true;
    }
    setError(info.message);
    return false;
  }

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('paymentReference');
    if (reference && PROVIDER_REFERENCE_PATTERN.test(reference)) {
      setCallbackReference(reference);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Keep the browser URL on the current screen so main screens can be linked to and the
  // browser's back/forward buttons move between screens instead of leaving the portal.
  useEffect(() => {
    if (!person || !activeOrganisation) return;
    const route = viewToRoute(view);
    if (!route) return;
    const next = portalRouteToSearch(route);
    if (window.location.search === next) return;
    window.history.pushState({ portalRoute: next }, '', `${window.location.pathname}${next}`);
  }, [view, person, activeOrganisation]);

  useEffect(() => {
    if (!person || !activeOrganisation) return;
    const onPopState = () => {
      const route = parsePortalRoute(window.location.search);
      if (route) setView(routeToView(route));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [person, activeOrganisation]);

  useEffect(() => {
    let active = true;
    void (async () => {
      let authenticatedPerson: PortalPerson | null = null;
      try {
        const me = await getPortalMe();
        authenticatedPerson = me.person;
        if (!active) return;
        setPerson(me.person);
        const result = await getPortalOrganisations();
        if (!active) return;
        setOrganisations(result.organisations);
        const selected = result.organisations.find((item) => item.organisationId === me.activeOrganisationId) ?? null;
        setActiveOrganisation(selected);
        setView(selected ? viewFromLocation() ?? { kind: 'overview' } : { kind: 'organisation_select' });
      } catch (err) {
        if (!active) return;
        if (authenticatedPerson) {
          setPerson(authenticatedPerson);
          setView({ kind: 'organisation_select' });
          setSessionError(errorMessage(err));
        } else {
          setView({ kind: 'auth_phone' });
          if (err instanceof PortalApiError && err.code !== 'PORTAL_UNAUTHENTICATED') setAuthError(err.message);
        }
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!callbackReference || !person || !activeOrganisation || booting || callbackHandledRef.current) return;
    callbackHandledRef.current = true;
    setView({
      kind: 'payment_status',
      providerReference: callbackReference,
      purpose: 'unknown',
      back: backToOverview(),
    });
  }, [callbackReference, person, activeOrganisation, booting]);

  // Overview and directory data: totals come straight from the overview endpoint,
  // while the fee list and credit summary are loaded per beneficiary with the session token.
  const overviewNeeded = view.kind === 'overview' || view.kind === 'directory';
  useEffect(() => {
    if (!person || !activeOrganisation || !overviewNeeded) return;
    let alive = true;
    const isOverview = view.kind === 'overview';
    setOverviewLoading(true);
    setOverviewError('');
    if (isOverview) {
      setOverviewObligations({});
      setOverviewObligationsFailed([]);
      setOverviewObligationsLoading(true);
      setOverviewCredit(null);
      setOverviewCreditError(false);
    }
    void (async () => {
      try {
        const data = await getPortalOverview(token);
        if (!alive) return;
        setOverview(data);
        setOverviewLoading(false);
        setPrimaryAccess(data.beneficiaries.some((b) => b.accessProfile === 'primary_financial'));
        if (!isOverview) return;
        const [creditResults, obligationResults] = await Promise.all([
          Promise.allSettled(data.beneficiaries.map((beneficiary) => getPortalCreditBalances(beneficiary.beneficiaryId, token))),
          Promise.allSettled(data.beneficiaries.map((beneficiary) => getPortalBeneficiary(beneficiary.beneficiaryId, token))),
        ]);
        if (!alive) return;
        const reasons = [...creditResults, ...obligationResults]
          .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
          .map((result) => result.reason);
        const authReason = reasons.find((reason) => reason instanceof PortalApiError && reason.status === 401);
        if (authReason) { expireSession(authReason.message); return; }
        const orgReason = reasons.find((reason) => reason instanceof PortalApiError && (reason.status === 404 || reason.code === 'PORTAL_ORGANISATION_REQUIRED'));
        if (orgReason) { resetToOrganisationSelect('Your access changed. Choose an organisation to continue.'); return; }

        if (creditResults.every((result) => result.status === 'fulfilled')) {
          setOverviewCredit(creditResults.flatMap((result) => (result as PromiseFulfilledResult<PortalCreditBalance[]>).value));
        } else {
          setOverviewCreditError(true);
        }
        const obligations: Record<number, PortalObligation[]> = {};
        const failed: number[] = [];
        obligationResults.forEach((result, index) => {
          const beneficiary = data.beneficiaries[index];
          if (result.status === 'fulfilled') obligations[beneficiary.beneficiaryId] = result.value.obligations;
          else failed.push(beneficiary.beneficiaryId);
        });
        setOverviewObligations(obligations);
        setOverviewObligationsFailed(failed);
        setOverviewObligationsLoading(false);
      } catch (err) {
        if (!alive) return;
        setOverviewLoading(false);
        setOverviewObligationsLoading(false);
        applyRequestError(err, setOverviewError);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, view, overviewKey]);

  const beneficiaryId = view.kind === 'beneficiary' ? view.beneficiaryId : null;
  useEffect(() => {
    if (!person || !activeOrganisation || beneficiaryId === null) return;
    let alive = true;
    setBeneficiaryDetail(null);
    setBeneficiaryLoading(true);
    setBeneficiaryError('');
    setBeneficiaryCredit(null);
    setBeneficiaryCreditError(false);
    void getPortalBeneficiary(beneficiaryId, token)
      .then((data) => {
        if (!alive) return;
        setBeneficiaryDetail(data);
        if (data.beneficiary.accessProfile === 'primary_financial') setPrimaryAccess(true);
      })
      .catch((err) => { if (alive) applyRequestError(err, setBeneficiaryError); })
      .finally(() => { if (alive) setBeneficiaryLoading(false); });
    void getPortalCreditBalances(beneficiaryId, token)
      .then((data) => { if (alive) setBeneficiaryCredit(data); })
      .catch(() => { if (alive) setBeneficiaryCreditError(true); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, beneficiaryId, beneficiaryKey]);

  const obligationId = view.kind === 'obligation' || view.kind === 'payment_amount' ? view.obligationId : null;
  useEffect(() => {
    if (!person || !activeOrganisation || obligationId === null) return;
    let alive = true;
    setObligationDetail(null);
    setObligationLoading(true);
    setObligationError('');
    void getPortalObligation(obligationId, token)
      .then((data) => { if (alive) setObligationDetail(data); })
      .catch((err) => { if (alive) applyRequestError(err, setObligationError); })
      .finally(() => { if (alive) setObligationLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, obligationId, obligationKey]);

  const paymentCreditBeneficiaryId =
    view.kind === 'payment_amount' && obligationDetail?.id === view.obligationId ? obligationDetail.beneficiary.id : null;
  useEffect(() => {
    if (!person || !activeOrganisation || paymentCreditBeneficiaryId === null) return;
    let alive = true;
    setPaymentCredit(null);
    setPaymentCreditError(false);
    void getPortalCreditBalances(paymentCreditBeneficiaryId, token)
      .then((data) => { if (alive) setPaymentCredit(data); })
      .catch(() => { if (alive) setPaymentCreditError(true); });
    return () => { alive = false; };
  }, [person, activeOrganisation, token, paymentCreditBeneficiaryId, paymentCreditKey]);

  useEffect(() => {
    if (!person || !activeOrganisation || view.kind !== 'transactions') return;
    let alive = true;
    setTransactions([]);
    setTransactionsTotal(0);
    setTransactionsLoading(true);
    setTransactionsError('');
    setTransactionsMoreError('');
    void listPortalTransactions({ limit: TRANSACTIONS_PAGE_SIZE, offset: 0 }, token)
      .then((data) => {
        if (!alive) return;
        setTransactions(data.items);
        setTransactionsTotal(data.total);
      })
      .catch((err) => { if (alive) applyRequestError(err, setTransactionsError); })
      .finally(() => { if (alive) setTransactionsLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, view, transactionsKey]);

  const transactionDetailId = view.kind === 'transaction_detail' ? view.paymentId : null;
  useEffect(() => {
    if (!person || !activeOrganisation || transactionDetailId === null) return;
    let alive = true;
    setTransactionDetail(null);
    setTransactionIsReceipt(false);
    setTransactionLoading(true);
    setTransactionError('');
    void (async () => {
      try {
        try {
          const receipt = await getPortalReceipt(transactionDetailId, token);
          if (!alive) return;
          setTransactionDetail(receipt);
          setTransactionIsReceipt(true);
        } catch (err) {
          if (!alive) return;
          if (err instanceof PortalApiError && err.code === 'PORTAL_RECEIPT_NOT_AVAILABLE') {
            const transaction = await getPortalTransaction(transactionDetailId, token);
            if (!alive) return;
            setTransactionDetail(transaction);
            setTransactionIsReceipt(false);
          } else {
            throw err;
          }
        }
      } catch (err) {
        if (alive) applyRequestError(err, setTransactionError);
      } finally {
        if (alive) setTransactionLoading(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, transactionDetailId, transactionKey]);

  const statusReference = view.kind === 'payment_status' ? view.providerReference : null;
  useEffect(() => {
    if (!person || !activeOrganisation || statusReference === null) return;
    let alive = true;
    setPaymentStatus(null);
    setStatusLoading(true);
    setStatusError('');
    setPollStopped(false);
    setResolveAction(null);
    setResolveReason('');
    setResolveError('');
    setResolveResult(null);
    void getPortalPaymentStatus(statusReference, token)
      .then((data) => { if (alive) setPaymentStatus(data); })
      .catch((err) => { if (alive) applyRequestError(err, setStatusError); })
      .finally(() => { if (alive) setStatusLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, statusReference, statusKey]);

  useEffect(() => {
    if (!person || !activeOrganisation || statusReference === null) return;
    if (!paymentStatus || !isPaymentInFlight(paymentStatus.status)) return;
    let alive = true;
    let checks = 0;
    setPollStopped(false);
    const timer = setInterval(() => {
      if (!alive) return;
      checks += 1;
      if (checks > MAX_STATUS_CHECKS) {
        clearInterval(timer);
        if (alive) setPollStopped(true);
        return;
      }
      void getPortalPaymentStatus(statusReference, token)
        .then((data) => {
          if (!alive) return;
          setPaymentStatus(data);
          if (!isPaymentInFlight(data.status)) clearInterval(timer);
        })
        .catch(() => { /* manual refresh remains available */ });
    }, STATUS_POLL_INTERVAL_MS);
    return () => { alive = false; clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, statusReference, paymentStatus?.status]);

  useEffect(() => {
    if (!person || !activeOrganisation || view.kind !== 'credit_overview') return;
    let alive = true;
    setCreditSummaries(null);
    setCreditOverviewLoading(true);
    setCreditOverviewError('');
    void (async () => {
      try {
        const data = await getPortalOverview(token);
        if (!alive) return;
        const results = await Promise.allSettled(
          data.beneficiaries.map((beneficiary) => getPortalCreditBalances(beneficiary.beneficiaryId, token)),
        );
        if (!alive) return;
        const reasons = results
          .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
          .map((result) => result.reason);
        const authReason = reasons.find((reason) => reason instanceof PortalApiError && reason.status === 401);
        if (authReason) { expireSession(authReason.message); return; }
        const orgReason = reasons.find((reason) => reason instanceof PortalApiError && (reason.status === 404 || reason.code === 'PORTAL_ORGANISATION_REQUIRED'));
        if (orgReason) { resetToOrganisationSelect('Your access changed. Choose an organisation to continue.'); return; }
        setCreditSummaries(
          data.beneficiaries.map((beneficiary, index) => {
            const result = results[index];
            return {
              beneficiaryId: beneficiary.beneficiaryId,
              firstName: beneficiary.firstName,
              lastName: beneficiary.lastName,
              accessProfile: beneficiary.accessProfile,
              balances: result.status === 'fulfilled' ? result.value : null,
              error: result.status === 'rejected',
            };
          }),
        );
      } catch (err) {
        if (alive) applyRequestError(err, setCreditOverviewError);
      } finally {
        if (alive) setCreditOverviewLoading(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, view, creditOverviewKey]);

  const creditAccountBeneficiaryId =
    view.kind === 'credit_account' || view.kind === 'credit_fund' ? view.beneficiaryId : null;
  useEffect(() => {
    if (!person || !activeOrganisation || creditAccountBeneficiaryId === null) return;
    let alive = true;
    setCreditAccount(null);
    setCreditAccountLoading(true);
    setCreditAccountError('');
    setCreditHistoryMoreError('');
    void (async () => {
      try {
        const results = await Promise.allSettled([
          getPortalBeneficiary(creditAccountBeneficiaryId, token),
          getPortalCreditBalances(creditAccountBeneficiaryId, token),
          getPortalCreditHistory({ beneficiaryId: creditAccountBeneficiaryId, limit: CREDIT_HISTORY_PAGE_SIZE }, token),
          getPortalFeeDefinitions(creditAccountBeneficiaryId, token),
        ]);
        if (!alive) return;
        const rejected = results
          .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
          .map((result) => result.reason);
        const authReason = rejected.find((reason) => reason instanceof PortalApiError && reason.status === 401);
        if (authReason) { expireSession(authReason.message); return; }
        const orgReason = rejected.find((reason) => reason instanceof PortalApiError && (reason.status === 404 || reason.code === 'PORTAL_ORGANISATION_REQUIRED'));
        if (orgReason) { resetToOrganisationSelect('Your access changed. Choose an organisation to continue.'); return; }

        const [beneficiaryResult, balancesResult, historyResult, feeDefinitionsResult] = results;
        if (beneficiaryResult.status === 'rejected') {
          setCreditAccountError(errorMessage(beneficiaryResult.reason));
          return;
        }
        if (beneficiaryResult.value.beneficiary.accessProfile === 'primary_financial') setPrimaryAccess(true);
        setCreditAccount({
          beneficiary: beneficiaryResult.value,
          balances: balancesResult.status === 'fulfilled' ? balancesResult.value : null,
          balancesError: balancesResult.status === 'rejected',
          history: historyResult.status === 'fulfilled' ? historyResult.value.entries : [],
          historyError: historyResult.status === 'rejected',
          nextCursor: historyResult.status === 'fulfilled' ? historyResult.value.nextCursor : null,
          feeDefinitions: feeDefinitionsResult.status === 'fulfilled' ? feeDefinitionsResult.value : [],
        });
      } catch (err) {
        if (alive) applyRequestError(err, setCreditAccountError);
      } finally {
        if (alive) setCreditAccountLoading(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, creditAccountBeneficiaryId, creditAccountKey]);

  const fundingBeneficiaryId =
    view.kind === 'credit_fund' || view.kind === 'credit_review' || view.kind === 'credit_handoff' ? view.beneficiaryId : null;
  useEffect(() => {
    if (!person || !activeOrganisation || fundingBeneficiaryId === null) return;
    let alive = true;
    setFundingFeeDefinitionsLoading(true);
    setFundingFeeDefinitionsError(false);
    void getPortalFeeDefinitions(fundingBeneficiaryId, token)
      .then((data) => { if (alive) setFundingFeeDefinitions(data); })
      .catch(() => {
        if (!alive) return;
        setFundingFeeDefinitions([]);
        setFundingFeeDefinitionsError(true);
      })
      .finally(() => { if (alive) setFundingFeeDefinitionsLoading(false); });
    return () => { alive = false; };
  }, [person, activeOrganisation, token, fundingBeneficiaryId, fundingFeeDefinitionsKey]);

  useEffect(() => {
    if (!person || !activeOrganisation || view.kind !== 'access') return;
    let alive = true;
    setAccessLoading(true);
    setAccessError('');
    void listPortalAccess(token)
      .then((data) => { if (alive) setAccessList(data); })
      .catch((err) => { if (alive) applyRequestError(err, setAccessError); })
      .finally(() => { if (alive) setAccessLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, activeOrganisation, token, view, accessKey]);

  // A link can point straight at the payment or funding forms; send contacts without payment
  // access back to the read-only record they came from.
  useEffect(() => {
    if (view.kind !== 'payment_amount' || !obligationDetail || obligationDetail.id !== view.obligationId) return;
    if (obligationDetail.accessProfile === 'primary_financial') return;
    setView({ kind: 'obligation', obligationId: view.obligationId, back: view.back });
  }, [view, obligationDetail]);

  useEffect(() => {
    if (view.kind !== 'credit_fund' || !creditAccount) return;
    if (creditAccount.beneficiary.beneficiary.id !== view.beneficiaryId) return;
    if (creditAccount.beneficiary.beneficiary.accessProfile === 'primary_financial') return;
    setView({ kind: 'credit_account', beneficiaryId: view.beneficiaryId, back: view.back });
  }, [view, creditAccount]);

  const fundingCurrency = useMemo(() => {
    const activeDefinition = fundingFeeDefinitions.find((definition) => definition.status === 'active');
    if (activeDefinition?.currency) return activeDefinition.currency;
    if (creditAccount?.balances && creditAccount.balances.length > 0) return creditAccount.balances[0]!.currency;
    if (creditAccount?.beneficiary.outstandingByCurrency.length) return creditAccount.beneficiary.outstandingByCurrency[0]!.currency;
    return null;
  }, [fundingFeeDefinitions, creditAccount]);

  async function refreshOrganisations() {
    try {
      const result = await getPortalOrganisations(token);
      setOrganisations(result.organisations);
      setSessionError('');
    } catch (err) {
      applyRequestError(err, setSessionError);
    }
  }

  async function handleSelectOrganisation(item: PortalOrganisation) {
    clearOrgData();
    setActiveOrganisation(null);
    setView({ kind: 'organisation_select' });
    setSelectionBusy(true);
    setSessionError('');
    try {
      await setPortalActiveOrganisation(item.organisationId, token);
      setActiveOrganisation(item);
      setView({ kind: 'overview' });
    } catch (err) {
      applyRequestError(err, setSessionError);
    } finally {
      setSelectionBusy(false);
    }
  }

  async function handleContinueToOtpChannels(e: FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const result = await getOtpDeliveryChannels();
      setDeliveryChannels(
        result.channels.filter(
          (channel) =>
            channel !== 'local' ||
            (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_PAYER_OTP_TEST_MODE === 'true'),
        ),
      );
      setView({ kind: 'auth_channel', phoneE164: phoneInput });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load verification methods. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRequestOtp(channel: OtpDeliveryChannel, phoneE164: string) {
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await requestOtp(phoneE164, channel);
      let code: string | null = null;
      if (channel === 'local') {
        if (process.env.NODE_ENV !== 'development' || process.env.NEXT_PUBLIC_PAYER_OTP_TEST_MODE !== 'true') {
          throw new Error('The local verification outbox is unavailable.');
        }
        code = (await getLocalOtp(res.challengeId)).code;
      }
      setOtpInput('');
      setLocalOtp(code);
      setView({ kind: 'auth_otp', challengeId: res.challengeId, phoneE164: res.phoneE164, expiresAt: res.expiresAt ?? null });
    } catch (err) {
      setAuthError(
        err instanceof PortalApiError && err.code === 'OTP_DELIVERY_UNAVAILABLE'
          ? 'We could not deliver a verification code. Check your contact details with the organisation or try again later.'
          : err instanceof Error
            ? err.message
            : 'We could not send a verification code. Please try again.',
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    if (view.kind !== 'auth_otp') return;
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await verifyOtp(view.challengeId, otpInput);
      setPerson(res.person);
      setToken(res.sessionToken);
      setActiveOrganisation(null);
      clearOrgData();
      setView({ kind: 'organisation_select' });
      setSelectionBusy(true);
      try {
        const [me, organisationResult] = await Promise.all([
          getPortalMe(res.sessionToken),
          getPortalOrganisations(res.sessionToken),
        ]);
        setOrganisations(organisationResult.organisations);
        const selected = organisationResult.organisations.find((item) => item.organisationId === me.activeOrganisationId) ?? null;
        setActiveOrganisation(selected);
        setView(selected ? viewFromLocation() ?? { kind: 'overview' } : { kind: 'organisation_select' });
      } catch (err) {
        applyRequestError(err, setSessionError);
      } finally {
        setSelectionBusy(false);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await logoutPortal(token).catch(() => undefined);
    setPerson(null);
    setToken(undefined);
    setOrganisations([]);
    setActiveOrganisation(null);
    clearOrgData();
    clearPortalUrl();
    setSessionError('');
    setView({ kind: 'auth_phone' });
  }

  function openBeneficiary(beneficiaryIdToOpen: number, back: ReturnTarget) {
    setView(beneficiaryView(beneficiaryIdToOpen, back));
  }

  function openObligation(obligationIdToOpen: number, beneficiary: { id: number; firstName: string; lastName: string }, back: ReturnTarget) {
    setView({
      kind: 'obligation',
      obligationId: obligationIdToOpen,
      back: {
        label: `Back to ${beneficiary.firstName} ${beneficiary.lastName}`,
        view: beneficiaryView(beneficiary.id, back),
      },
    });
  }

  function openPaymentAmount(obligationIdToPay: number, back: ReturnTarget) {
    setPaymentError('');
    setPaymentCredit(null);
    setPaymentCreditError(false);
    setView({ kind: 'payment_amount', obligationId: obligationIdToPay, back });
  }

  async function handleStartPayment(submission: PaymentAmountSubmission) {
    if (view.kind !== 'payment_amount') return;
    const obligation = obligationDetail?.id === view.obligationId ? obligationDetail : null;
    if (!obligation) {
      setPaymentError('The fee could not be loaded. Go back and try again.');
      return;
    }
    if (BigInt(submission.amountMinor) <= 0n || BigInt(submission.amountMinor) > BigInt(obligation.outstandingMinor)) {
      setPaymentError('Enter an amount greater than zero and no more than the outstanding balance.');
      return;
    }
    setPaymentBusy(true);
    setPaymentError('');
    const credit = submission.creditAllocation;
    const signature = `fee|${obligation.id}|${submission.amountMinor}|${credit ? `${credit.feeDefinitionId ?? ''}:${credit.creditCategory}:${credit.amountMinor}` : 'none'}`;
    const idempotencyKey = keyFor(checkoutKeysRef.current, signature);
    try {
      const checkout = await initiatePortalCheckout(
        {
          obligationId: obligation.id,
          amountMinor: submission.amountMinor,
          idempotencyKey,
          creditAllocation: submission.creditAllocation,
        },
        token,
      );
      if (checkout.principalAmountMinor !== submission.amountMinor) {
        throw new Error('We could not confirm the payment summary from the payment service. Check your payment history before trying again.');
      }
      if (checkout.currency !== obligation.currency) {
        throw new Error('The payment service returned a different currency for this fee. Check your payment history before trying again.');
      }
      if (checkout.grossChargeAmountMinor !== checkout.amountMinor) {
        throw new Error('The payment service returned a total that does not match its own summary. Check your payment history before trying again.');
      }
      if (!PROVIDER_REFERENCE_PATTERN.test(checkout.providerReference)) {
        throw new Error('The payment reference could not be verified.');
      }
      setHandoffError('');
      setView({ kind: 'payment_handoff', checkout, obligation });
    } catch (err) {
      applyRequestError(err, setPaymentError);
    } finally {
      setPaymentBusy(false);
    }
  }

  function redirectToProvider(checkoutUrl: string, onError: (message: string) => void) {
    try {
      const destination = new URL(checkoutUrl);
      if (destination.origin !== PAYSTACK_ORIGIN) {
        throw new Error('The payment provider returned an unexpected payment address, so the redirect was blocked.');
      }
      window.location.assign(destination.toString());
    } catch (err) {
      onError(err instanceof Error ? err.message : 'The payment page could not be opened.');
    }
  }

  function openStatusForHandoff() {
    if (view.kind !== 'payment_handoff') return;
    setView({
      kind: 'payment_status',
      providerReference: view.checkout.providerReference,
      purpose: 'fee',
      back: { label: 'Back to payments', view: { kind: 'transactions' } },
      restart: { obligationId: view.obligation.id, beneficiaryId: view.obligation.beneficiary.id },
    });
  }

  function restartFeePayment() {
    if (view.kind !== 'payment_status' || !view.restart) return;
    for (const key of [...checkoutKeysRef.current.keys()]) {
      if (key.startsWith(`fee|${view.restart.obligationId}|`)) checkoutKeysRef.current.delete(key);
    }
    setView({
      kind: 'obligation',
      obligationId: view.restart.obligationId,
      back: {
        label: 'Back to beneficiary',
        view: beneficiaryView(view.restart.beneficiaryId, { label: 'Beneficiaries', view: { kind: 'directory' } }),
      },
    });
  }

  async function refreshPaymentStatus() {
    if (statusReference === null) return;
    setStatusRefreshing(true);
    setStatusError('');
    try {
      setPaymentStatus(await getPortalPaymentStatus(statusReference, token));
    } catch (err) {
      applyRequestError(err, setStatusError);
    } finally {
      setStatusRefreshing(false);
    }
  }

  async function handleResolveAttempt() {
    if (!paymentStatus || !resolveAction) return;
    setResolvingAttempt(true);
    setResolveError('');
    setResolveResult(null);
    try {
      const result = await resolvePortalPaymentAttempt(
        paymentStatus.attemptId,
        { action: resolveAction, reason: resolveReason.trim(), idempotencyKey: newKey('payer-resolve') },
        token,
      );
      setResolveResult(
        result.action === 'retry'
          ? result.changed
            ? 'A new payment attempt was started. We are checking its status now.'
            : 'A new payment attempt is already in progress. We are checking its status now.'
          : result.changed
            ? 'This payment attempt was recorded as failed. You can start a new payment from the fee if you still need to pay.'
            : 'This payment attempt was already recorded as failed.',
      );
      setResolveAction(null);
      setResolveReason('');
      await refreshPaymentStatus();
    } catch (err) {
      applyRequestError(err, setResolveError);
    } finally {
      setResolvingAttempt(false);
    }
  }

  async function loadMoreTransactions() {
    if (transactionsMoreLoading) return;
    setTransactionsMoreLoading(true);
    setTransactionsMoreError('');
    try {
      const data = await listPortalTransactions({ limit: TRANSACTIONS_PAGE_SIZE, offset: transactions.length }, token);
      setTransactions((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...data.items.filter((item) => !seen.has(item.id))];
      });
      setTransactionsTotal(data.total);
    } catch (err) {
      applyRequestError(err, setTransactionsMoreError);
    } finally {
      setTransactionsMoreLoading(false);
    }
  }

  function openCreditAccount(beneficiaryIdToOpen: number, back: ReturnTarget) {
    setCreditHistoryMoreError('');
    setView({ kind: 'credit_account', beneficiaryId: beneficiaryIdToOpen, back });
  }

  function openCreditFund() {
    if (view.kind !== 'credit_account') return;
    setFundingError('');
    setFundingHandoffError('');
    setView({ kind: 'credit_fund', beneficiaryId: view.beneficiaryId, back: view.back, initialDraft: null });
  }

  function handleFundingSubmit(draft: FundingDraft) {
    if (view.kind !== 'credit_fund') return;
    setFundingError('');
    const signature = [
      'credit',
      view.beneficiaryId,
      draft.amountMinor,
      [...draft.distribution]
        .sort((a, b) => (a.feeDefinitionId ?? Number.MAX_SAFE_INTEGER) - (b.feeDefinitionId ?? Number.MAX_SAFE_INTEGER) || a.amountMinor.localeCompare(b.amountMinor))
        .map((line) => `${line.feeDefinitionId ?? 'general'}:${line.amountMinor}`)
        .join(','),
    ].join('|');
    const idempotencyKey = keyFor(fundingKeysRef.current, signature);
    setView({
      kind: 'credit_review',
      beneficiaryId: view.beneficiaryId,
      draft,
      idempotencyKey,
      back: view.back,
    });
  }

  async function handleConfirmFunding() {
    if (view.kind !== 'credit_review') return;
    setFundingBusy(true);
    setFundingError('');
    try {
      const result = await initiatePortalCreditFunding(
        {
          beneficiaryId: view.beneficiaryId,
          amountMinor: view.draft.amountMinor,
          idempotencyKey: view.idempotencyKey,
          distribution: view.draft.distribution.map((line) => ({ amountMinor: line.amountMinor, feeDefinitionId: line.feeDefinitionId })),
        },
        token,
      );
      if (!PROVIDER_REFERENCE_PATTERN.test(result.providerReference)) {
        throw new Error('The payment reference could not be verified.');
      }
      if (result.principalAmountMinor !== view.draft.amountMinor) {
        throw new Error('We could not confirm the funding summary from the payment service. Check your advance credit status before trying again.');
      }
      if (fundingCurrency !== null && result.currency !== fundingCurrency) {
        throw new Error('The payment service returned a different currency for this funding. Check your advance credit status before trying again.');
      }
      if (result.grossChargeAmountMinor !== result.amountMinor) {
        throw new Error('The payment service returned a total that does not match its own summary. Check your advance credit status before trying again.');
      }
      setFundingHandoffError('');
      setView({ kind: 'credit_handoff', beneficiaryId: view.beneficiaryId, result });
    } catch (err) {
      applyRequestError(err, setFundingError);
    } finally {
      setFundingBusy(false);
    }
  }

  function openStatusForFundingHandoff() {
    if (view.kind !== 'credit_handoff') return;
    const accountView: PortalView = {
      kind: 'credit_account',
      beneficiaryId: view.beneficiaryId,
      back: { label: 'Back to advance credit', view: { kind: 'credit_overview' } },
    };
    setView({
      kind: 'payment_status',
      providerReference: view.result.providerReference,
      purpose: 'credit',
      back: { label: 'Back to advance credit', view: accountView },
      creditAccount: { label: 'View advance credit', view: accountView },
    });
  }

  async function loadMoreCreditHistory() {
    if (!creditAccount || !creditAccount.nextCursor || view.kind !== 'credit_account' || creditHistoryMoreLoading) return;
    const cursor = Number(creditAccount.nextCursor);
    if (!Number.isFinite(cursor)) {
      setCreditHistoryMoreError('More credit history is not available.');
      return;
    }
    const beneficiaryIdToLoad = view.beneficiaryId;
    setCreditHistoryMoreLoading(true);
    setCreditHistoryMoreError('');
    try {
      const data = await getPortalCreditHistory(
        { beneficiaryId: beneficiaryIdToLoad, limit: CREDIT_HISTORY_PAGE_SIZE, cursor },
        token,
      );
      setCreditAccount((current) => {
        if (!current) return current;
        const seen = new Set(current.history.map((entry) => entry.id));
        return {
          ...current,
          history: [...current.history, ...data.entries.filter((entry) => !seen.has(entry.id))],
          nextCursor: data.nextCursor,
        };
      });
    } catch (err) {
      applyRequestError(err, setCreditHistoryMoreError);
    } finally {
      setCreditHistoryMoreLoading(false);
    }
  }

  if (booting) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-card border border-line bg-surface p-8 text-center shadow-card">
          <BrandLogo className="h-10 w-auto" />
          <p className="text-sm text-ink-2">Loading Aseda Payer Portal…</p>
        </div>
      </main>
    );
  }

  if (!person || view.kind === 'auth_phone' || view.kind === 'auth_channel' || view.kind === 'auth_otp') {
    const heading = showAuthHelp
      ? 'Login and portal help'
      : view.kind === 'auth_otp'
        ? 'Enter verification code'
        : view.kind === 'auth_channel'
          ? 'Choose how to receive your code'
          : 'Sign in with your phone';
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-6 flex flex-col items-center gap-2 text-center">
            <BrandLogo className="h-11 w-auto" />
            <p className="text-sm text-ink-2">Fee balances, payments and receipts in one place.</p>
          </div>
          <div className="rounded-card border border-line bg-surface p-6 shadow-card sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-balance text-ink">{heading}</h1>
                <p className="mt-2 text-sm leading-6 text-ink-2">
                  {showAuthHelp
                    ? 'Follow these steps to sign in and get help if a code cannot be delivered.'
                    : view.kind === 'auth_otp'
                      ? 'Enter the 6-digit verification code we sent for this sign-in.'
                      : view.kind === 'auth_channel'
                        ? `Choose an available method for ${view.phoneE164}.`
                        : 'View authorised fee balances, due dates, and confirmed receipts.'}
                </p>
              </div>
              {!showAuthHelp && (
                <button
                  type="button"
                  aria-label="Login and portal help"
                  title="Login and portal help"
                  onClick={() => setShowAuthHelp(true)}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-pill border border-line text-ink-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <CircleHelp className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>

            {authError && !showAuthHelp && (
              <Notice tone="danger" role="alert" className="mb-5">{authError}</Notice>
            )}

            {showAuthHelp ? (
              <div className="flex flex-col gap-5 text-sm leading-6 text-ink-2">
                <section aria-labelledby="payer-login-steps">
                  <h2 id="payer-login-steps" className="text-base font-semibold text-ink">How to sign in</h2>
                  <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5">
                    <li>Enter the phone number your organisation has on file for your beneficiary contact relationship. Include the country code if you use an international number.</li>
                    <li>Select <strong className="font-semibold text-ink">Continue</strong>, then choose one of the verification methods shown. The code goes to the contact details your organisation saved; you cannot choose a different destination here.</li>
                    <li>Check that inbox or phone and its spam or junk folder. Enter the latest code in the portal. Codes expire after a short time.</li>
                    <li>After verification, choose an organisation to open its payer information.</li>
                  </ol>
                </section>

                <section aria-labelledby="payer-delivery-help" className="rounded-control border border-line bg-surface-2 p-4">
                  <h2 id="payer-delivery-help" className="text-base font-semibold text-ink">If your code could not be delivered</h2>
                  <p className="mt-2">You may see: “We could not deliver a verification code. Check your contact details with the organisation or try again later.” This message is general and does not identify which detail needs attention.</p>
                  <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
                    <li>Check that you entered the phone number, including its country code, that your organisation has on file.</li>
                    <li>Check the inbox and spam or junk folder for the email address your organisation recorded for you.</li>
                    <li>Contact your organisation and ask them to confirm that your beneficiary contact access is active and that your phone number and email address are current.</li>
                    <li>If you just requested a code, wait before trying again. Repeated requests can trigger a temporary limit.</li>
                    <li>Use <strong className="font-semibold text-ink">Change phone number</strong> only if your organisation has another active contact number for you.</li>
                  </ul>
                  <p className="mt-3">Only the verification methods shown on the previous step are available for your account.</p>
                </section>

                <section aria-labelledby="payer-portal-use">
                  <h2 id="payer-portal-use" className="text-base font-semibold text-ink">Using the portal</h2>
                  <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
                    <li>Choose the organisation you want to view. The selection list shows organisation names; beneficiary and financial information appears after you select one.</li>
                    <li>Review the beneficiaries, balances and obligations you are authorised to access. What you can see depends on the contact access set by the organisation.</li>
                    <li>Some contacts have access to balances and obligations only, so payment history and receipt details may not be available to everyone.</li>
                    <li>Use <strong className="font-semibold text-ink">Switch organisation</strong> to move between organisations without signing in again.</li>
                  </ul>
                </section>

                <Notice tone="neutral">Never share your verification code. If you still cannot sign in or think your access is incorrect, contact the organisation that manages the beneficiary record.</Notice>
                <Button type="button" onClick={() => setShowAuthHelp(false)} className="w-full">
                  Back to sign in
                </Button>
              </div>
            ) : view.kind === 'auth_phone' ? (
              <form onSubmit={handleContinueToOtpChannels} className="flex flex-col gap-4">
                <label className="flex flex-col gap-2 text-sm font-semibold text-ink">
                  Phone number
                  <Input
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+233 24 000 0000"
                    className="tabular-nums"
                  />
                </label>
                <Button type="submit" size="lg" disabled={authBusy} className="w-full">
                  {authBusy ? 'Loading methods…' : 'Continue'}
                </Button>
              </form>
            ) : view.kind === 'auth_channel' ? (
              <div className="flex flex-col gap-3">
                {deliveryChannels.includes('email') && (
                  <Button type="button" size="lg" disabled={authBusy} onClick={() => void handleRequestOtp('email', view.phoneE164)} className="w-full">
                    {authBusy ? 'Sending code…' : 'Email me a verification code'}
                  </Button>
                )}
                {deliveryChannels.includes('sms') && (
                  <Button type="button" size="lg" variant="secondary" disabled={authBusy} onClick={() => void handleRequestOtp('sms', view.phoneE164)} className="w-full">
                    {authBusy ? 'Sending code…' : 'Text me a verification code'}
                  </Button>
                )}
                {deliveryChannels.includes('whatsapp') && (
                  <Button type="button" size="lg" variant="secondary" disabled={authBusy} onClick={() => void handleRequestOtp('whatsapp', view.phoneE164)} className="w-full">
                    {authBusy ? 'Sending code…' : 'Send a code on WhatsApp'}
                  </Button>
                )}
                {deliveryChannels.includes('local') && (
                  <Button type="button" size="lg" variant="secondary" disabled={authBusy} onClick={() => void handleRequestOtp('local', view.phoneE164)} className="w-full border-brand-line bg-brand-soft text-brand-strong">
                    {authBusy ? 'Preparing code…' : 'Use local development code'}
                  </Button>
                )}
                {!deliveryChannels.length && (
                  <Notice tone="neutral" role="status">No verification method is configured for this portal right now. Please try again later.</Notice>
                )}
                <Notice tone="neutral">Only the methods shown here are available for your account.</Notice>
                <Button type="button" variant="secondary" size="lg" onClick={() => { setAuthError(''); setView({ kind: 'auth_phone' }); }} className="w-full">
                  Change phone number
                </Button>
              </div>
            ) : (
              <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
                {localOtp && <Notice tone="warning" role="status">Local development code: <strong className="font-mono tracking-widest">{localOtp}</strong>. This code is shown only from the protected local outbox.</Notice>}
                {!localOtp && <Notice tone="neutral">Use the latest code sent to the contact details your organisation has on file. If no message arrives, go back and contact the organisation.</Notice>}
                {view.kind === 'auth_otp' && view.expiresAt && (
                  <p className="text-xs text-ink-2">Code expires {formatDateTime(view.expiresAt)}.</p>
                )}
                <label className="flex flex-col gap-2 text-sm font-semibold text-ink">
                  6-digit code
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="123456"
                    className="text-center text-lg font-semibold tracking-[0.3em] tabular-nums"
                  />
                </label>
                <Button type="submit" size="lg" disabled={authBusy} className="w-full">
                  {authBusy ? 'Verifying…' : 'Verify and continue'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => { setAuthError(''); setView({ kind: 'auth_phone' }); }}
                  className="w-full"
                >
                  Use a different phone number
                </Button>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  }

  const sidebarView = view.kind === 'overview'
    ? 'overview'
    : view.kind === 'directory' || view.kind === 'beneficiary' || view.kind === 'obligation' || view.kind === 'payment_amount' || view.kind === 'payment_handoff'
      ? 'beneficiaries'
      : view.kind === 'transactions' || view.kind === 'transaction_detail' || (view.kind === 'payment_status' && view.purpose !== 'credit')
        ? 'transactions'
        : view.kind === 'credit_overview' || view.kind === 'credit_account' || view.kind === 'credit_fund' || view.kind === 'credit_review' || view.kind === 'credit_handoff' || (view.kind === 'payment_status' && view.purpose === 'credit')
          ? 'credit'
          : 'overview';

  const handleSidebarNavigate = (id: string) => {
    if (id === 'logout') { void handleLogout(); return; }
    if (id === 'overview') setView({ kind: 'overview' });
    else if (id === 'beneficiaries') setView({ kind: 'directory' });
    else if (id === 'transactions') setView({ kind: 'transactions' });
    else if (id === 'credit') setView({ kind: 'credit_overview' });
    else if (id === 'access') setView({ kind: 'access' });
  };

  function renderView(): ReactNode {
    switch (view.kind) {
      case 'organisation_select':
        return (
          <section className="mx-auto flex max-w-xl flex-col gap-4">
            <Card className="p-6 sm:p-8">
              <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">Choose your organisation</h1>
              <p className="mt-2 text-sm leading-6 text-ink-2">
                Select an organisation to view the beneficiaries and records you are authorised to access there.
              </p>
              {organisations.length === 0 ? (
                <div className="mt-5 flex flex-col items-start gap-3">
                  <p className="text-sm leading-6 text-ink-2">
                    No organisations currently have active beneficiary access for this account. Ask the organisation to review your portal access.
                  </p>
                  <Button type="button" variant="secondary" onClick={() => void refreshOrganisations()}>Refresh organisations</Button>
                </div>
              ) : (
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {organisations.map((item) => (
                    <li key={item.organisationId}>
                      <button
                        type="button"
                        disabled={selectionBusy}
                        onClick={() => void handleSelectOrganisation(item)}
                        className="flex min-h-14 w-full items-center justify-between gap-3 rounded-control border border-line-2 bg-surface px-4 py-3 text-left text-sm font-semibold text-ink transition-colors duration-150 hover:border-brand-line hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-55"
                      >
                        <span className="min-w-0 truncate">{item.name}</span>
                        <span aria-hidden="true" className="text-ink-3">→</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {selectionBusy && <p role="status" className="mt-4 text-sm text-ink-2">Opening organisation…</p>}
            </Card>
          </section>
        );

      case 'overview':
        if (overviewLoading && !overview) return <LoadingCard label="Loading overview" rows={3} />;
        if (overviewError) return <ErrorNotice title="Overview could not be loaded" message={overviewError} onRetry={() => setOverviewKey((key) => key + 1)} />;
        if (!overview) return <LoadingCard label="Loading overview" rows={3} />;
        return (
          <OverviewPage
            overview={overview}
            obligationsByBeneficiary={overviewObligations}
            obligationsLoading={overviewObligationsLoading}
            obligationsFailed={overviewObligationsFailed}
            creditBalances={overviewCredit}
            creditError={overviewCreditError}
            onRetry={() => setOverviewKey((key) => key + 1)}
            onOpenBeneficiary={(beneficiaryIdToOpen) => openBeneficiary(beneficiaryIdToOpen, backToOverview())}
            onOpenObligation={(obligationIdToOpen, beneficiaryIdOfObligation) => {
              const beneficiary = overview.beneficiaries.find((item) => item.beneficiaryId === beneficiaryIdOfObligation);
              if (beneficiary) {
                openObligation(
                  obligationIdToOpen,
                  { id: beneficiary.beneficiaryId, firstName: beneficiary.firstName, lastName: beneficiary.lastName },
                  backToOverview(),
                );
              }
            }}
            onOpenPayments={() => setView({ kind: 'transactions', back: backToOverview() })}
            onOpenReceipt={(paymentId) => setView({
              kind: 'transaction_detail',
              paymentId,
              back: { label: 'Back to overview', view: { kind: 'overview' } },
            })}
            onOpenCredit={() => setView({ kind: 'credit_overview' })}
            canViewPrimaryFinancialData={canViewPrimaryFinancialData}
          />
        );

      case 'directory':
        if (overviewLoading && !overview) return <LoadingCard label="Loading beneficiaries" rows={3} />;
        if (overviewError) return <ErrorNotice title="Beneficiaries could not be loaded" message={overviewError} onRetry={() => setOverviewKey((key) => key + 1)} />;
        if (!overview) return <LoadingCard label="Loading beneficiaries" rows={3} />;
        return (
          <BeneficiaryDirectoryPage
            beneficiaries={overview.beneficiaries}
            onNavigateToBeneficiary={(beneficiaryIdToOpen) => openBeneficiary(beneficiaryIdToOpen, { label: 'Beneficiaries', view: { kind: 'directory' } })}
            search={search}
            setSearch={setSearch}
            filter={filter}
            setFilter={setFilter}
          />
        );

      case 'beneficiary':
        if (beneficiaryLoading && !beneficiaryDetail) return <LoadingCard label="Loading beneficiary" rows={3} />;
        if (beneficiaryError) return <ErrorNotice title="Beneficiary could not be loaded" message={beneficiaryError} onRetry={() => setBeneficiaryKey((key) => key + 1)} />;
        if (!beneficiaryDetail) return <LoadingCard label="Loading beneficiary" rows={3} />;
        return (
          <BeneficiaryDetailsPage
            beneficiary={{
              id: beneficiaryDetail.beneficiary.id,
              firstName: beneficiaryDetail.beneficiary.firstName,
              lastName: beneficiaryDetail.beneficiary.lastName,
              organisationId: beneficiaryDetail.beneficiary.organisationId,
              organisationName: beneficiaryDetail.beneficiary.organisationName,
              accessProfile: beneficiaryDetail.beneficiary.accessProfile,
              externalReference: beneficiaryDetail.beneficiary.externalReference,
            }}
            creditBalances={beneficiaryCredit}
            creditError={beneficiaryCreditError}
            onRetryCredit={() => setBeneficiaryKey((key) => key + 1)}
            outstandingByCurrency={beneficiaryDetail.outstandingByCurrency}
            obligations={beneficiaryDetail.obligations}
            recentTransactions={beneficiaryDetail.recentTransactions}
            onBack={() => setView(view.back.view)}
            backLabel={view.back.label}
            onOpenObligation={(obligationIdToOpen) => {
              const beneficiary = beneficiaryDetail.beneficiary;
              setView({
                kind: 'obligation',
                obligationId: obligationIdToOpen,
                back: {
                  label: `Back to ${beneficiary.firstName} ${beneficiary.lastName}`,
                  view: beneficiaryView(beneficiary.id, view.back),
                },
              });
            }}
            onOpenCredit={() => openCreditAccount(beneficiaryDetail.beneficiary.id, {
              label: 'Back to beneficiary',
              view: beneficiaryView(beneficiaryDetail.beneficiary.id, view.back),
            })}
            onOpenReceipt={(paymentId) => setView({
              kind: 'transaction_detail',
              paymentId,
              back: {
                label: 'Back to beneficiary',
                view: beneficiaryView(beneficiaryDetail.beneficiary.id, view.back),
              },
            })}
            canViewPrimaryFinancialData={beneficiaryDetail.beneficiary.accessProfile === 'primary_financial'}
          />
        );

      case 'obligation': {
        if (obligationLoading && !obligationDetail) return <LoadingCard label="Loading fee" rows={2} />;
        if (obligationError) return <ErrorNotice title="Fee could not be loaded" message={obligationError} onRetry={() => setObligationKey((key) => key + 1)} />;
        if (!obligationDetail || obligationDetail.id !== view.obligationId) return <LoadingCard label="Loading fee" rows={2} />;
        const feeBeneficiary = obligationDetail.beneficiary;
        const feeBack: ReturnTarget = view.back ?? {
          label: `Back to ${feeBeneficiary.firstName} ${feeBeneficiary.lastName}`,
          view: beneficiaryView(feeBeneficiary.id, { label: 'Beneficiaries', view: { kind: 'directory' } }),
        };
        const feeView: PortalView = { kind: 'obligation', obligationId: view.obligationId, back: feeBack };
        return (
          <ObligationDetailsPage
            obligation={obligationDetail}
            canViewPrimaryFinancialData={obligationDetail.accessProfile === 'primary_financial'}
            onBack={() => setView(feeBack.view)}
            onStartPayment={() => openPaymentAmount(obligationDetail.id, { label: 'Back to fee', view: feeView })}
            onOpenReceipt={(paymentId) => setView({
              kind: 'transaction_detail',
              paymentId,
              back: { label: 'Back to fee', view: feeView },
            })}
          />
        );
      }

      case 'payment_amount': {
        if (obligationLoading && !obligationDetail) return <LoadingCard label="Loading fee" rows={2} />;
        if (obligationError) return <ErrorNotice title="Fee could not be loaded" message={obligationError} onRetry={() => setObligationKey((key) => key + 1)} />;
        if (!obligationDetail || obligationDetail.id !== view.obligationId) return <LoadingCard label="Loading fee" rows={2} />;
        const amountBack: ReturnTarget = view.back ?? {
          label: 'Back to fee',
          view: { kind: 'obligation', obligationId: view.obligationId, back: null },
        };
        return (
          <PaymentAmountPage
            obligation={obligationDetail}
            creditBalances={paymentCredit}
            creditError={paymentCreditError}
            onRetryCredit={() => setPaymentCreditKey((key) => key + 1)}
            busy={paymentBusy}
            error={paymentError}
            onBack={() => setView(amountBack.view)}
            onSubmit={(submission) => void handleStartPayment(submission)}
          />
        );
      }

      case 'payment_handoff':
        return (
          <PaymentHandoffPage
            checkout={view.checkout}
            feeName={view.obligation.feeNameSnapshot}
            beneficiaryName={`${view.obligation.beneficiary.firstName} ${view.obligation.beneficiary.lastName}`}
            periodLabel={view.obligation.periodLabel}
            error={handoffError}
            onContinue={(checkoutUrl) => redirectToProvider(checkoutUrl, setHandoffError)}
            onCheckStatus={openStatusForHandoff}
          />
        );

      case 'payment_status':
        return (
          <PaymentStatusPage
            purpose={view.purpose}
            status={paymentStatus}
            loading={statusLoading}
            error={statusError}
            refreshing={statusRefreshing}
            pollStopped={pollStopped}
            back={{ label: view.back.label, onClick: () => setView(view.back.view) }}
            onRefresh={() => void refreshPaymentStatus()}
            onViewReceipt={(receipt) => setView({
              kind: 'transaction_detail',
              paymentId: receipt.id,
              back: { label: 'Back to payment status', view },
            })}
            onRestart={view.restart ? restartFeePayment : undefined}
            onOpenCredit={view.creditAccount ? () => setView(view.creditAccount!.view) : undefined}
            resolve={{
              action: resolveAction,
              reason: resolveReason,
              error: resolveError,
              result: resolveResult,
              busy: resolvingAttempt,
              onActionChange: setResolveAction,
              onReasonChange: setResolveReason,
              onResolve: () => void handleResolveAttempt(),
            }}
          />
        );

      case 'transactions':
        if (transactionsLoading) return <LoadingCard label="Loading payments" rows={3} />;
        if (transactionsError) return <ErrorNotice title="Payments could not be loaded" message={transactionsError} onRetry={() => setTransactionsKey((key) => key + 1)} />;
        return (
          <TransactionHistoryPage
            transactions={transactions}
            total={transactionsTotal}
            loadingMore={transactionsMoreLoading}
            loadMoreError={transactionsMoreError}
            back={view.back ? { label: view.back.label, onClick: () => setView(view.back!.view) } : undefined}
            onTransactionClick={(paymentId) => setView({
              kind: 'transaction_detail',
              paymentId,
              back: {
                label: 'Back to payments',
                view: { kind: 'transactions', back: view.back },
              },
            })}
            onLoadMore={() => void loadMoreTransactions()}
          />
        );

      case 'transaction_detail':
        if (transactionLoading && !transactionDetail) return <LoadingCard label="Loading receipt" rows={2} />;
        if (transactionError) return <ErrorNotice title="Receipt could not be loaded" message={transactionError} onRetry={() => setTransactionKey((key) => key + 1)} />;
        if (!transactionDetail) return <LoadingCard label="Loading receipt" rows={2} />;
        return (
          <TransactionDetailPage
            transaction={transactionDetail}
            receiptUnavailable={!transactionIsReceipt}
            back={{ label: view.back.label, onClick: () => setView(view.back.view) }}
          />
        );

      case 'credit_overview':
        return (
          <AdvanceCreditLanding
            summaries={creditSummaries ?? []}
            loading={creditOverviewLoading}
            error={creditOverviewError}
            onRetry={() => setCreditOverviewKey((key) => key + 1)}
            onSelect={(beneficiaryIdToOpen) => openCreditAccount(beneficiaryIdToOpen, {
              label: 'Back to advance credit',
              view: { kind: 'credit_overview' },
            })}
            onBack={() => setView({ kind: 'overview' })}
          />
        );

      case 'credit_account': {
        if (creditAccountLoading && !creditAccount) return <LoadingCard label="Loading advance credit" rows={3} />;
        if (creditAccountError) return <ErrorNotice title="Advance credit could not be loaded" message={creditAccountError} onRetry={() => setCreditAccountKey((key) => key + 1)} />;
        if (!creditAccount) return <LoadingCard label="Loading advance credit" rows={3} />;
        const beneficiary = creditAccount.beneficiary.beneficiary;
        const canFund = beneficiary.accessProfile === 'primary_financial' && !creditAccount.balancesError;
        return (
          <AdvanceCreditPage
            beneficiary={{
              id: beneficiary.id,
              firstName: beneficiary.firstName,
              lastName: beneficiary.lastName,
              organisationName: beneficiary.organisationName,
            }}
            balances={creditAccount.balances}
            balancesError={creditAccount.balancesError}
            history={creditAccount.history}
            historyError={creditAccount.historyError}
            historyNextCursor={creditAccount.nextCursor}
            historyLoadingMore={creditHistoryMoreLoading}
            historyMoreError={creditHistoryMoreError}
            feeDefinitions={creditAccount.feeDefinitions}
            onRetry={() => setCreditAccountKey((key) => key + 1)}
            onBack={() => setView(view.back.view)}
            backLabel={view.back.label}
            onAddFunds={canFund ? openCreditFund : undefined}
            onLoadMoreHistory={() => void loadMoreCreditHistory()}
          />
        );
      }

      case 'credit_fund': {
        if (!creditAccount) return <LoadingCard label="Loading advance credit" rows={2} />;
        const beneficiary = creditAccount.beneficiary.beneficiary;
        return (
          <AdvanceFundsPage
            beneficiary={{
              id: beneficiary.id,
              firstName: beneficiary.firstName,
              lastName: beneficiary.lastName,
              organisationName: beneficiary.organisationName,
            }}
            currency={fundingCurrency}
            creditBalances={creditAccount.balances}
            feeDefinitions={fundingFeeDefinitions}
            feeDefinitionsLoading={fundingFeeDefinitionsLoading}
            feeDefinitionsError={fundingFeeDefinitionsError}
            initialDraft={view.initialDraft}
            busy={false}
            error={fundingError}
            onRetryFeeDefinitions={() => setFundingFeeDefinitionsKey((key) => key + 1)}
            onBack={() => setView(view.back.view)}
            onSubmit={handleFundingSubmit}
          />
        );
      }

      case 'credit_review': {
        if (!creditAccount) return <LoadingCard label="Loading advance credit" rows={2} />;
        const beneficiary = creditAccount.beneficiary.beneficiary;
        return (
          <AdvanceFundingReviewPage
            beneficiary={{
              id: beneficiary.id,
              firstName: beneficiary.firstName,
              lastName: beneficiary.lastName,
              organisationName: beneficiary.organisationName,
            }}
            draft={view.draft}
            currency={fundingCurrency}
            feeDefinitions={fundingFeeDefinitions}
            busy={fundingBusy}
            error={fundingError}
            onBack={() => setView({
              kind: 'credit_fund',
              beneficiaryId: view.beneficiaryId,
              back: view.back,
              initialDraft: view.draft,
            })}
            onConfirm={() => void handleConfirmFunding()}
          />
        );
      }

      case 'credit_handoff': {
        const beneficiary = creditAccount?.beneficiary.beneficiary;
        const beneficiaryName = beneficiary ? `${beneficiary.firstName} ${beneficiary.lastName}` : 'this beneficiary';
        return (
          <AdvanceFundingHandoffPage
            result={view.result}
            beneficiaryName={beneficiaryName}
            feeDefinitions={fundingFeeDefinitions}
            error={fundingHandoffError}
            onContinue={(checkoutUrl) => redirectToProvider(checkoutUrl, setFundingHandoffError)}
            onCheckStatus={openStatusForFundingHandoff}
          />
        );
      }

      case 'access':
        return (
          <AccessPage
            accessList={accessList}
            loading={accessLoading}
            error={accessError}
            onRetry={() => setAccessKey((key) => key + 1)}
          />
        );

      default:
        return null;
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar activeView={sidebarView} onNavigate={handleSidebarNavigate} organisationName={activeOrganisation?.name} showPayments={canViewPrimaryFinancialData} />
      <div className="md:pl-64">
        <TopNavBar
          activeOrganisation={activeOrganisation}
          onSwitchOrganisation={() => {
            clearOrgData();
            clearPortalUrl();
            setActiveOrganisation(null);
            setView({ kind: 'organisation_select' });
            setSessionError('');
          }}
          onLogout={() => void handleLogout()}
        />
        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-14">
          {sessionError && (
            <Notice tone="danger" role="alert" className="mb-5">{sessionError}</Notice>
          )}
          {renderView()}
        </main>
      </div>

      {activeOrganisation && (
        <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          <div className="mx-auto flex max-w-lg items-stretch justify-around px-2">
            <MobileNavBtn icon={<Home className="h-[18px] w-[18px]" />} label="Overview" active={sidebarView === 'overview'} onClick={() => setView({ kind: 'overview' })} />
            <MobileNavBtn icon={<Users className="h-[18px] w-[18px]" />} label="Beneficiaries" active={sidebarView === 'beneficiaries'} onClick={() => setView({ kind: 'directory' })} />
            {canViewPrimaryFinancialData && (
              <MobileNavBtn icon={<Receipt className="h-[18px] w-[18px]" />} label="Payments" active={sidebarView === 'transactions'} onClick={() => setView({ kind: 'transactions' })} />
            )}
            <MobileNavBtn icon={<CreditCard className="h-[18px] w-[18px]" />} label="Credit" active={sidebarView === 'credit'} onClick={() => setView({ kind: 'credit_overview' })} />
            <MobileNavBtn icon={<ShieldCheck className="h-[18px] w-[18px]" />} label="Account" active={view.kind === 'access'} onClick={() => setView({ kind: 'access' })} />
          </div>
        </nav>
      )}
    </div>
  );
}

function MobileNavBtn({ icon, label, active, onClick }: { icon: ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
      className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-control px-1 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
        active ? 'text-brand-strong' : 'text-ink-3 hover:text-ink'
      }`}
    >
      <span aria-hidden="true">{icon}</span>
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}
