'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  CircleHelp,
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
  getPortalReceipt,
  getPortalTransaction,
  listPortalAccess,
  listPortalTransactions,
  initiatePortalCheckout,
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
        <p className="mb-2 text-[var(--soft-ink)] font-semibold">Resolve this payment attempt</p>
        <label className="grid gap-1 text-xs font-semibold text-[var(--ink)]"><span>Action</span><select className="stage-input w-full" value={action ?? ''} onChange={(event) => onActionChange(event.target.value as 'mark_failed' | 'retry')}><option value="">Select action</option><option value="mark_failed">Record as failed</option><option value="retry">Start a new payment attempt</option></select></label>
        <label className="grid gap-1 text-xs font-semibold text-[var(--ink)]"><span>Reason</span><input className="stage-input mb-2" value={reason} onChange={(event) => onReasonChange(event.target.value)} placeholder="Why are you resolving this attempt?" /></label>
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
  const [paymentStatus, setPaymentStatus] = useState<PortalPaymentStatus | null>(null);
  const [resolvingAttempt, setResolvingAttempt] = useState(false);
  const [resolveAction, setResolveAction] = useState<'mark_failed' | 'retry' | null>(null);
  const [resolveReason, setResolveReason] = useState('');
  const [resolveError, setResolveError] = useState('');
  const [resolveResult, setResolveResult] = useState<string | null>(null);
  const [localOtp, setLocalOtp] = useState<string | null>(null);
  const canViewPrimaryFinancialData = overview?.beneficiaries.some((beneficiary) => beneficiary.accessProfile === 'primary_financial') ?? false;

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

  useEffect(() => {
    if (!person || view.kind === 'organisation_select' || view.kind === 'auth_phone' || view.kind === 'auth_otp') return;
    let active = true;
    setError('');

    if (view.kind === 'overview' || view.kind === 'directory') {
      setLoading(true);
      void getPortalOverview(token)
        .then((data) => { if (active) setOverview(data); })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setLoading(false); });
    } else if (view.kind === 'beneficiary') {
      setLoading(true);
      void getPortalBeneficiary(view.beneficiaryId, token)
        .then((data) => { if (active) setBeneficiaryDetail(data); })
        .catch((err) => { if (active) handleApiError(err); })
        .finally(() => { if (active) setLoading(false); });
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
      const checkout = await initiatePortalCheckout({
        obligationId: obligation.id,
        amountMinor: principalMinor,
        idempotencyKey: `payer-${person?.id}-${crypto.randomUUID()}`,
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
        <div className="w-full rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--soft-ink)]">Loading Aseda Payer Portal…</p>
        </div>
      </main>
    );
  }

  if (!person || view.kind === 'auth_phone' || view.kind === 'auth_channel' || view.kind === 'auth_otp') {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-container)] px-3 py-1 text-xs font-semibold text-[var(--primary)]">
                <ShieldCheck className="h-3.5 w-3.5" /> Aseda Payer Portal
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--ink)]">
                {showAuthHelp
                  ? 'Login and portal help'
                  : view.kind === 'auth_otp' ? 'Enter verification code' : view.kind === 'auth_channel' ? 'Choose how to receive your code' : 'Sign in with your phone'}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--soft-ink)]">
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
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--line)] text-[var(--primary)] transition hover:bg-[var(--surface-low)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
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
            <div className="space-y-5 text-sm leading-6 text-[var(--soft-ink)]">
              <section aria-labelledby="payer-login-steps">
                <h2 id="payer-login-steps" className="text-base font-semibold text-[var(--ink)]">How to sign in</h2>
                <ol className="mt-2 list-decimal space-y-2 pl-5">
                  <li>Enter the phone number your organisation has on file for your beneficiary contact relationship. Include the country code if you use an international number.</li>
                  <li>Select <strong className="text-[var(--ink)]">Continue</strong>, then choose <strong className="text-[var(--ink)]">Email me a verification code</strong>. The code goes to the eligible contact email saved by your organisation; you cannot choose a different destination here.</li>
                  <li>Check that email inbox and its spam or junk folder. Enter the latest code in the portal. Codes expire after 10 minutes.</li>
                  <li>After verification, choose an organisation to open its payer information.</li>
                </ol>
              </section>

              <section aria-labelledby="payer-delivery-help" className="rounded-xl border border-[var(--line)] bg-[var(--surface-low)] p-4">
                <h2 id="payer-delivery-help" className="text-base font-semibold text-[var(--ink)]">If your code could not be delivered</h2>
                <p className="mt-2">You may see: “We could not deliver a verification code. Check your contact details with the organisation or try again later.” This message is general and does not identify which detail needs attention.</p>
                <ul className="mt-2 list-disc space-y-2 pl-5">
                  <li>Check that you entered the phone number, including its country code, that your organisation has on file.</li>
                  <li>Check the inbox and spam or junk folder for the email address your organisation recorded for you.</li>
                  <li>Contact your organisation and ask them to confirm that your beneficiary contact access is active and that your phone number and email address are current.</li>
                  <li>If you just requested a code, wait before trying again. Repeated requests can trigger a temporary limit.</li>
                  <li>Use <strong className="text-[var(--ink)]">Change phone number</strong> only if your organisation has another active contact number for you.</li>
                </ul>
                <p className="mt-3">Email is the only available delivery method right now. SMS and WhatsApp codes are not available.</p>
              </section>

              <section aria-labelledby="payer-portal-use">
                <h2 id="payer-portal-use" className="text-base font-semibold text-[var(--ink)]">Using the portal</h2>
                <ul className="mt-2 list-disc space-y-2 pl-5">
                  <li>Choose the organisation you want to view. The selection list shows organisation names; beneficiary and financial information appears after you select one.</li>
                  <li>Review the beneficiaries, balances and obligations you are authorised to access. What you can see depends on the contact access set by the organisation.</li>
                  <li>Some contacts have access to balances and obligations only, so payment history and receipt details may not be available to everyone.</li>
                  <li>Use <strong className="text-[var(--ink)]">Switch organisation</strong> to move between organisations without signing in again.</li>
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
              <label className="block text-sm font-semibold text-[var(--ink)]">
                Phone number
                <input
                  type="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+233 24 000 0000"
                  className="mt-1.5 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--primary)] focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--primary-container)] disabled:opacity-60"
              >
                {authBusy ? 'Loading methods…' : 'Continue'}
              </button>
            </form>
          ) : view.kind === 'auth_channel' ? (
            <div className="space-y-3">
              {deliveryChannels.includes('email') && <button type="button" disabled={authBusy} onClick={() => void handleRequestOtp('email', view.phoneE164)} className="w-full rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{authBusy ? 'Sending code…' : 'Email me a verification code'}</button>}
              {deliveryChannels.includes('local') && <button type="button" disabled={authBusy} onClick={() => void handleRequestOtp('local', view.phoneE164)} className="w-full rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950 disabled:opacity-60">{authBusy ? 'Preparing code…' : 'Use local development code'}</button>}
              {!deliveryChannels.length && <p role="status" className="rounded-xl bg-[var(--surface-container)] p-3 text-sm text-[var(--soft-ink)]">No verification method is configured for this portal right now. Please try again later.</p>}
              <p className="rounded-xl bg-[var(--surface-container)] p-3 text-xs leading-5 text-[var(--soft-ink)]">SMS and WhatsApp verification are not available yet.</p>
              <button type="button" onClick={() => { setAuthError(''); setView({ kind: 'auth_phone' }); }} className="w-full rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-semibold text-[var(--soft-ink)]">Change phone number</button>
            </div>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {localOtp && <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Local development code: <strong className="font-mono tracking-widest">{localOtp}</strong>. This code is shown only from the protected local outbox.</p>}
              {!localOtp && <p className="rounded-xl bg-[var(--surface-container)] p-3 text-sm text-[var(--soft-ink)]">Check the email address your organisation has on file, including its spam folder. If no message arrives, go back and contact the organisation.</p>}
              <label className="block text-sm font-semibold text-[var(--ink)]">
                6-digit code
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="123456"
                  className="mt-1.5 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-center text-lg font-bold tracking-widest text-[var(--ink)] focus:border-[var(--primary)] focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--primary-container)] disabled:opacity-60"
              >
                {authBusy ? 'Verifying…' : 'Verify and continue'}
              </button>
              <button
                type="button"
                onClick={() => { setAuthError(''); setView({ kind: 'auth_phone' }); }}
                className="w-full rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-semibold text-[var(--soft-ink)]"
              >
                Use a different phone number
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface)] pb-20 md:pb-8">
      <header className="border-b border-[var(--line)] bg-[var(--surface-lowest)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-lg font-bold tracking-tight text-[var(--primary)]">Aseda Portal</span>
            <span className="hidden text-xs text-[var(--soft-ink)] sm:inline">{person.phoneE164}</span>
            {activeOrganisation && <span className="hidden max-w-48 truncate rounded-full bg-[var(--surface-container)] px-3 py-1 text-xs font-semibold text-[var(--ink)] sm:inline">{activeOrganisation.name}</span>}
          </div>
          <div className="flex items-center gap-2">
            {activeOrganisation && <button
              type="button"
              onClick={() => {
                clearOrganisationData();
                setActiveOrganisation(null);
                setView({ kind: 'organisation_select' });
                setError('');
              }}
              className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--soft-ink)] hover:bg-[var(--surface-low)]"
            >Switch organisation</button>}
            {activeOrganisation && <nav aria-label="Primary" className="hidden items-center gap-2 md:flex">
              <NavBtn active={view.kind === 'overview'} onClick={() => setView({ kind: 'overview' })} label="Overview" />
              <NavBtn active={view.kind === 'directory' || view.kind === 'beneficiary'} onClick={() => setView({ kind: 'directory' })} label="Beneficiaries" />
              {canViewPrimaryFinancialData && <NavBtn active={view.kind === 'transactions' || view.kind === 'transaction_detail'} onClick={() => setView({ kind: 'transactions' })} label="Payments" />}
              {canViewPrimaryFinancialData && <NavBtn active={view.kind === 'access'} onClick={() => setView({ kind: 'access' })} label="Access" />}
            </nav>}
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--soft-ink)] hover:bg-[var(--surface-low)]"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {error && (
          <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl bg-[var(--error-container)] p-4 text-sm text-[var(--error)]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && (
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-8 text-center text-sm text-[var(--soft-ink)]">
            Loading authorised records…
          </div>
        )}

        {!loading && view.kind === 'organisation_select' && (
          <section className="mx-auto max-w-2xl space-y-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-6 sm:p-8">
              <h1 className="text-xl font-bold text-[var(--ink)]">Choose your organisation</h1>
              <p className="mt-2 text-sm leading-6 text-[var(--soft-ink)]">
                Select an organisation to view the beneficiaries and records you are authorised to access there.
              </p>
              {organisations.length === 0 ? (
                <div className="mt-5 space-y-3">
                  <p className="text-sm text-[var(--soft-ink)]">No organisations currently have active beneficiary access for this account. Ask the organisation to review your portal access.</p>
                  <button type="button" onClick={() => void refreshOrganisations()} className="rounded-lg border border-[var(--line)] px-3 py-2 text-xs font-semibold text-[var(--primary)]">Refresh organisations</button>
                </div>
              ) : (
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {organisations.map((item) => (
                    <li key={item.organisationId}>
                      <button
                        type="button"
                        disabled={selectionBusy}
                        onClick={() => void handleSelectOrganisation(item)}
                        className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-left text-sm font-semibold text-[var(--ink)] transition hover:border-[var(--primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:opacity-60"
                      >{item.name}</button>
                    </li>
                  ))}
                </ul>
              )}
              {selectionBusy && <p role="status" className="mt-4 text-sm text-[var(--soft-ink)]">Opening organisation…</p>}
            </div>
          </section>
        )}

        {!loading && view.kind === 'overview' && overview && (
          overview.beneficiaryCount === 0 ? (
            <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-6 sm:p-8">
              <h1 className="text-xl font-bold text-[var(--ink)]">No beneficiaries linked yet</h1>
              <p className="mt-2 text-sm leading-6 text-[var(--soft-ink)]">
                Your phone number ({person.phoneE164}) is verified, but no organisation has granted you access to a beneficiary yet.
                Ask your school or organisation administrator to grant portal access to your phone number.
              </p>
            </section>
          ) : (
            <div className="space-y-6">
              <section className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--soft-ink)]">Total Outstanding</p>
                  {overview.outstandingByCurrency.length === 0 ? (
                    <p className="mt-2 text-2xl font-bold text-[var(--ink)]">Settled</p>
                  ) : (
                    <ul className="mt-2 space-y-1">
                      {overview.outstandingByCurrency.map((c) => (
                        <li key={c.currency} className="text-2xl font-bold tabular-nums text-[var(--ink)]">
                          {formatMinorUnits(c.amountMinor, c.currency)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--soft-ink)]">Overdue Balance</p>
                  {overview.overdueByCurrency.length === 0 ? (
                    <p className="mt-2 text-2xl font-bold text-emerald-700">None overdue</p>
                  ) : (
                    <ul className="mt-2 space-y-1">
                      {overview.overdueByCurrency.map((c) => (
                        <li key={c.currency} className="text-2xl font-bold tabular-nums text-[var(--error)]">
                          {formatMinorUnits(c.amountMinor, c.currency)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[var(--ink)]">Beneficiaries ({overview.beneficiaryCount})</h2>
                  <span className="text-xs text-[var(--soft-ink)]">Select a ward to review its obligations</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {overview.beneficiaries.map((b) => (
                    <button
                      key={`${b.organisationId}-${b.beneficiaryId}`}
                      type="button"
                      onClick={() => setView({ kind: 'beneficiary', beneficiaryId: b.beneficiaryId })}
                      className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-4 text-left transition hover:border-[var(--primary)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-[var(--ink)]">{b.firstName} {b.lastName}</p>
                          <p className="text-xs text-[var(--soft-ink)]">{b.organisationName}</p>
                        </div>
                        {b.overdueCount > 0 && (
                          <span className="rounded-full bg-[var(--error-container)] px-2.5 py-0.5 text-xs font-semibold text-[var(--error)]">
                            {b.overdueCount} overdue
                          </span>
                        )}
                      </div>
                      <div className="mt-3 text-sm font-bold tabular-nums text-[var(--ink)]">
                        {b.outstandingByCurrency.length === 0
                          ? 'No balance due'
                          : b.outstandingByCurrency.map((c) => formatMinorUnits(c.amountMinor, c.currency)).join(' · ')}
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )
        )}

        {!loading && view.kind === 'directory' && overview && (
          <section className="space-y-4">
            <h1 className="text-xl font-bold text-[var(--ink)]">Beneficiary Directory</h1>
            {overview.beneficiaries.length === 0 ? (
              <p className="text-sm text-[var(--soft-ink)]">No authorised beneficiaries found.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {overview.beneficiaries.map((b) => (
                  <button
                    key={`${b.organisationId}-${b.beneficiaryId}`}
                    type="button"
                    onClick={() => setView({ kind: 'beneficiary', beneficiaryId: b.beneficiaryId })}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-4 text-left hover:border-[var(--primary)]"
                  >
                    <p className="font-bold text-[var(--ink)]">{b.firstName} {b.lastName}</p>
                    <p className="text-xs text-[var(--soft-ink)]">{b.organisationName} · {b.accessRoles.join(', ')}</p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {!loading && view.kind === 'beneficiary' && beneficiaryDetail && (
          <section className="space-y-5">
            <button type="button" onClick={() => setView({ kind: 'overview' })} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to overview
            </button>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-5">
              <h1 className="text-xl font-bold text-[var(--ink)]">
                {beneficiaryDetail.beneficiary.firstName} {beneficiaryDetail.beneficiary.lastName}
              </h1>
              <p className="text-sm text-[var(--soft-ink)]">{beneficiaryDetail.beneficiary.organisationName}</p>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-bold text-[var(--ink)]">Obligations</h2>
              {beneficiaryDetail.obligations.length === 0 ? (
                <p className="text-sm text-[var(--soft-ink)]">No obligations recorded.</p>
              ) : (
                <div className="grid gap-3">
                  {beneficiaryDetail.obligations.map((ob) => (
                    <div
                      key={ob.id}
                      className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-4"
                    >
                      <button type="button" onClick={() => setView({ kind: 'obligation', obligationId: ob.id, backBeneficiaryId: beneficiaryDetail.beneficiary.id })} className="block w-full text-left hover:border-[var(--primary)]">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-[var(--ink)]">{ob.feeNameSnapshot}</p>
                          <p className="text-xs text-[var(--soft-ink)]">{ob.periodLabel} · {formatCalendarDate(ob.dueDate)}</p>
                        </div>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ob.isOverdue ? 'bg-[var(--error-container)] text-[var(--error)]' : 'bg-[var(--surface-container)] text-[var(--ink)]'}`}>
                          {ob.isOverdue ? 'Overdue' : ob.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-bold tabular-nums text-[var(--ink)]">
                        Outstanding: {formatMinorUnits(ob.outstandingMinor, ob.currency)}
                      </p>
                      </button>
                      {ob.outstandingMinor !== '0' && beneficiaryDetail.beneficiary.accessProfile === 'primary_financial' && <button type="button" onClick={() => setView({ kind: 'obligation', obligationId: ob.id, backBeneficiaryId: beneficiaryDetail.beneficiary.id })} className="mt-3 rounded-lg border border-[var(--line)] px-3 py-2 text-xs font-semibold text-[var(--primary)]">Review payment options</button>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {!loading && view.kind === 'obligation' && obligationDetail && (
          <section className="space-y-4">
            <button
              type="button"
              onClick={() => setView(view.backBeneficiaryId ? { kind: 'beneficiary', beneficiaryId: view.backBeneficiaryId } : { kind: 'overview' })}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-5 space-y-3">
              <h1 className="text-xl font-bold text-[var(--ink)]">{obligationDetail.feeNameSnapshot}</h1>
              <p className="text-sm text-[var(--soft-ink)]">
                {obligationDetail.beneficiary.firstName} {obligationDetail.beneficiary.lastName} · {obligationDetail.periodLabel} · {formatCalendarDate(obligationDetail.dueDate)}
              </p>
              <dl className="grid grid-cols-3 gap-3 border-t border-[var(--line)] pt-3 text-sm">
                <div><dt className="text-[var(--soft-ink)]">Due</dt><dd className="font-bold tabular-nums">{formatMinorUnits(obligationDetail.dueMinor, obligationDetail.currency)}</dd></div>
                {obligationDetail.accessProfile === 'primary_financial' && <div><dt className="text-[var(--soft-ink)]">Paid</dt><dd className="font-bold tabular-nums">{formatMinorUnits(obligationDetail.paidMinor ?? '0', obligationDetail.currency)}</dd></div>}
                <div><dt className="text-[var(--soft-ink)]">Outstanding</dt><dd className="font-bold tabular-nums">{formatMinorUnits(obligationDetail.outstandingMinor, obligationDetail.currency)}</dd></div>
              </dl>
              {obligationDetail.accessProfile === 'primary_financial' && BigInt(obligationDetail.outstandingMinor) > 0n && <button type="button" onClick={() => { setCheckoutAmount(minorToInput(obligationDetail.outstandingMinor)); setCheckoutError(''); setView({ kind: 'payment_review', obligation: obligationDetail, backBeneficiaryId: obligationDetail.beneficiary.id }); }} className="rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white"><CreditCard className="mr-1.5 inline h-4 w-4" />Review payment</button>}
            </div>
          </section>
        )}

        {!loading && view.kind === 'payment_review' && (
          <section className="space-y-4">
            <button type="button" onClick={() => setView({ kind: 'obligation', obligationId: view.obligation.id, backBeneficiaryId: view.backBeneficiaryId })} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]"><ArrowLeft className="h-3.5 w-3.5" /> Back to obligation</button>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-5">
              <h1 className="text-xl font-bold text-[var(--ink)]">Review payment</h1>
              <p className="mt-2 text-sm text-[var(--soft-ink)]">{view.obligation.feeNameSnapshot} · {view.obligation.organisationName}</p>
              <p className="mt-1 text-sm text-[var(--soft-ink)]">{view.obligation.beneficiary.firstName} {view.obligation.beneficiary.lastName} · {view.obligation.periodLabel}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--line)] pt-4 text-sm"><div><dt className="text-[var(--soft-ink)]">Outstanding</dt><dd className="font-bold tabular-nums">{formatMinorUnits(view.obligation.outstandingMinor, view.obligation.currency)}</dd></div><div><dt className="text-[var(--soft-ink)]">Due date</dt><dd className="font-bold">{formatCalendarDate(view.obligation.dueDate)}</dd></div></dl>
              {checkoutAmount && inputToMinor(checkoutAmount) && (
                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--line)] pt-4 text-sm sm:grid-cols-3">
                  <div><dt className="text-[var(--soft-ink)]">Outstanding</dt><dd className="font-bold tabular-nums">{formatMinorUnits(view.obligation.outstandingMinor, view.obligation.currency)}</dd></div>
                  <div><dt className="text-[var(--soft-ink)]">Amount towards obligation</dt><dd className="font-bold tabular-nums">{formatMinorUnits(inputToMinor(checkoutAmount)!, view.obligation.currency)}</dd></div>
                  <div><dt className="text-[var(--soft-ink)]">Payer contribution (2%)</dt><dd className="font-bold tabular-nums">{formatMinorUnits(calculatePayerContribution(inputToMinor(checkoutAmount)!), view.obligation.currency)}</dd></div>
                  <div className="col-span-2 sm:col-span-3"><dt className="text-[var(--soft-ink)]">Total payable</dt><dd className="font-bold tabular-nums text-[#0b1c30]">{formatMinorUnits((BigInt(inputToMinor(checkoutAmount)!) + BigInt(calculatePayerContribution(inputToMinor(checkoutAmount)!))).toString(), view.obligation.currency)}</dd></div>
                </dl>
              )}
              <label className="mt-4 block text-sm font-semibold text-[var(--ink)]">Amount towards obligation ({view.obligation.currency})
                <input type="number" inputMode="decimal" min="0.01" step="0.01" max={minorToInput(view.obligation.outstandingMinor)} value={checkoutAmount} onChange={(event) => setCheckoutAmount(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-[var(--ink)]" />
              </label>
              <p className="mt-2 text-sm text-[var(--soft-ink)]">Enter the principal amount towards the obligation. A 2% payer contribution is added to calculate the total payable. The organisation’s separate contribution is not shown as payer income. A partial amount is allowed when it does not exceed the outstanding balance.</p>
              <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">This local checkout uses Paystack Test Mode. It will not charge real funds.</p>
              {checkoutError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{checkoutError}</p>}
              <button type="button" disabled={checkoutBusy} onClick={() => void handleInitiateCheckout(view.obligation)} className="mt-4 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{checkoutBusy ? 'Connecting to Paystack…' : 'Continue to Mobile Money'}</button>
            </div>
          </section>
        )}

        {!loading && view.kind === 'payment_status' && (
          <section className="space-y-4">
            <button type="button" onClick={() => setView({ kind: 'transactions' })} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]"><ArrowLeft className="h-3.5 w-3.5" /> Back to payments</button>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-5 space-y-3">
              <h1 className="text-xl font-bold text-[var(--ink)]">Payment status</h1>
              {paymentStatus ? <>
                <p className="text-sm text-[var(--soft-ink)]">Reference <span className="font-mono">{paymentStatus.providerReference}</span></p>
                <p className="text-2xl font-bold tabular-nums">{formatMinorUnits(paymentStatus.amountMinor, paymentStatus.currency)}</p>
                {paymentStatus.status === 'confirmed' && <div role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900"><p className="font-bold">Payment confirmed</p>{paymentStatus.receipt?.receiptNumber && <p className="mt-1">Receipt {paymentStatus.receipt.receiptNumber} is ready.</p>}</div>}
                {paymentStatus.status === 'failed' && <div role="status" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-900"><p className="font-bold">Payment was not completed</p><p className="mt-1">No payment was recorded. You can try again from the obligation.</p></div>}
                {paymentStatus.status === 'expired' && <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">Payment request expired</p><p className="mt-1">This payment session expired before confirmation. Start a new payment from the obligation if you still wish to pay.</p></div>}
                {paymentStatus.status === 'cancelled' && <div role="status" className="rounded-xl bg-slate-100 p-4 text-sm text-slate-900"><p className="font-bold">Payment cancelled</p><p className="mt-1">No payment was recorded. You can start a new payment from the obligation.</p></div>}
                {paymentStatus.status === 'unresolved' && <PaymentResolveCard status={paymentStatus.status} action={resolveAction} reason={resolveReason} error={resolveError} result={resolveResult} resolving={resolvingAttempt} onActionChange={(value) => void setResolveAction(value as 'mark_failed' | 'retry')} onReasonChange={setResolveReason} onResolve={() => void resolvePaymentAttempt()} />}
                {paymentStatus.status === 'pending' || paymentStatus.status === 'unresolved' || paymentStatus.status === 'initiated' ? <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">Payment confirmation is pending</p><p className="mt-1">Your organisation’s records update only after Paystack confirms the transaction. Refresh this page to check again.</p></div> : null}
                {(paymentStatus.status === 'pending' || paymentStatus.status === 'unresolved' || paymentStatus.status === 'initiated') && (
                  <details className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--surface-low)] p-4 text-sm">
                    <summary className="cursor-pointer font-semibold text-[var(--ink)]">Help with this payment</summary>
                    <div className="mt-2 space-y-2 text-[var(--soft-ink)]">
                      <p>This amount is the gross payment. It may include a platform fee; the organisation’s obligation is reduced by the principal portion.</p>
                      <p>Pending or unresolved means we are still waiting for a definitive provider outcome. Do not begin another payment for this obligation yet.</p>
                      <p>Refresh this page shortly. If it stays unresolved, contact the organisation that issued the obligation and include this reference and the time you tried.</p>
                      <p>Do not pay twice, and do not treat a screenshot or redirect as proof of payment.</p>
                    </div>
                  </details>
                )}
                {paymentStatus.receipt && <button type="button" onClick={() => { setTransactionDetail(paymentStatus.receipt); setView({ kind: 'transaction_detail', paymentId: paymentStatus.receipt!.id }); }} className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-semibold text-[var(--primary)]">View receipt</button>}
              </> : <p className="text-sm text-[var(--soft-ink)]">Loading payment status…</p>}
              <button type="button" disabled={loading} onClick={() => void refreshPaymentStatus(view.providerReference)} className="rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{loading ? 'Refreshing…' : 'Refresh status'}</button>
            </div>
          </section>
        )}

        {!loading && view.kind === 'transactions' && (
          <section className="space-y-4">
            <h1 className="text-xl font-bold text-[var(--ink)]">Payment History</h1>
            {transactions.length === 0 ? (
              <p className="text-sm text-[var(--soft-ink)]">No confirmed payments recorded yet.</p>
            ) : (
              <div className="grid gap-3">
                {transactions.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setView({ kind: 'transaction_detail', paymentId: tx.id })}
                    className="flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-4 text-left hover:border-[var(--primary)]"
                  >
                    <div>
                      <p className="font-bold text-[var(--ink)]">{tx.beneficiary.firstName} {tx.beneficiary.lastName}</p>
                      <p className="text-xs text-[var(--soft-ink)]">{tx.method.replace('_', ' ')} · {tx.receiptNumber ?? `Payment #${tx.id}`}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold tabular-nums text-[var(--ink)]">{formatMinorUnits(tx.amountMinor, tx.currency)}</p>
                      <p className="text-xs text-emerald-700">{tx.status}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {!loading && view.kind === 'transaction_detail' && transactionDetail && (
          <section className="space-y-4">
            <button type="button" onClick={() => setView({ kind: 'transactions' })} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to payments
            </button>
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-5 space-y-3">
              {transactionDetail.receiptNumber ? <div className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="h-5 w-5" /><span className="text-sm font-bold">Confirmed Receipt {transactionDetail.receiptNumber}</span></div> : <p className="text-sm font-semibold text-amber-800">This confirmed payment does not have a receipt available in the portal.</p>}
              <p className="text-2xl font-bold tabular-nums text-[var(--ink)]">
                {formatMinorUnits(transactionDetail.amountMinor, transactionDetail.currency)}
              </p>
              <p className="text-xs text-[var(--soft-ink)]">
                {transactionDetail.organisationName} · {transactionDetail.beneficiary.firstName} {transactionDetail.beneficiary.lastName}
              </p>
              <dl className="grid gap-2 border-t border-[var(--line)] pt-3 text-sm"><div><dt className="text-[var(--soft-ink)]">Payment date</dt><dd>{new Date(transactionDetail.receivedAt).toLocaleString()}</dd></div>{transactionDetail.paymentReference && <div><dt className="text-[var(--soft-ink)]">Payment reference</dt><dd className="break-all font-mono text-xs">{transactionDetail.paymentReference}</dd></div>}</dl>
              {transactionDetail.allocations.length > 0 && <div className="border-t border-[var(--line)] pt-3"><h2 className="text-sm font-semibold">Applied to</h2><ul className="mt-2 space-y-2">{transactionDetail.allocations.map((allocation) => <li key={allocation.id} className="flex justify-between gap-3 text-sm"><span>{allocation.feeNameSnapshot}</span><span className="font-semibold tabular-nums">{formatMinorUnits(allocation.amountMinor, transactionDetail.currency)}</span></li>)}</ul></div>}
            </div>
          </section>
        )}

        {!loading && view.kind === 'access' && (
          <section className="space-y-4">
            <h1 className="text-xl font-bold text-[var(--ink)]">Account &amp; Access Management</h1>
            {accessList.length === 0 ? (
              <p className="text-sm text-[var(--soft-ink)]">No beneficiary access relationships recorded.</p>
            ) : (
              <div className="grid gap-3">
                {accessList.map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface-lowest)] p-4">
                    <div>
                      <p className="font-bold text-[var(--ink)]">{a.beneficiary.firstName} {a.beneficiary.lastName}</p>
                      <p className="text-xs text-[var(--soft-ink)]">{a.organisation.name} · Role: {a.accessRole}</p>
                    </div>
                    <span className="rounded-full bg-[var(--surface-container)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {activeOrganisation && <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 flex justify-around border-t border-[var(--line)] bg-[var(--surface-lowest)] py-2 md:hidden">
        <MobileNavBtn icon={<Home className="h-4 w-4" />} label="Overview" active={view.kind === 'overview'} onClick={() => setView({ kind: 'overview' })} />
        <MobileNavBtn icon={<Users className="h-4 w-4" />} label="Wards" active={view.kind === 'directory' || view.kind === 'beneficiary'} onClick={() => setView({ kind: 'directory' })} />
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
      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${active ? 'bg-[var(--primary)] text-white' : 'text-[var(--soft-ink)] hover:bg-[var(--surface-low)]'}`}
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
      className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${active ? 'text-[var(--primary)]' : 'text-[var(--soft-ink)]'}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
