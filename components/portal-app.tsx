'use client';

import { Button } from './ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Notice } from '@/components/ui/notice';
import { BrandLogo } from '@/components/ui/brand-logo';
import { Sidebar } from '@/components/sidebar';
import { TopNavBar } from '@/components/nav/top-navbar';
import { OverviewPage } from '@/components/pages/overview';
import { BeneficiaryDirectoryPage } from '@/components/pages/beneficiary-directory';
import { BeneficiaryDetailsPage } from '@/components/pages/beneficiary-details';
import { ObligationDetailsPage } from '@/components/pages/obligation-details';
import { AdvanceCreditPage } from '@/components/pages/advance-credits';
import { AdvanceCreditLanding, type AdvanceCreditSummary } from '@/components/pages/advance-credit-landing';
import { AdvanceFundsPage } from '@/components/pages/advance-funds';
import { AdvanceFundingReviewPage } from '@/components/pages/advance-funding-review';
import { PaymentReviewPage } from '@/components/pages/payment-review';
import { TransactionHistoryPage } from '@/components/pages/transaction-history';
import { TransactionDetailPage } from '@/components/pages/transaction-detail';

import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  CircleHelp,
  CreditCard,
  Home,
  Receipt,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  getPortalBeneficiary,
  getPortalPaymentStatus,
  resolvePortalPaymentAttempt,
  getPortalMe,
  getPortalOrganisations,
  getOtpDeliveryChannels,
  getPortalObligation,
  getPortalOverview,
  getPortalCreditBalances,
  getPortalCreditHistory,
  getPortalReceipt,
  getPortalTransaction,
  listPortalAccess,
  listPortalTransactions,
  initiatePortalCheckout,
  initiatePortalCreditFunding,
  getPortalFeeDefinitions,
  logoutPortal,
  PortalApiError,
  requestOtp,
  setPortalActiveOrganisation,
  getLocalOtp,
  verifyOtp,
  type PortalAccessRelationship,
  type PortalBeneficiaryDetail,
  type OtpDeliveryChannel,
  type PortalObligationDetail,
  type PortalOrganisation,
  type PortalOverview,
  type PortalPerson,
  type PortalTransaction,
  type PortalTransactionDetail,
  type PortalPaymentStatus,
  type PortalCreditBalance,
  type PortalCreditHistoryEntry,
  type PortalFeeDefinition,
} from '@/lib/portal-api';
import { formatCalendarDate, formatMinorUnits } from '@/lib/format';

type PortalView =
  | { kind: 'auth_phone' }
  | { kind: 'auth_channel'; phoneE164: string }
  | { kind: 'auth_otp'; challengeId: number; phoneE164: string }
  | { kind: 'organisation_select' }
  | { kind: 'overview' }
  | { kind: 'directory' }
  | { kind: 'beneficiary'; beneficiaryId: number }
  | { kind: 'credit_history'; beneficiaryId: number }
  | { kind: 'advance_credits'; beneficiaryId: number }
  | { kind: 'advance_funds'; beneficiaryId: number }
  | { kind: 'advance_funding_review'; beneficiaryId: number }
  | { kind: 'advance_credit_overview' }
  | { kind: 'obligation'; obligationId: number; backBeneficiaryId?: number }
  | { kind: 'transactions' }
  | { kind: 'transaction_detail'; paymentId: number }
  | { kind: 'payment_review'; obligation: PortalObligationDetail; backBeneficiaryId: number }
  | { kind: 'payment_status'; providerReference: string }
  | { kind: 'access' };

function minorToInput(value: string) {
  const amount = BigInt(value);
  return `${amount / 100n}.${String(amount % 100n).padStart(2, '0')}`;
}

