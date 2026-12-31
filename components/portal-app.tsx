'use client';

import { Button } from './ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AsedaLogo } from '@/components/aseda-logo';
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
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  CreditCard,
  FileText,
  Home,
  LogOut,
  Receipt,
  ShieldCheck,
  Users,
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
    <div className="space-y-2">
      <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">Payment outcome is still being verified</p><p className="mt-1">Do not start a second payment yet. Refresh this page shortly while we confirm the provider outcome.</p></div>
      <section className="mt-4 rounded-xl border border-[#FBBF24] bg-[#FFFBEB] p-3 text-sm">
        <p className="mb-2 text-[var(--on-surface-variant)] font-semibold">Resolve this payment attempt</p>
        <label className="grid gap-1 text-xs font-semibold text-[var(--on-surface)]"><span>Action</span><select className="stage-input w-full" value={action ?? ''} onChange={(event) => onActionChange(event.target.value as 'mark_failed' | 'retry')}><option value="">Select action</option><option value="mark_failed">Record as failed</option><option value="retry">Start a new payment attempt</option></select></label>
        <label className="grid gap-1 text-xs font-semibold text-[var(--on-surface)]"><span>Reason</span><input className="stage-input mb-2" value={reason} onChange={(event) => onReasonChange(event.target.value)} placeholder="Why are you resolving this attempt?" /></label>
        {error && <p className="mt-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2 py-1 text-xs text-[#991B1B]">{error}</p>}
        {result && <p className="mt-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-1 text-xs text-[#065F46]">{result}</p>}
        <button type="button" disabled={resolving || !action || !reason.trim()} onClick={() => void onResolve()} className="mt-2 rounded-xl border border-[#c6c6cd] bg-white text-[#0b1c30] px-3 py-2 text-xs font-semibold hover:bg-[#eff4ff] transition" style={{ width: '100%', opacity: resolving ? 0.6 : 1 }}>{resolving ? 'Resolving…' : 'Resolve attempt'}</button>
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
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center p-6">
        <div className="w-full rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 text-center">
          <AsedaLogo brand="main" variant="full" loading={true} />
          <p className="mt-4 text-sm font-medium text-[var(--on-surface-variant)]">Loading Aseda Payer Portal…</p>
        </div>
      </main>
    );
  }

  if (!person || view.kind === 'auth_phone' || view.kind === 'auth_channel' || view.kind === 'auth_otp') {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
        <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-container)] px-3 py-1 text-xs font-semibold text-[var(--primary)]">
                <ShieldCheck className="h-3.5 w-3.5" /> Aseda Payer Portal
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--on-surface)]">
                {showAuthHelp
                  ? 'Login and portal help'
                  : view.kind === 'auth_otp' ? 'Enter verification code' : view.kind === 'auth_channel' ? 'Choose how to receive your code' : 'Sign in with your phone'}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--on-surface-variant)]">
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
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--outline-variant)] text-[var(--primary)] transition hover:bg-[var(--surface-container-low)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <CircleHelp className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>

          {authError && !showAuthHelp && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-[var(--error-container)] p-3 text-sm text-[var(--error)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {showAuthHelp ? (
            <div className="space-y-5 text-sm leading-6 text-[var(--on-surface-variant)]">
              <section aria-labelledby="payer-login-steps">
                <h2 id="payer-login-steps" className="text-base font-semibold text-[var(--on-surface)]">How to sign in</h2>
                <ol className="mt-2 list-decimal space-y-2 pl-5">
                  <li>Enter the phone number your organisation has on file for your beneficiary contact relationship. Include the country code if you use an international number.</li>
                  <li>Select <strong className="text-[var(--on-surface)]">Continue</strong>, then choose <strong className="text-[var(--on-surface)]">Email me a verification code</strong>. The code goes to the eligible contact email saved by your organisation; you cannot choose a different destination here.</li>
                  <li>Check that email inbox and its spam or junk folder. Enter the latest code in the portal. Codes expire after 10 minutes.</li>
                  <li>After verification, choose an organisation to open its payer information.</li>
                </ol>
              </section>

              <section aria-labelledby="payer-delivery-help" className="rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-4">
                <h2 id="payer-delivery-help" className="text-base font-semibold text-[var(--on-surface)]">If your code could not be delivered</h2>
                <p className="mt-2">You may see: “We could not deliver a verification code. Check your contact details with the organisation or try again later.” This message is general and does not identify which detail needs attention.</p>
                <ul className="mt-2 list-disc space-y-2 pl-5">
                  <li>Check that you entered the phone number, including its country code, that your organisation has on file.</li>
                  <li>Check the inbox and spam or junk folder for the email address your organisation recorded for you.</li>
                  <li>Contact your organisation and ask them to confirm that your beneficiary contact access is active and that your phone number and email address are current.</li>
                  <li>If you just requested a code, wait before trying again. Repeated requests can trigger a temporary limit.</li>
                  <li>Use <strong className="text-[var(--on-surface)]">Change phone number</strong> only if your organisation has another active contact number for you.</li>
                </ul>
                <p className="mt-3">Email is the only available delivery method right now. SMS and WhatsApp codes are not available.</p>
              </section>

              <section aria-labelledby="payer-portal-use">
                <h2 id="payer-portal-use" className="text-base font-semibold text-[var(--on-surface)]">Using the portal</h2>
                <ul className="mt-2 list-disc space-y-2 pl-5">
                  <li>Choose the organisation you want to view. The selection list shows organisation names; beneficiary and financial information appears after you select one.</li>
                  <li>Review the beneficiaries, balances and obligations you are authorised to access. What you can see depends on the contact access set by the organisation.</li>
                  <li>Some contacts have access to balances and obligations only, so payment history and receipt details may not be available to everyone.</li>
                  <li>Use <strong className="text-[var(--on-surface)]">Switch organisation</strong> to move between organisations without signing in again.</li>
                </ul>
              </section>

              <p className="rounded-xl bg-[var(--surface-container)] p-3 text-xs leading-5">Never share your verification code. If you still cannot sign in or think your access is incorrect, contact the organisation that manages the beneficiary record.</p>
              <button
                type="button"
                onClick={() => setShowAuthHelp(false)}
                className="w-full rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--primary-container)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                Back to sign in
              </button>
            </div>
          ) : view.kind === 'auth_phone' ? (
            <form onSubmit={handleContinueToOtpChannels} className="space-y-4">
              <label className="block text-sm font-semibold text-[var(--on-surface)]">
                Phone number
                <Input
                  type="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+233 24 000 0000"
                  className="mt-1.5"
                />
              </label>
              <Button type="submit" disabled={authBusy} className="w-full">
                {authBusy ? 'Loading methods…' : 'Continue'}
              </Button>
            </form>
          ) : view.kind === 'auth_channel' ? (
            <div className="space-y-3">
              {deliveryChannels.includes('email') && <Button type="button" disabled={authBusy} onClick={() => void handleRequestOtp('email', view.phoneE164)} className="w-full">{authBusy ? 'Sending code…' : 'Email me a verification code'}</Button>}
              {deliveryChannels.includes('local') && <Button type="button" variant="secondary" disabled={authBusy} onClick={() => void handleRequestOtp('local', view.phoneE164)} className="w-full border-amber-300 bg-amber-50 text-amber-950">{authBusy ? 'Preparing code…' : 'Use local development code'}</Button>}
              {!deliveryChannels.length && <p role="status" className="rounded-xl bg-[var(--surface-container)] p-3 text-sm text-[var(--on-surface-variant)]">No verification method is configured for this portal right now. Please try again later.</p>}
              <p className="rounded-xl bg-[var(--surface-container)] p-3 text-xs leading-5 text-[var(--on-surface-variant)]">SMS and WhatsApp verification are not available yet.</p>
              <Button type="button" variant="secondary" onClick={() => { setAuthError(''); setView({ kind: 'auth_phone' }); }} className="w-full">Change phone number</Button>
            </div>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {localOtp && <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Local development code: <strong className="font-mono tracking-widest">{localOtp}</strong>. This code is shown only from the protected local outbox.</p>}
              {!localOtp && <p className="rounded-xl bg-[var(--surface-container)] p-3 text-sm text-[var(--on-surface-variant)]">Check the email address your organisation has on file, including its spam folder. If no message arrives, go back and contact the organisation.</p>}
              <label className="block text-sm font-semibold text-[var(--on-surface)]">
                6-digit code
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="123456"
                  className="mt-1.5 text-center text-lg font-bold tracking-widest"
                />
              </label>
              <Button
                type="submit"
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
      </main>
    );
  }

  const sidebarView = view.kind === 'overview' ? 'overview'
    : view.kind === 'directory' || view.kind === 'beneficiary' ? 'beneficiaries'
    : view.kind === 'transactions' || view.kind === 'transaction_detail' ? 'transactions'
    : view.kind === 'credit_history' || view.kind === 'advance_credit_overview' ? 'credit'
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
    <div className="min-h-screen bg-[var(--surface-container-lowest)]">
      <Sidebar activeView={sidebarView} onNavigate={handleSidebarNavigate} organisationName={activeOrganisation?.name} showPayments={canViewPrimaryFinancialData} />
      <div className="md:pl-60">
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
            <div className="absolute inset-0 bg-black/30" onClick={() => setMobileDrawerOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-64 bg-[var(--surface-container-lowest)] shadow-xl">
              <div className="flex h-16 items-center justify-between px-6 border-b border-[var(--outline-variant)]">
                <span className="text-lg font-bold text-[var(--primary)]">Aseda Fees</span>
                <button type="button" onClick={() => setMobileDrawerOpen(false)} className="rounded-lg p-1.5 text-[var(--on-surface-variant)] hover:bg-[var(--surface-container)]" aria-label="Close menu">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              <nav className="px-3 py-4 space-y-1">
                {[
                  { id: 'overview', label: 'Overview' },
                  { id: 'beneficiaries', label: 'Beneficiaries' },
                  ...(canViewPrimaryFinancialData ? [{ id: 'transactions', label: 'Payments' }] : []),
                  { id: 'credit', label: 'Advance Credit' },
                  ...(canViewPrimaryFinancialData ? [{ id: 'access', label: 'Account' }] : []),
                ].map((item) => (
                  <button key={item.id} type="button" onClick={() => { handleSidebarNavigate(item.id); setMobileDrawerOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--on-surface-variant)] hover:bg-[var(--surface-container)] hover:text-[var(--on-surface)] transition">
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        )}
        <main className="mx-auto max-w-5xl box-border px-4 py-6 sm:px-6">
        {error && (
          <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl bg-[var(--error-container)] p-4 text-sm text-[var(--error)]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && (
          <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-8 text-center text-sm text-[var(--on-surface-variant)]">
            Loading authorised records…
          </div>
        )}

        {!loading && view.kind === 'organisation_select' && (
          <section className="mx-auto max-w-2xl space-y-4">
            <Card className="p-6 sm:p-8">
              <h1 className="text-xl font-bold text-[var(--on-surface)]">Choose your organisation</h1>
              <p className="mt-2 text-sm leading-6 text-[var(--on-surface-variant)]">
                Select an organisation to view the beneficiaries and records you are authorised to access there.
              </p>
              {organisations.length === 0 ? (
                <div className="mt-5 space-y-3">
                  <p className="text-sm text-[var(--on-surface-variant)]">No organisations currently have active beneficiary access for this account. Ask the organisation to review your portal access.</p>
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
                        className="w-full rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-4 text-left text-sm font-semibold text-[var(--on-surface)] transition hover:border-[var(--primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:opacity-60"
                      >{item.name}</button>
                    </li>
                  ))}
                </ul>
              )}
              {selectionBusy && <p role="status" className="mt-4 text-sm text-[var(--on-surface-variant)]">Opening organisation…</p>}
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
          <section className="space-y-4">
            <button type="button" onClick={() => setView({ kind: 'transactions' })} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]"><ArrowLeft className="h-3.5 w-3.5" /> Back to payments</button>
            <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-5 space-y-3">
              <h1 className="text-xl font-bold text-[var(--on-surface)]">Payment status</h1>
              {paymentStatus ? <>
                <p className="text-sm text-[var(--on-surface-variant)]">Reference <span className="font-mono">{paymentStatus.providerReference}</span></p>
                <p className="text-2xl font-bold tabular-nums">{formatMinorUnits(paymentStatus.amountMinor, paymentStatus.currency)}</p>
                {paymentStatus.status === 'confirmed' && <div role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900"><p className="font-bold">Payment confirmed</p>{paymentStatus.receipt?.receiptNumber && <p className="mt-1">Receipt {paymentStatus.receipt.receiptNumber} is ready.</p>}{paymentStatus.allocationStatus && paymentStatus.allocationStatus !== 'completed' && <p className="mt-1 text-xs">Allocation status: {paymentStatus.allocationStatus}. {paymentStatus.allocationStatus === 'pending' ? 'Your organisation records will update shortly.' : 'Allocation requires reconciliation — do not pay again.'}</p>}</div>}
                {paymentStatus.status === 'failed' && <div role="status" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-900"><p className="font-bold">Payment was not completed</p><p className="mt-1">No payment was recorded. You can try again from the obligation.</p></div>}
                {paymentStatus.status === 'expired' && <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">Payment request expired</p><p className="mt-1">This payment session expired before confirmation. Start a new payment from the obligation if you still wish to pay.</p></div>}
                {paymentStatus.status === 'cancelled' && <div role="status" className="rounded-xl bg-slate-100 p-4 text-sm text-slate-900"><p className="font-bold">Payment cancelled</p><p className="mt-1">No payment was recorded. You can start a new payment from the obligation.</p></div>}
                {paymentStatus.status === 'unresolved' && <PaymentResolveCard status={paymentStatus.status} action={resolveAction} reason={resolveReason} error={resolveError} result={resolveResult} resolving={resolvingAttempt} onActionChange={(value) => void setResolveAction(value as 'mark_failed' | 'retry')} onReasonChange={setResolveReason} onResolve={() => void resolvePaymentAttempt()} />}
                {paymentStatus.status === 'pending' || paymentStatus.status === 'unresolved' || paymentStatus.status === 'initiated' ? <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">Payment confirmation is pending</p><p className="mt-1">Your organisation’s records update only after Paystack confirms the transaction. Refresh this page to check again.</p></div> : null}
                {(paymentStatus.status === 'pending' || paymentStatus.status === 'unresolved' || paymentStatus.status === 'initiated') && (
                  <details className="mt-4 rounded-xl border border-[var(--outline-variant)] bg-[var(--surface-container-low)] p-4 text-sm">
                    <summary className="cursor-pointer font-semibold text-[var(--on-surface)]">Help with this payment</summary>
                    <div className="mt-2 space-y-2 text-[var(--on-surface-variant)]">
                      <p>This amount is the gross payment. It may include a platform fee; the organisation’s obligation is reduced by the principal portion.</p>
                      <p>Pending or unresolved means we are still waiting for a definitive provider outcome. Do not begin another payment for this obligation yet.</p>
                      <p>Refresh this page shortly. If it stays unresolved, contact the organisation that issued the obligation and include this reference and the time you tried.</p>
                      <p>Do not pay twice, and do not treat a screenshot or redirect as proof of payment.</p>
                    </div>
                  </details>
                )}
                {paymentStatus.receipt && <button type="button" onClick={() => { setTransactionDetail(paymentStatus.receipt); setView({ kind: 'transaction_detail', paymentId: paymentStatus.receipt!.id }); }} className="rounded-xl border border-[var(--outline-variant)] px-4 py-2.5 text-sm font-semibold text-[var(--primary)]">View receipt</button>}
              </> : <p className="text-sm text-[var(--on-surface-variant)]">Loading payment status…</p>}
              <button type="button" disabled={loading} onClick={() => void refreshPaymentStatus(view.providerReference)} className="rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{loading ? 'Refreshing…' : 'Refresh status'}</button>
            </div>
          </section>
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
          <section className="space-y-4">
            <button type="button" onClick={() => setView({ kind: 'beneficiary', beneficiaryId: view.beneficiaryId })} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]"><ArrowLeft className="h-3.5 w-3.5" /> Back to beneficiary</button>
            <h1 className="text-xl font-bold text-[var(--on-surface)]">Credit history</h1>
            {creditHistory.length === 0 ? (
              <p className="text-sm text-[var(--on-surface-variant)]">No credit activity recorded.</p>
            ) : (
              <div className="grid gap-3">
                {creditHistory.map((entry) => (
                  <div key={entry.id} className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[var(--on-surface-variant)]">{entry.creditType === 'general' ? 'General' : 'Designated'} · {entry.creditCategory}</p>
                      <p className="text-xs text-[var(--on-surface-variant)]">{new Date(entry.createdAt).toLocaleDateString()}</p>
                    </div>
                    <p className="mt-1 font-bold tabular-nums text-[var(--on-surface)]">{formatMinorUnits(entry.amountDeltaMinor, entry.currency)}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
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
          <section className="space-y-4">
            <h1 className="text-xl font-bold text-[var(--on-surface)]">Account &amp; Access Management</h1>
            {accessList.length === 0 ? (
              <p className="text-sm text-[var(--on-surface-variant)]">No beneficiary access relationships recorded.</p>
            ) : (
              <div className="grid gap-3">
                {accessList.map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] p-4">
                    <div>
                      <p className="font-bold text-[var(--on-surface)]">{a.beneficiary.firstName} {a.beneficiary.lastName}</p>
                      <p className="text-xs text-[var(--on-surface-variant)]">{a.organisation.name} · Role: {a.accessRole}</p>
                    </div>
                    <span className="rounded-full bg-[var(--surface-container)] px-2.5 py-0.5 text-xs font-semibold text-[var(--on-surface)]">
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
      </div>

      {activeOrganisation && <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 flex justify-around border-t border-[var(--outline-variant)] bg-[var(--surface-container-lowest)] py-2 md:hidden">
        <MobileNavBtn icon={<Home className="h-4 w-4" />} label="Overview" active={view.kind === 'overview'} onClick={() => setView({ kind: 'overview' })} />
        <MobileNavBtn icon={<Users className="h-4 w-4" />} label="Wards" active={view.kind === 'directory' || view.kind === 'beneficiary'} onClick={() => setView({ kind: 'directory' })} />
        <MobileNavBtn icon={<CreditCard className="h-4 w-4" />} label="Advance Credit" active={view.kind === 'advance_credit_overview' || view.kind === 'advance_credits'} onClick={() => setView({ kind: 'advance_credit_overview' })} />
        {canViewPrimaryFinancialData && <MobileNavBtn icon={<Receipt className="h-4 w-4" />} label="Payments" active={view.kind === 'transactions' || view.kind === 'transaction_detail'} onClick={() => setView({ kind: 'transactions' })} />}
        {canViewPrimaryFinancialData && <MobileNavBtn icon={<FileText className="h-4 w-4" />} label="Access" active={view.kind === 'access'} onClick={() => setView({ kind: 'access' })} />}
      </nav>}
    </div>
  );
}

function NavBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${active ? 'bg-[var(--primary)] text-white' : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-container-low)]'}`}
    >
      {label}
    </button>
  );
}

function MobileNavBtn({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${active ? 'text-[var(--primary)]' : 'text-[var(--on-surface-variant)]'}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