function inputToMinor(value: string): string | null {
  const match = /^(0|[1-9][0-9]*)(?:\.([0-9]{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const fraction = (match[2] ?? '').padEnd(2, '0');
  return (BigInt(match[1]!) * 100n + BigInt(fraction || '0')).toString();
}

/** Payer contribution: 2% (200 basis points) of principal, GHS, integer pesewas, deterministic rounding down. */
const PLATFORM_FEE_BASIS_POINTS = 200n;

function calculatePayerContribution(amountMinor: string): string {
  return (BigInt(amountMinor) * PLATFORM_FEE_BASIS_POINTS / 10000n).toString();
}

function PaymentResolveCard({
  status,
  action,
  reason,
  error,
  result,
  resolving,
  onActionChange,
  onReasonChange,
  onResolve,
}: {
  status: string;
  action: string | null;
  reason: string;
  error: string;
  result: string | null;
  resolving: boolean;
  onActionChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onResolve: () => void;
}) {
  if (status !== 'unresolved') return null;
  return (
    <div className="flex flex-col gap-3">
      <Notice tone="warning" role="status" title="Payment outcome is still being verified">
        Do not start a second payment yet. Refresh this page shortly while we confirm the provider outcome.
      </Notice>
      <section className="rounded-control border border-line-2 bg-surface p-4">
        <h2 className="text-sm font-semibold text-ink">Resolve this payment attempt</h2>
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
            Action
            <select
              className="h-11 w-full rounded-control border border-line-2 bg-surface px-3 text-sm text-ink transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              value={action ?? ''}
              onChange={(event) => onActionChange(event.target.value as 'mark_failed' | 'retry')}
            >
              <option value="">Select action</option>
              <option value="mark_failed">Record as failed</option>
              <option value="retry">Start a new payment attempt</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
            Reason
            <Input
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              placeholder="Why are you resolving this attempt?"
              className="h-11 text-sm"
            />
          </label>
          {error && <Notice tone="danger" role="alert">{error}</Notice>}
          {result && <Notice tone="success" role="status">{result}</Notice>}
          <Button type="button" variant="secondary" disabled={resolving || !action || !reason.trim()} onClick={() => void onResolve()} className="w-full">
            {resolving ? 'Resolving…' : 'Resolve attempt'}
          </Button>
        </div>
      </section>
    </div>
  );
}

export function PortalApp() {
  const [view, setView] = useState<PortalView>({ kind: 'auth_phone' });
  const [person, setPerson] = useState<PortalPerson | null>(null);
  const [token, setToken] = useState<string | undefined>(undefined);
  const [organisations, setOrganisations] = useState<PortalOrganisation[]>([]);
  const [activeOrganisation, setActiveOrganisation] = useState<PortalOrganisation | null>(null);
  const [booting, setBooting] = useState(true);

  const [phoneInput, setPhoneInput] = useState('');
  const [showAuthHelp, setShowAuthHelp] = useState(false);
  const [deliveryChannels, setDeliveryChannels] = useState<OtpDeliveryChannel[]>([]);
  const [otpInput, setOtpInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [loading, setLoading] = useState(false);
  const [selectionBusy, setSelectionBusy] = useState(false);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState<PortalOverview | null>(null);
  const [beneficiaryDetail, setBeneficiaryDetail] = useState<PortalBeneficiaryDetail | null>(null);
  const [obligationDetail, setObligationDetail] = useState<PortalObligationDetail | null>(null);
  const [transactions, setTransactions] = useState<PortalTransaction[]>([]);
  const [transactionDetail, setTransactionDetail] = useState<PortalTransactionDetail | null>(null);
  const [accessList, setAccessList] = useState<PortalAccessRelationship[]>([]);
  const [callbackReference, setCallbackReference] = useState<string | null>(null);
  const [checkoutAmount, setCheckoutAmount] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [creditBalances, setCreditBalances] = useState<PortalCreditBalance[]>([]);
  const [creditHistory, setCreditHistory] = useState<PortalCreditHistoryEntry[]>([]);
  const [creditHistoryLoading, setCreditHistoryLoading] = useState(false);
  const [advanceCreditBalances, setAdvanceCreditBalances] = useState<PortalCreditBalance[]>([]);
  const [advanceFeeDefinitions, setAdvanceFeeDefinitions] = useState<PortalFeeDefinition[]>([]);
  const [advanceCreditHistory, setAdvanceCreditHistory] = useState<PortalCreditHistoryEntry[]>([]);
  const [advanceCreditBeneficiary, setAdvanceCreditBeneficiary] = useState<PortalBeneficiaryDetail | null>(null);
  const [advanceCreditLoading, setAdvanceCreditLoading] = useState(false);
  const [advanceCreditError, setAdvanceCreditError] = useState<string | null>(null);
  const [advanceCreditSummaries, setAdvanceCreditSummaries] = useState<AdvanceCreditSummary[]>([]);
  const [advanceCreditOverviewLoading, setAdvanceCreditOverviewLoading] = useState(false);
  const [advanceCreditOverviewError, setAdvanceCreditOverviewError] = useState<string | null>(null);
  const [advanceFundingDraft, setAdvanceFundingDraft] = useState<{ amountMinor: string; distribution: Array<{ creditCategory: string | null; feeDefinitionId: number | null; amountMinor: string; currency: string }> } | null>(null);
  const [advanceFundingBreakdown, setAdvanceFundingBreakdown] = useState<{ paymentRequestId: number; attemptId: number; providerReference: string; status: string; amountMinor: string; currency: string; principalAmountMinor: string; payerContributionMinor: string; organisationContributionMinor: string; organisationNetMinor: string; platformGrossMinor: string; grossChargeAmountMinor: string; platformFeeMinor: string; distribution: Array<{ creditCategory: string | null; feeDefinitionId: number | null; amountMinor: string; currency: string }> } | null>(null);
  const [advanceFundingBusy, setAdvanceFundingBusy] = useState(false);
  const [advanceFundingError, setAdvanceFundingError] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [creditCategory, setCreditCategory] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PortalPaymentStatus | null>(null);
  const [resolvingAttempt, setResolvingAttempt] = useState(false);
  const [resolveAction, setResolveAction] = useState<'mark_failed' | 'retry' | null>(null);
  const [resolveReason, setResolveReason] = useState('');
  const [resolveError, setResolveError] = useState('');
  const [resolveResult, setResolveResult] = useState<string | null>(null);
  const [localOtp, setLocalOtp] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'outstanding' | 'settled'>('all');
  const canViewPrimaryFinancialData = overview?.beneficiaries?.some((beneficiary) => beneficiary.accessProfile === 'primary_financial') ?? false;

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('paymentReference');
    if (reference && /^ASEDA-[A-Za-z0-9-]{8,190}$/.test(reference)) {
      setCallbackReference(reference);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (callbackReference && person && activeOrganisation && !booting) {
      setView({ kind: 'payment_status', providerReference: callbackReference });
    }
  }, [callbackReference, person, activeOrganisation, booting]);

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
        setView(selected ? (callbackReference ? { kind: 'payment_status', providerReference: callbackReference } : { kind: 'overview' }) : { kind: 'organisation_select' });
      } catch (err) {
        if (!active) return;
        if (authenticatedPerson) {
          setPerson(authenticatedPerson);
          setView({ kind: 'organisation_select' });
          setError(err instanceof Error ? err.message : 'Unable to load your organisations.');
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

  const advanceBeneficiaryId = (view.kind === 'advance_funds' || view.kind === 'advance_funding_review' || view.kind === 'advance_credits') ? view.beneficiaryId : null;
  useEffect(() => {
    if (!person || !activeOrganisation) return;
    if (advanceBeneficiaryId === null) { setAdvanceFeeDefinitions([]); return; }
    let active = true;
    getPortalFeeDefinitions(advanceBeneficiaryId, token)
      .then((data) => { if (active) setAdvanceFeeDefinitions(data); })
      .catch(() => { if (active) setAdvanceFeeDefinitions([]); });
    return () => { active = false; };
  }, [person, activeOrganisation, token, advanceBeneficiaryId]);

  useEffect(() => {
    if (!person || view.kind === 'organisation_select' || view.kind === 'auth_phone' || view.kind === 'auth_otp') return;
    let active = true;
    setError('');

    if (view.kind === 'overview' || view.kind === 'directory') {
      setLoading(true);
      void getPortalOverview(token)
        .then((data) => {
          if (!active) return;
          setOverview(data);
          const balances: PortalCreditBalance[] = [];
          void Promise.all(
            data.beneficiaries.map((beneficiary) =>
              getPortalCreditBalances(beneficiary.beneficiaryId, token)
                .then((items) => { if (active) balances.push(...items); })
                .catch(() => { if (active) balances.push(...[]); }),
            ),
          ).finally(() => { if (active) setCreditBalances(balances); });
        })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setLoading(false); });
    } else if (view.kind === 'beneficiary') {
      setLoading(true);
      void getPortalBeneficiary(view.beneficiaryId, token)
        .then((data) => { if (active) setBeneficiaryDetail(data); })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setLoading(false); });
      void getPortalCreditBalances(view.beneficiaryId, token)
        .then((data) => { if (active) setCreditBalances(data); })
        .catch(() => { if (active) setCreditBalances([]); });
    } else if (view.kind === 'credit_history') {
      setCreditHistoryLoading(true);
      void getPortalCreditHistory({ beneficiaryId: view.beneficiaryId }, token)
        .then((data) => { if (active) setCreditHistory(data.entries); })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setCreditHistoryLoading(false); });
    } else if (view.kind === 'advance_credits' || view.kind === 'advance_funds' || view.kind === 'advance_funding_review') {
      setAdvanceCreditLoading(true);
      setAdvanceCreditError(null);
      void Promise.all([
        getPortalBeneficiary(view.beneficiaryId, token),
        getPortalCreditBalances(view.beneficiaryId, token),
        getPortalCreditHistory({ beneficiaryId: view.beneficiaryId }, token),
      ])
        .then(([beneficiary, balances, history]) => {
          if (!active) return;
          setAdvanceCreditBeneficiary(beneficiary);
          setAdvanceCreditBalances(balances);
          setAdvanceCreditHistory(history.entries);
        })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setAdvanceCreditLoading(false); });
    } else if (view.kind === 'advance_credit_overview') {
      setAdvanceCreditOverviewLoading(true);
      setAdvanceCreditOverviewError(null);
      void getPortalOverview(token)
        .then(async (overviewData) => {
          if (!active) return;
          const summaries: AdvanceCreditSummary[] = [];
          for (const b of overviewData.beneficiaries ?? []) {
            try {
              const balances = await getPortalCreditBalances(b.beneficiaryId, token);
              summaries.push({
                beneficiaryId: b.beneficiaryId,
                firstName: b.firstName,
                lastName: b.lastName,
                accessProfile: b.accessProfile,
                balances,
              });
            } catch {
              summaries.push({
                beneficiaryId: b.beneficiaryId,
                firstName: b.firstName,
                lastName: b.lastName,
                accessProfile: b.accessProfile,
                balances: [],
              });
            }
          }
          if (active) setAdvanceCreditSummaries(summaries);
        })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setAdvanceCreditOverviewLoading(false); });
    } else if (view.kind === 'obligation') {
      setLoading(true);
      void getPortalObligation(view.obligationId, token)
        .then((data) => { if (active) setObligationDetail(data); })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setLoading(false); });
    } else if (view.kind === 'transactions') {
      setLoading(true);
      void listPortalTransactions({ limit: 25, offset: 0 }, token)
        .then((data) => { if (active) setTransactions(data.items); })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setLoading(false); });
    } else if (view.kind === 'transaction_detail') {
      setLoading(true);
      void getPortalReceipt(view.paymentId, token)
        .then((data) => { if (active) setTransactionDetail(data); })
        .catch((err) => {
          if (err instanceof PortalApiError && err.code === 'PORTAL_RECEIPT_NOT_AVAILABLE') {
            void getPortalTransaction(view.paymentId, token).then((data) => { if (active) setTransactionDetail(data); }).catch((fallbackError) => { if (active) handleApiError(fallbackError); });
          } else if (active) handleApiError(err);
        })
        .finally(() => { if (active) setLoading(false); });
    } else if (view.kind === 'payment_status') {
      setLoading(true);
      setPaymentStatus(null);
      void getPortalPaymentStatus(view.providerReference, token)
        .then((data) => { if (active) setPaymentStatus(data); })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setLoading(false); });
    } else if (view.kind === 'access') {
      setLoading(true);
      void listPortalAccess(token)
        .then((data) => { if (active) setAccessList(data); })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setLoading(false); });
    }

    return () => { active = false; };
  }, [person, view, token]);

  useEffect(() => {
    if (!person || view.kind !== 'payment_status') return;
    if (paymentStatus && !['initiated', 'pending', 'unresolved'].includes(paymentStatus.status)) return;
    let active = true;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (!active || attempts > 10) {
        clearInterval(timer);
        return;
      }
      void getPortalPaymentStatus(view.providerReference, token)
        .then((data) => {
          if (!active) return;
          setPaymentStatus(data);
          if (!['initiated', 'pending', 'unresolved'].includes(data.status)) clearInterval(timer);
        })
        .catch(() => { /* manual refresh remains available */ });
    }, 3000);
    return () => { active = false; clearInterval(timer); };
  }, [person, view, token, paymentStatus?.status]);

  function clearOrganisationData() {
    setOverview(null);
    setBeneficiaryDetail(null);
    setObligationDetail(null);
    setTransactions([]);
    setTransactionDetail(null);
    setAccessList([]);
    setPaymentStatus(null);
    setCheckoutError('');
  }

  async function refreshOrganisations() {
    try {
      const result = await getPortalOrganisations(token);
      setOrganisations(result.organisations);
      setError('');
    } catch (err) {
      handleApiError(err);
    }
  }

  async function handleSelectOrganisation(item: PortalOrganisation) {
    clearOrganisationData();
    setActiveOrganisation(null);
    setView({ kind: 'organisation_select' });
    setSelectionBusy(true);
    setError('');
    try {
      await setPortalActiveOrganisation(item.organisationId, token);
      setActiveOrganisation(item);
      setView({ kind: 'overview' });
    } catch (err) {
      handleApiError(err);
    } finally {
      setSelectionBusy(false);
    }
  }

  function handleApiError(err: unknown) {
    if (err instanceof PortalApiError && err.status === 401) {
      setPerson(null);
      setToken(undefined);
      setOrganisations([]);
      setActiveOrganisation(null);
      clearOrganisationData();
      setAuthError(err.message);
      setView({ kind: 'auth_phone' });
      return;
    }
    if (err instanceof PortalApiError && (err.status === 404 || err.code === 'PORTAL_ORGANISATION_REQUIRED')) {
      clearOrganisationData();
      setActiveOrganisation(null);
      setView({ kind: 'organisation_select' });
      void getPortalOrganisations(token)
        .then((result) => setOrganisations(result.organisations))
        .catch((refreshError) => {
          if (refreshError instanceof PortalApiError && refreshError.status === 401) handleApiError(refreshError);
          else setError('Your access changed. Refresh the organisation list or contact your organisation.');
        });
      setError('Your access changed. Choose an organisation to continue.');
      return;
    }
    setError(err instanceof Error ? err.message : 'Unable to load data.');
  }

  async function handleContinueToOtpChannels(e: FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const result = await getOtpDeliveryChannels();
      // The backend may expose its development outbox in development, but only
      // show that option when this frontend can read the protected local outbox.
      setDeliveryChannels(result.channels.filter((channel) => channel !== 'local'
        || (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_PAYER_OTP_TEST_MODE === 'true')));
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
      setView({ kind: 'auth_otp', challengeId: res.challengeId, phoneE164: res.phoneE164 });
    } catch (err) {
      setAuthError(err instanceof PortalApiError && err.code === 'OTP_DELIVERY_UNAVAILABLE'
        ? 'We could not deliver a verification code. Check your contact details with the organisation or try again later.'
        : err instanceof Error ? err.message : 'We could not send a verification code. Please try again.');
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
      clearOrganisationData();
      setView({ kind: 'organisation_select' });
      setLoading(true);
      try {
        const [me, organisationResult] = await Promise.all([
          getPortalMe(res.sessionToken),
          getPortalOrganisations(res.sessionToken),
        ]);
        setOrganisations(organisationResult.organisations);
        const selected = organisationResult.organisations.find((item) => item.organisationId === me.activeOrganisationId) ?? null;
        setActiveOrganisation(selected);
        setView(selected ? { kind: 'overview' } : { kind: 'organisation_select' });
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoading(false);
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
    clearOrganisationData();
    setView({ kind: 'auth_phone' });
  }

  async function handleInitiateCheckout(obligation: PortalObligationDetail) {
    const rawAmount = checkoutAmount ?? '';
    const principalMinor = inputToMinor(rawAmount);
    if (!principalMinor || BigInt(principalMinor) <= 0n || BigInt(principalMinor) > BigInt(obligation.outstandingMinor)) {
      setCheckoutError('Enter an amount greater than zero and no more than the outstanding balance.');
      return;
    }
    const payerContributionMinor = calculatePayerContribution(principalMinor.toString());
    const totalPayableMinor = (BigInt(principalMinor) + BigInt(payerContributionMinor)).toString();
    setCheckoutBusy(true);
    setCheckoutError('');
    try {
      const creditAlloc = creditAmount && inputToMinor(creditAmount) ? {
        creditCategory: (creditCategory || 'general') as 'feeding' | 'tuition' | 'stationery' | 'general',
        amountMinor: inputToMinor(creditAmount)!,
      } : undefined;
      const checkout = await initiatePortalCheckout({
        obligationId: obligation.id,
        amountMinor: principalMinor,
        idempotencyKey: `payer-${person?.id}-${crypto.randomUUID()}`,
        creditAllocation: creditAlloc,
      }, token);
      if (checkout.principalAmountMinor !== principalMinor || checkout.grossChargeAmountMinor !== totalPayableMinor) {
        throw new Error('The payment amount could not be verified. Refresh and try again.');
      }
      if (!/^ASEDA-[A-Za-z0-9-]{8,190}$/.test(checkout.providerReference)) throw new Error('The payment reference could not be verified.');
      if (!checkout.checkoutUrl) {
        setView({ kind: 'payment_status', providerReference: checkout.providerReference });
        return;
      }
      const destination = new URL(checkout.checkoutUrl);
      if (destination.origin !== 'https://checkout.paystack.com') throw new Error('The payment provider returned an invalid checkout address.');
      window.location.assign(destination.toString());
    } catch (err) {
      if (err instanceof PortalApiError && err.status === 401) handleApiError(err);
      else setCheckoutError(err instanceof Error ? err.message : 'Checkout could not be started. Try again.');
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function refreshPaymentStatus(reference: string) {
    setLoading(true);
    setError('');
    try {
      setPaymentStatus(await getPortalPaymentStatus(reference, token));
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }

  async function resolvePaymentAttempt() {
    if (!paymentStatus) return;
    setResolvingAttempt(true);
    setResolveError('');
    setResolveResult('');
    try {
      const idempotencyKey = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `payer-resolve-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      await resolvePortalPaymentAttempt(paymentStatus.attemptId, { action: resolveAction ?? 'mark_failed', reason: resolveReason.trim(), idempotencyKey }, token);
      if (resolveAction === 'retry') {
        setResolveResult('A new payment attempt was started. Refresh this page shortly to see if the provider confirms it.');
      } else {
        setResolveResult('This payment attempt was recorded as failed. You can start a new payment from the obligation if you still wish to pay.');
      }
      setPaymentStatus((current) => current ? { ...current, status: resolveAction === 'retry' ? 'pending' : 'failed' } : null);
    } catch (err) {
      setResolveError(err instanceof Error ? err.message : 'Could not resolve this payment attempt. Try again.');
    } finally {
      setResolvingAttempt(false);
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
              <h1 className="text-2xl font-semibold tracking-tight text-ink">
                {showAuthHelp
                  ? 'Login and portal help'
                  : view.kind === 'auth_otp' ? 'Enter verification code' : view.kind === 'auth_channel' ? 'Choose how to receive your code' : 'Sign in with your phone'}
              </h1>
              <p className="mt-2 text-sm leading-6 text-ink-2">
                {showAuthHelp
                  ? 'Follow these steps to sign in and get help if a code cannot be delivered.'
                  : view.kind === 'auth_otp'
                    ? (view.phoneE164 ? 'A verification code was requested for this sign-in. Check the selected delivery method.' : 'Enter the 6-digit verification code.')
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
                  <li>Select <strong className="font-semibold text-ink">Continue</strong>, then choose <strong className="font-semibold text-ink">Email me a verification code</strong>. The code goes to the eligible contact email saved by your organisation; you cannot choose a different destination here.</li>
                  <li>Check that email inbox and its spam or junk folder. Enter the latest code in the portal. Codes expire after 10 minutes.</li>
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
                <p className="mt-3">Email is the only available delivery method right now. SMS and WhatsApp codes are not available.</p>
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
              {deliveryChannels.includes('email') && <Button type="button" size="lg" disabled={authBusy} onClick={() => void handleRequestOtp('email', view.phoneE164)} className="w-full">{authBusy ? 'Sending code…' : 'Email me a verification code'}</Button>}
              {deliveryChannels.includes('local') && <Button type="button" size="lg" variant="secondary" disabled={authBusy} onClick={() => void handleRequestOtp('local', view.phoneE164)} className="w-full border-brand-line bg-brand-soft text-brand-strong">{authBusy ? 'Preparing code…' : 'Use local development code'}</Button>}
              {!deliveryChannels.length && <Notice tone="neutral" role="status">No verification method is configured for this portal right now. Please try again later.</Notice>}
              <Notice tone="neutral">SMS and WhatsApp verification are not available yet.</Notice>
              <Button type="button" variant="secondary" size="lg" onClick={() => { setAuthError(''); setView({ kind: 'auth_phone' }); }} className="w-full">Change phone number</Button>
            </div>
          ) : (
            <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
              {localOtp && <Notice tone="warning" role="status">Local development code: <strong className="font-mono tracking-widest">{localOtp}</strong>. This code is shown only from the protected local outbox.</Notice>}
              {!localOtp && <Notice tone="neutral">Check the email address your organisation has on file, including its spam folder. If no message arrives, go back and contact the organisation.</Notice>}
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
              <Button
                type="submit"
                size="lg"
                disabled={authBusy}
                className="w-full"
              >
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

  const sidebarView = view.kind === 'overview' ? 'overview'
    : view.kind === 'directory' || view.kind === 'beneficiary' || view.kind === 'obligation' || view.kind === 'payment_review' ? 'beneficiaries'
    : view.kind === 'transactions' || view.kind === 'transaction_detail' || view.kind === 'payment_status' ? 'transactions'
    : view.kind === 'credit_history' || view.kind === 'advance_credit_overview' || view.kind === 'advance_credits' || view.kind === 'advance_funds' || view.kind === 'advance_funding_review' ? 'credit'
    : view.kind === 'access' ? 'access'
    : 'overview';

  const handleSidebarNavigate = (id: string) => {
    if (id === 'logout') { void handleLogout(); return; }
    if (id === 'overview') setView({ kind: 'overview' });
    else if (id === 'beneficiaries') setView({ kind: 'directory' });
    else if (id === 'transactions') setView({ kind: 'transactions' });
    else if (id === 'credit') setView({ kind: 'advance_credit_overview' });
    else if (id === 'access') setView({ kind: 'access' });
  };

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar activeView={sidebarView} onNavigate={handleSidebarNavigate} organisationName={activeOrganisation?.name} showPayments={canViewPrimaryFinancialData} />
      <div className="md:pl-64">
        <TopNavBar
          person={{ phoneE164: person.phoneE164 }}
          activeOrganisation={activeOrganisation ?? undefined}
          onSwitchOrganisation={() => {
            clearOrganisationData();
            setActiveOrganisation(null);
            setView({ kind: 'organisation_select' });
            setError('');
          }}
          onLogout={() => void handleLogout()}
          activeView={sidebarView}
          onNavigate={handleSidebarNavigate}
          canViewPrimaryFinancialData={canViewPrimaryFinancialData}
        />
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div className="absolute inset-0 bg-ink/40" onClick={() => setMobileDrawerOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-64 flex-col bg-surface shadow-raised">
              <div className="flex h-16 items-center justify-between border-b border-line px-5">
                <BrandLogo className="h-8 w-auto" />
                <button type="button" onClick={() => setMobileDrawerOpen(false)} className="grid h-9 w-9 place-items-center rounded-control text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink" aria-label="Close menu">
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <nav aria-label="Portal sections" className="flex flex-col gap-1 px-3 py-4">
                {[
                  { id: 'overview', label: 'Overview' },
                  { id: 'beneficiaries', label: 'Beneficiaries' },
                  ...(canViewPrimaryFinancialData ? [{ id: 'transactions', label: 'Payments' }] : []),
                  { id: 'credit', label: 'Advance Credit' },
                  { id: 'access', label: 'Account' },
                ].map((item) => (
                  <button key={item.id} type="button" onClick={() => { handleSidebarNavigate(item.id); setMobileDrawerOpen(false); }} className="flex w-full items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        )}
        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-14">
        {error && (
          <Notice tone="danger" role="alert" className="mb-5">{error}</Notice>
        )}

        {loading && (
          <Card className="p-8 text-center text-sm text-ink-2">
            Loading authorised records…
          </Card>
        )}

        {!loading && view.kind === 'organisation_select' && (
          <section className="mx-auto flex max-w-xl flex-col gap-4">
            <Card className="p-6 sm:p-8">
              <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">Choose your organisation</h1>
              <p className="mt-2 text-sm leading-6 text-ink-2">
                Select an organisation to view the beneficiaries and records you are authorised to access there.
              </p>
              {organisations.length === 0 ? (
                <div className="mt-5 flex flex-col items-start gap-3">
                  <p className="text-sm leading-6 text-ink-2">No organisations currently have active beneficiary access for this account. Ask the organisation to review your portal access.</p>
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
                        <ChevronRight className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {selectionBusy && <p role="status" className="mt-4 text-sm text-ink-2">Opening organisation…</p>}
            </Card>
          </section>
        )}

        {!loading && view.kind === 'overview' && overview && (
          <OverviewPage
            overview={overview}
            creditBalances={creditBalances}
            onNavigateToBeneficiary={(beneficiaryId: number) => setView({ kind: 'beneficiary', beneficiaryId })}
            onNavigateToPaymentReview={(obligationId: number, backBeneficiaryId: number) => {
              const beneficiary = overview.beneficiaries.find((b) => b.beneficiaryId === obligationId);
              if (beneficiary) {
                setView({ kind: 'beneficiary', beneficiaryId: beneficiary.beneficiaryId });
              } else {
                setView({ kind: 'directory' });
              }
            }}
            canViewPrimaryFinancialData={canViewPrimaryFinancialData}
          />
        )}

        {!loading && view.kind === 'directory' && overview && (
          <BeneficiaryDirectoryPage
            beneficiaries={overview.beneficiaries}
            onNavigateToBeneficiary={(beneficiaryId: number) => setView({ kind: 'beneficiary', beneficiaryId })}
            search={search}
            setSearch={setSearch}
            filter={filter}
            setFilter={setFilter}
          />
        )}

        {!loading && view.kind === 'beneficiary' && beneficiaryDetail && (
          <BeneficiaryDetailsPage
            beneficiary={{ id: beneficiaryDetail.beneficiary.id, firstName: beneficiaryDetail.beneficiary.firstName, lastName: beneficiaryDetail.beneficiary.lastName, organisationId: beneficiaryDetail.beneficiary.organisationId, organisationName: beneficiaryDetail.beneficiary.organisationName, accessProfile: beneficiaryDetail.beneficiary.accessProfile, externalReference: beneficiaryDetail.beneficiary.externalReference }}
            creditBalances={creditBalances}
            outstandingByCurrency={beneficiaryDetail.obligations.reduce((acc, ob) => {
              const existing = acc.find((c) => c.currency === ob.currency);
              if (existing) existing.amountMinor = (BigInt(existing.amountMinor) + BigInt(ob.outstandingMinor)).toString();
              else acc.push({ currency: ob.currency, amountMinor: ob.outstandingMinor });
              return acc;
            }, [] as { currency: string; amountMinor: string }[])}
            obligations={beneficiaryDetail.obligations.map((ob) => ({
              id: ob.id,
              feeNameSnapshot: ob.feeNameSnapshot,
              periodLabel: ob.periodLabel,
              dueDate: ob.dueDate,
              currency: ob.currency,
              originalAmountMinor: ob.originalAmountMinor,
              dueMinor: ob.dueMinor,
              paidMinor: ob.paidMinor,
              outstandingMinor: ob.outstandingMinor,
              status: ob.status,
              isOverdue: ob.isOverdue,
            }))}
            onBack={() => setView({ kind: 'overview' })}
            onNavigateToPaymentReview={(obligationId: number) => setView({ kind: 'obligation', obligationId, backBeneficiaryId: beneficiaryDetail.beneficiary.id })}
            onViewCreditHistory={() => setView({ kind: 'credit_history', beneficiaryId: beneficiaryDetail.beneficiary.id })}
            onViewAdvanceCredits={() => setView({ kind: 'advance_credits', beneficiaryId: beneficiaryDetail.beneficiary.id })}
            canViewPrimaryFinancialData={beneficiaryDetail.beneficiary.accessProfile === 'primary_financial'}
          />
        )}

        {!loading && view.kind === 'obligation' && obligationDetail && (
          <ObligationDetailsPage
            obligation={obligationDetail}
            beneficiaryId={obligationDetail.beneficiary.id}
            onBack={() => setView(view.backBeneficiaryId ? { kind: 'beneficiary', beneficiaryId: view.backBeneficiaryId } : { kind: 'overview' })}
            onNavigateToPaymentReview={() => setView({ kind: 'payment_review', obligation: obligationDetail, backBeneficiaryId: obligationDetail.beneficiary.id })}
            canViewPrimaryFinancialData={obligationDetail.accessProfile === 'primary_financial'}
          />
        )}

        {!loading && view.kind === 'payment_review' && (
          <PaymentReviewPage
            obligation={view.obligation}
            checkoutAmount={checkoutAmount}
            creditAmount={creditAmount}
            creditCategory={creditCategory}
            checkoutBusy={checkoutBusy}
            checkoutError={checkoutError}
            onCheckoutAmountChange={setCheckoutAmount}
            onCreditAmountChange={setCreditAmount}
            onCreditCategoryChange={setCreditCategory}
            onBack={() => setView({ kind: 'obligation', obligationId: view.obligation.id, backBeneficiaryId: view.backBeneficiaryId })}
            onContinue={() => void handleInitiateCheckout(view.obligation)}
          />
        )}

        {!loading && view.kind === 'payment_status' && (
          <div className="flex flex-col gap-5">
            <button
              type="button"
              onClick={() => setView({ kind: 'transactions' })}
              className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to payments
            </button>
            <Card className="flex flex-col gap-4 p-5 sm:p-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Payment status</h1>
                {paymentStatus && (
                  <p className="mt-1.5 text-sm text-ink-2">
                    Reference <span className="font-mono text-ink">{paymentStatus.providerReference}</span>
                  </p>
                )}
              </div>
              {paymentStatus ? <>
                <p className="text-3xl font-semibold tracking-tight tabular-nums text-ink sm:text-4xl">{formatMinorUnits(paymentStatus.amountMinor, paymentStatus.currency)}</p>
                {paymentStatus.status === 'confirmed' && (
                  <Notice tone="success" role="status" title="Payment confirmed">
                    {paymentStatus.receipt?.receiptNumber && <p>Receipt {paymentStatus.receipt.receiptNumber} is ready.</p>}
                    {paymentStatus.allocationStatus && paymentStatus.allocationStatus !== 'completed' && (
                      <p className="mt-1 text-xs">Allocation status: {paymentStatus.allocationStatus}. {paymentStatus.allocationStatus === 'pending' ? 'Your organisation records will update shortly.' : 'Allocation requires reconciliation — do not pay again.'}</p>
                    )}
                  </Notice>
                )}
                {paymentStatus.status === 'failed' && (
                  <Notice tone="danger" role="status" title="Payment was not completed">
                    No payment was recorded. You can try again from the obligation.
                  </Notice>
                )}
                {paymentStatus.status === 'expired' && (
                  <Notice tone="warning" role="status" title="Payment request expired">
                    This payment session expired before confirmation. Start a new payment from the obligation if you still wish to pay.
                  </Notice>
                )}
                {paymentStatus.status === 'cancelled' && (
                  <Notice tone="neutral" role="status" title="Payment cancelled">
                    No payment was recorded. You can start a new payment from the obligation.
                  </Notice>
                )}
                {paymentStatus.status === 'unresolved' && <PaymentResolveCard status={paymentStatus.status} action={resolveAction} reason={resolveReason} error={resolveError} result={resolveResult} resolving={resolvingAttempt} onActionChange={(value) => void setResolveAction(value as 'mark_failed' | 'retry')} onReasonChange={setResolveReason} onResolve={() => void resolvePaymentAttempt()} />}
                {paymentStatus.status === 'pending' || paymentStatus.status === 'unresolved' || paymentStatus.status === 'initiated' ? (
                  <Notice tone="warning" role="status" title="Payment confirmation is pending">
                    Your organisation’s records update only after Paystack confirms the transaction. Refresh this page to check again.
                  </Notice>
                ) : null}
                {(paymentStatus.status === 'pending' || paymentStatus.status === 'unresolved' || paymentStatus.status === 'initiated') && (
                  <details className="rounded-control border border-line bg-surface-2 p-4 text-sm">
                    <summary className="cursor-pointer font-semibold text-ink">Help with this payment</summary>
                    <div className="mt-3 flex flex-col gap-2 leading-6 text-ink-2">
                      <p>This amount is the gross payment. It may include a platform fee; the organisation’s obligation is reduced by the principal portion.</p>
                      <p>Pending or unresolved means we are still waiting for a definitive provider outcome. Do not begin another payment for this obligation yet.</p>
                      <p>Refresh this page shortly. If it stays unresolved, contact the organisation that issued the obligation and include this reference and the time you tried.</p>
                      <p>Do not pay twice, and do not treat a screenshot or redirect as proof of payment.</p>
                    </div>
                  </details>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {paymentStatus.receipt && (
                    <Button type="button" variant="secondary" onClick={() => { setTransactionDetail(paymentStatus.receipt); setView({ kind: 'transaction_detail', paymentId: paymentStatus.receipt!.id }); }}>
                      View receipt
                    </Button>
                  )}
                  <Button type="button" disabled={loading} onClick={() => void refreshPaymentStatus(view.providerReference)}>
                    {loading ? 'Refreshing…' : 'Refresh status'}
                  </Button>
                </div>
              </> : <p className="text-sm text-ink-2">Loading payment status…</p>}
            </Card>
          </div>
        )}

        {!loading && view.kind === 'transactions' && (
          <TransactionHistoryPage
            transactions={transactions}
            onTransactionClick={(paymentId) => setView({ kind: 'transaction_detail', paymentId })}
            onBack={() => setView({ kind: 'overview' })}
          />
        )}

        {!loading && view.kind === 'transaction_detail' && transactionDetail && (
          <TransactionDetailPage
            transaction={transactionDetail}
            onBack={() => setView({ kind: 'transactions' })}
          />
        )}

        {!creditHistoryLoading && view.kind === 'credit_history' && (
          <div className="flex flex-col gap-5">
            <button
              type="button"
              onClick={() => setView({ kind: 'beneficiary', beneficiaryId: view.beneficiaryId })}
              className="inline-flex w-fit items-center gap-1.5 rounded-control px-1 py-1 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to beneficiary
            </button>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Credit history</h1>
            {creditHistory.length === 0 ? (
              <Card className="p-8 text-center text-sm text-ink-2">No credit activity recorded.</Card>
            ) : (
              <Card className="overflow-hidden p-0">
                <ul className="flex flex-col divide-y divide-line">
                  {creditHistory.map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between gap-4 p-4 sm:p-5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {entry.creditType === 'general' ? 'General' : 'Designated'}{entry.creditCategory ? ` · ${entry.creditCategory}` : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-2">{new Date(entry.createdAt).toLocaleDateString()}</p>
                      </div>
                      <p className={`shrink-0 text-base font-semibold tabular-nums ${BigInt(entry.amountDeltaMinor) > 0n ? 'text-ok' : 'text-ink'}`}>
                        {formatMinorUnits(entry.amountDeltaMinor, entry.currency)}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}

        {!advanceCreditLoading && view.kind === 'advance_credits' && advanceCreditBeneficiary && (
          <AdvanceCreditPage
            beneficiary={{ id: advanceCreditBeneficiary.beneficiary.id, firstName: advanceCreditBeneficiary.beneficiary.firstName, lastName: advanceCreditBeneficiary.beneficiary.lastName, organisationName: advanceCreditBeneficiary.beneficiary.organisationName }}
            creditBalances={advanceCreditBalances}
            creditHistory={advanceCreditHistory}
            feeDefinitions={advanceFeeDefinitions}
            loading={advanceCreditLoading}
            error={advanceCreditError}
            onBack={() => setView({ kind: 'beneficiary', beneficiaryId: view.beneficiaryId })}
            onAddFunds={() => setView({ kind: 'advance_funds', beneficiaryId: view.beneficiaryId })}
          />
        )}

        {!advanceCreditLoading && view.kind === 'advance_funds' && advanceCreditBeneficiary && (
          <AdvanceFundsPage
            beneficiary={{ id: advanceCreditBeneficiary.beneficiary.id, firstName: advanceCreditBeneficiary.beneficiary.firstName, lastName: advanceCreditBeneficiary.beneficiary.lastName, organisationName: advanceCreditBeneficiary.beneficiary.organisationName }}
            creditBalances={advanceCreditBalances}
            feeDefinitions={advanceFeeDefinitions}
            onBack={() => setView({ kind: 'advance_credits', beneficiaryId: view.beneficiaryId })}
            onSubmit={(input) => {
              setAdvanceFundingDraft({ amountMinor: input.amountMinor, distribution: input.distribution.map((d) => ({ creditCategory: null, feeDefinitionId: d.feeDefinitionId, amountMinor: d.amountMinor, currency: 'GHS' })) });
              setView({ kind: 'advance_funding_review', beneficiaryId: view.beneficiaryId });
            }}
            busy={false}
            error={null}
          />
        )}

        {!advanceCreditLoading && view.kind === 'advance_funding_review' && advanceCreditBeneficiary && advanceFundingDraft && (
          <AdvanceFundingReviewPage
            amountMinor={advanceFundingDraft.amountMinor}
            payerContributionMinor={advanceFundingBreakdown?.payerContributionMinor ?? '0'}
            grossChargeMinor={advanceFundingBreakdown?.grossChargeAmountMinor ?? advanceFundingDraft.amountMinor}
            organisationContributionMinor={advanceFundingBreakdown?.organisationContributionMinor ?? '0'}
            organisationNetMinor={advanceFundingBreakdown?.organisationNetMinor ?? '0'}
            platformGrossMinor={advanceFundingBreakdown?.platformGrossMinor ?? '0'}
            distribution={advanceFundingDraft.distribution}
            feeDefinitions={advanceFeeDefinitions}
            onBack={() => setView({ kind: 'advance_funds', beneficiaryId: view.beneficiaryId })}
            onConfirm={async () => {
              if (!advanceFundingDraft) return;
              setAdvanceFundingBusy(true);
              setAdvanceFundingError(null);
              try {
                const result = await initiatePortalCreditFunding({ beneficiaryId: view.beneficiaryId, amountMinor: advanceFundingDraft.amountMinor, idempotencyKey: `advance-${Date.now()}`, distribution: advanceFundingDraft.distribution.map((d) => ({ amountMinor: d.amountMinor, feeDefinitionId: d.feeDefinitionId })) }, token);
                setAdvanceFundingBreakdown(result);
                if (result.checkoutUrl) {
                  window.location.href = result.checkoutUrl;
                } else {
                  setView({ kind: 'advance_credits', beneficiaryId: view.beneficiaryId });
                }
              } catch (e) {
                setAdvanceFundingError(e instanceof Error ? e.message : 'Funding failed');
              } finally {
                setAdvanceFundingBusy(false);
              }
            }}
            busy={advanceFundingBusy}
            error={advanceFundingError}
          />
        )}

        {!advanceCreditOverviewLoading && view.kind === 'advance_credit_overview' && (
          <AdvanceCreditLanding
            summaries={advanceCreditSummaries}
            loading={advanceCreditOverviewLoading}
            error={advanceCreditOverviewError}
            onSelect={(beneficiaryId) => setView({ kind: 'advance_credits', beneficiaryId })}
            onBack={() => setView({ kind: 'overview' })}
          />
        )}

        {!loading && view.kind === 'access' && (
          <div className="flex flex-col gap-5">
            <header>
              <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Account &amp; Access Management</h1>
              <p className="mt-1.5 text-sm text-ink-2 sm:text-base">The people and beneficiaries linked to your portal account.</p>
            </header>
            {accessList.length === 0 ? (
              <Card className="p-8 text-center text-sm text-ink-2">No beneficiary access relationships recorded.</Card>
            ) : (
              <Card className="overflow-hidden p-0">
                <ul className="flex flex-col divide-y divide-line">
                  {accessList.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-ink">{a.beneficiary.firstName} {a.beneficiary.lastName}</p>
                        <p className="mt-0.5 text-sm text-ink-2">{a.organisation.name} · Role: {a.accessRole}</p>
                      </div>
                      <Badge tone={a.status === 'active' ? 'settled' : a.status === 'pending' ? 'pending' : 'neutral'}>{a.status}</Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}
      </main>
      </div>

      {activeOrganisation && (
        <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          <div className="mx-auto flex max-w-lg items-stretch justify-around px-2">
            <MobileNavBtn icon={<Home className="h-[18px] w-[18px]" />} label="Overview" active={view.kind === 'overview'} onClick={() => setView({ kind: 'overview' })} />
            <MobileNavBtn icon={<Users className="h-[18px] w-[18px]" />} label="Beneficiaries" active={view.kind === 'directory' || view.kind === 'beneficiary'} onClick={() => setView({ kind: 'directory' })} />
            {canViewPrimaryFinancialData && <MobileNavBtn icon={<Receipt className="h-[18px] w-[18px]" />} label="Payments" active={view.kind === 'transactions' || view.kind === 'transaction_detail'} onClick={() => setView({ kind: 'transactions' })} />}
            <MobileNavBtn icon={<CreditCard className="h-[18px] w-[18px]" />} label="Credit" active={view.kind === 'advance_credit_overview' || view.kind === 'advance_credits'} onClick={() => setView({ kind: 'advance_credit_overview' })} />
            <MobileNavBtn icon={<ShieldCheck className="h-[18px] w-[18px]" />} label="Account" active={view.kind === 'access'} onClick={() => setView({ kind: 'access' })} />
          </div>
        </nav>
      )}
    </div>
  );
}

function MobileNavBtn({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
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
