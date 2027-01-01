import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { PortalApp } from '@/components/portal-app';
import { BeneficiaryDetailsPage } from '@/components/pages/beneficiary-details';
import { BeneficiaryDirectoryPage } from '@/components/pages/beneficiary-directory';
import { PaymentAmountPage } from '@/components/pages/payment-amount';
import { ObligationDetailsPage } from '@/components/pages/obligation-details';
import { formatCalendarDate, formatCedi, formatDateTime, formatMinorUnits, minorToAmountInput, parseAmountToMinor } from '@/lib/format';
import { parsePortalRoute, portalRouteToSearch } from '@/lib/portal-routes';
import { formatPlainAmount } from '@/lib/format';
import { allocationStatusInfo, dueStateLabel, obligationStatusInfo, paymentStatusInfo } from '@/lib/status';
import {
  apiError,
  beneficiarySummary,
  defaultFeeDefinitions,
  defaultObligation,
  designatedFeedingBalance,
  designatedTuitionBalance,
  generalBalance,
  installPortalMock,
  jsonBody,
  makeBeneficiaryDetail,
  makeCreditHistoryEntry,
  makeObligationDetail,
  makeOverview,
  makeTransaction,
} from './portal-test-helpers';

beforeEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState({}, '', '/');
});

describe('format and status helpers', () => {
  it('formats money, dates and typed amounts without floating point', () => {
    expect(formatMinorUnits('125000', 'GHS')).toBe('GHS 1,250.00');
    expect(formatCedi('125000', 'GHS')).toBe('GH₵1,250.00');
    expect(formatCedi('-500', 'GHS')).toBe('-GH₵5.00');
    expect(formatCedi('125000', 'USD')).toBe('USD 1,250.00');
    expect(formatPlainAmount('125000')).toBe('1,250.00');
    expect(formatCalendarDate('2026-12-05')).toBe('5 Dec 2026');
    expect(formatCalendarDate(null)).toBe('No due date');
    expect(formatDateTime('2026-12-05T14:30:00.000Z')).toBe('5 Dec 2026, 14:30 UTC');
    expect(parseAmountToMinor('50')).toBe('5000');
    expect(parseAmountToMinor('50.5')).toBe('5050');
    expect(parseAmountToMinor('0.09')).toBe('9');
    expect(parseAmountToMinor('0')).toBe('0');
    expect(parseAmountToMinor('01')).toBeNull();
    expect(parseAmountToMinor('1.234')).toBeNull();
    expect(parseAmountToMinor('abc')).toBeNull();
    expect(minorToAmountInput('5050')).toBe('50.50');
  });

  it('maps backend statuses to clear labels and tones', () => {
    expect(obligationStatusInfo('partially_paid')).toEqual({ label: 'Partially paid', tone: 'partial' });
    expect(obligationStatusInfo('cancelled')).toEqual({ label: 'Cancelled', tone: 'neutral' });
    expect(obligationStatusInfo('settled')).toEqual({ label: 'Settled', tone: 'settled' });
    expect(dueStateLabel('due_today')).toBe('Due today');
    expect(paymentStatusInfo('unresolved')).toEqual({ label: 'Being verified', tone: 'pending' });
    expect(paymentStatusInfo('confirmed')).toEqual({ label: 'Confirmed', tone: 'settled' });
    expect(allocationStatusInfo('pending')).toEqual({ label: 'Pending', tone: 'pending' });
    expect(allocationStatusInfo(undefined)).toBeNull();
  });
});

describe('presentational guards', () => {
  it('beneficiary page uses backend outstanding and status, and hides paid figures from secondary contacts', () => {
    const onOpenObligation = vi.fn();
    const { rerender } = render(
      <BeneficiaryDetailsPage
        beneficiary={{ id: 7, firstName: 'Ama', lastName: 'Mensah', organisationId: 5, organisationName: 'North School', accessProfile: 'primary_financial', externalReference: null }}
        creditBalances={[]}
        creditError={false}
        onRetryCredit={() => {}}
        outstandingByCurrency={[{ currency: 'GHS', amountMinor: '10000' }]}
        obligations={[
          { ...defaultObligation, originalAmountMinor: '15000', dueMinor: '15000', paidMinor: '5000', outstandingMinor: '10000', status: 'partially_paid' },
          { ...defaultObligation, id: 11, feeNameSnapshot: 'Closed fee', paidMinor: '12000', outstandingMinor: '0', status: 'settled' },
          { ...defaultObligation, id: 12, feeNameSnapshot: 'Cancelled fee', paidMinor: '0', outstandingMinor: '0', status: 'cancelled' },
        ]}
        recentTransactions={[]}
        onBack={() => {}}
        backLabel="Beneficiaries"
        onOpenObligation={onOpenObligation}
        onOpenCredit={() => {}}
        onOpenReceipt={() => {}}
        canViewPrimaryFinancialData
      />,
    );

    // Remaining is the backend outstanding amount (100.00), not original minus paid.
    expect(screen.getAllByText('GH₵100.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Partially paid').length).toBeGreaterThan(0);
    expect(screen.getByText(/Original/)).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.getAllByText('Settled').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Pay or view' }));
    expect(onOpenObligation).toHaveBeenCalledWith(9);

    rerender(
      <BeneficiaryDetailsPage
        beneficiary={{ id: 7, firstName: 'Ama', lastName: 'Mensah', organisationId: 5, organisationName: 'North School', accessProfile: 'secondary_balance_and_obligations', externalReference: null }}
        creditBalances={[]}
        creditError={false}
        onRetryCredit={() => {}}
        outstandingByCurrency={[{ currency: 'GHS', amountMinor: '10000' }]}
        obligations={[{ ...defaultObligation, originalAmountMinor: '15000', dueMinor: '15000', paidMinor: '5000', outstandingMinor: '10000', status: 'partially_paid' }]}
        recentTransactions={[]}
        onBack={() => {}}
        backLabel="Beneficiaries"
        onOpenObligation={onOpenObligation}
        onOpenCredit={() => {}}
        onOpenReceipt={() => {}}
        canViewPrimaryFinancialData={false}
      />,
    );
    expect(screen.queryByText(/Original/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Paid/)).not.toBeInTheDocument();
    expect(screen.getByText(/balances and obligations only/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View details' })).toBeInTheDocument();
  });

  it('directory badges come from backend outstanding amounts and overdue counts only', () => {
    render(
      <BeneficiaryDirectoryPage
        beneficiaries={[
          { ...beneficiarySummary, overdueCount: 2, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '2000' }] },
          { ...beneficiarySummary, beneficiaryId: 8, firstName: 'Kofi', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '0' }] },
        ]}
        onNavigateToBeneficiary={() => {}}
        search=""
        setSearch={() => {}}
        filter="all"
        setFilter={() => {}}
      />,
    );
    expect(screen.getByText('2 overdue')).toBeInTheDocument();
    expect(screen.queryByText('Partially Paid')).not.toBeInTheDocument();
    expect(screen.getByText('Outstanding (1)')).toBeInTheDocument();
    expect(screen.getByText('Settled (1)')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Settled' })).toBeInTheDocument();
  });

  it('obligation page shows real adjustments and allocations and removes the dead amount controls', () => {
    const onStartPayment = vi.fn();
    render(
      <ObligationDetailsPage
        obligation={makeObligationDetail({
          adjustments: [{ id: 1, amountDeltaMinor: '-500', reason: 'Bursary', createdAt: '2026-11-01T10:00:00.000Z' }],
          allocations: [{ id: 3, paymentId: 30, amountMinor: '2000', createdAt: '2026-11-02T10:00:00.000Z' }],
        })}
        canViewPrimaryFinancialData
        onBack={() => {}}
        onStartPayment={onStartPayment}
        onOpenReceipt={() => {}}
      />,
    );
    expect(screen.getByText('Bursary')).toBeInTheDocument();
    expect(screen.getByText('-GH₵5.00')).toBeInTheDocument();
    expect(screen.getByText('GH₵20.00')).toBeInTheDocument();
    expect(screen.queryByText(/No payment allocations/)).not.toBeInTheDocument();
    // No dead inputs on the fee page; payment details are collected in the payment step.
    expect(screen.queryByLabelText(/Amount to Pay/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Apply Available Advance Credit/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue to payment/ }));
    expect(onStartPayment).toHaveBeenCalledTimes(1);
  });

  it('payment amount page validates input and builds credit allocations from real balances', () => {
    const onSubmit = vi.fn();
    render(
      <PaymentAmountPage
        obligation={makeObligationDetail()}
        creditBalances={[generalBalance, designatedFeedingBalance, designatedTuitionBalance]}
        creditError={false}
        onRetryCredit={() => {}}
        busy={false}
        error=""
        onBack={() => {}}
        onSubmit={onSubmit}
      />,
    );

    const amountInput = screen.getByLabelText(/Amount towards this fee/);
    expect(amountInput).toHaveValue('50.00');

    fireEvent.change(amountInput, { target: { value: '60' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(screen.getByText('You can pay up to GH₵50.00.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(amountInput, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(screen.getByText('Enter an amount greater than zero.')).toBeInTheDocument();

    fireEvent.change(amountInput, { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(screen.getByText('Enter an amount like 50 or 50.00.')).toBeInTheDocument();

    fireEvent.change(amountInput, { target: { value: '50' } });
    // Fee-definition-only designated credit (no category) is not selectable without guessing the contract.
    expect(screen.getByText(/Designated credit for Feeding is not available to select on this payment/)).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Feeding/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Designated · Tuition/ }));
    const creditInput = screen.getByLabelText(/Credit to apply/);
    expect(creditInput).toHaveValue('20.00');
    fireEvent.change(creditInput, { target: { value: '25.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(screen.getByText('This balance has GH₵20.00 available.')).toBeInTheDocument();

    fireEvent.change(creditInput, { target: { value: '5.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(onSubmit).toHaveBeenCalledWith({
      amountMinor: '5000',
      creditAllocation: { creditCategory: 'tuition', amountMinor: '500', feeDefinitionId: 2 },
    });
  });
});

describe('authentication', () => {
  it('shows every verification method the backend offers and keeps the channel after a delivery failure', async () => {
    const mock = installPortalMock({
      signedIn: false,
      channels: ['email', 'sms'],
      extra: [
        {
          path: '/api/v1/portal/auth/otp/request',
          method: 'POST',
          handle: ({ body }) => (body.channel === 'email'
            ? apiError('OTP_DELIVERY_UNAVAILABLE', 'We could not deliver a verification code. Check your details with the organisation or try again later.', 503)
            : jsonBody({ challengeId: 41, phoneE164: '+233241234567', expiresAt: '2026-12-19T12:10:00.000Z', resendAvailableAt: '2026-12-19T12:01:00.000Z' })),
        },
      ],
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Sign in with your phone' });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+233241234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('button', { name: 'Email me a verification code' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Text me a verification code' })).toBeInTheDocument();
    expect(screen.getByText('Only the methods shown here are available for your account.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Email me a verification code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not deliver a verification code');
    expect(screen.queryByRole('heading', { name: 'Enter verification code' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Login and portal help' }));
    expect(await screen.findByRole('heading', { name: 'Login and portal help' })).toBeInTheDocument();
    expect(screen.getByText(/This message is general and does not identify which detail needs attention/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Text me a verification code' }));
    expect(await screen.findByRole('heading', { name: 'Enter verification code' })).toBeInTheDocument();
    expect(screen.getByText('Code expires 19 Dec 2026, 12:10 UTC.')).toBeInTheDocument();
    expect(mock.callsFor('/api/v1/portal/auth/otp/request').map((call) => call.body.channel)).toContain('sms');

    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('returns to sign in when the session expires during a data load', async () => {
    installPortalMock({ extra: [{ path: '/api/v1/portal/overview', handle: () => apiError('PORTAL_UNAUTHENTICATED', 'Your session has ended.', 401) }] });
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Sign in with your phone' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Your session has ended.');
  });
});

describe('overview', () => {
  it('shows backend totals per currency, backend overdue and due-today figures', async () => {
    installPortalMock({
      overview: makeOverview({
        beneficiaryCount: 2,
        outstandingByCurrency: [{ currency: 'GHS', amountMinor: '9000' }, { currency: 'USD', amountMinor: '1500' }],
        overdueByCurrency: [{ currency: 'GHS', amountMinor: '4500' }],
        paidByCurrency: [{ currency: 'GHS', amountMinor: '3000' }],
        beneficiaries: [
          { ...beneficiarySummary, overdueCount: 1, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '9000' }] },
          { ...beneficiarySummary, beneficiaryId: 8, firstName: 'Kofi', overdueCount: 0, outstandingByCurrency: [] },
        ],
      }),
      beneficiaryDetail: makeBeneficiaryDetail({
        outstandingByCurrency: [{ currency: 'GHS', amountMinor: '9000' }],
        obligations: [
          { ...defaultObligation, dueState: 'overdue', isOverdue: true, dueDate: '2026-10-15', originalAmountMinor: '5000', dueMinor: '5000', outstandingMinor: '4500', paidMinor: '500', status: 'partially_paid' },
          { ...defaultObligation, id: 10, feeNameSnapshot: 'Bus fee', dueState: 'due_today', isOverdue: false, dueDate: '2026-12-31', originalAmountMinor: '4500', dueMinor: '4500', outstandingMinor: '4500', paidMinor: '0', status: 'outstanding' },
        ],
      }),
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    expect(screen.getAllByText('GH₵90.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('USD 15.00').length).toBeGreaterThan(0);
    expect(screen.getByText(/GH₵45.00 overdue — 1 fee needs attention/)).toBeInTheDocument();
    expect(screen.getByText(/Paid so far/)).toBeInTheDocument();
    expect(screen.getAllByText('GH₵30.00').length).toBeGreaterThan(0);
    expect(await screen.findByText('Due today')).toBeInTheDocument();
    expect(screen.getAllByText('Overdue').length).toBeGreaterThan(0);
    expect(await screen.findByText('1 overdue')).toBeInTheDocument();
  });

  it('keeps backend totals visible when individual fees fail to load', async () => {
    installPortalMock({
      extra: [{ path: '/api/v1/portal/beneficiaries/7', handle: () => apiError('SERVER_ERROR', 'Fees are unavailable.', 500) }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    expect(await screen.findByText('Some fees could not be loaded')).toBeInTheDocument();
    expect(screen.getAllByText('GH₵50.00').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Pay' })).not.toBeInTheDocument();
  });

  it('shows a credit error instead of a zero credit balance', async () => {
    installPortalMock({
      extra: [{ path: '/api/v1/portal/credit/balances', handle: () => apiError('SERVER_ERROR', 'Credit unavailable.', 500) }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    expect(await screen.findByText('Advance credit could not be loaded')).toBeInTheDocument();
    expect(screen.queryByText('No advance credit yet. Advance credit can be added for a beneficiary from the Advance credit page.')).not.toBeInTheDocument();
  });

  it('shows empty states when there is nothing to pay', async () => {
    installPortalMock({
      overview: makeOverview({
        beneficiaryCount: 0,
        outstandingByCurrency: [],
        beneficiaries: [],
      }),
      creditBalances: [],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    expect(screen.getByText('Nothing outstanding')).toBeInTheDocument();
    expect(await screen.findByText('Nothing to pay right now')).toBeInTheDocument();
    expect(await screen.findByText(/No advance credit yet/)).toBeInTheDocument();
    expect(screen.getByText('No beneficiaries yet')).toBeInTheDocument();
  });

  it('retries a failed overview load', async () => {
    let attempts = 0;
    installPortalMock({
      extra: [{
        path: '/api/v1/portal/overview',
        handle: () => {
          attempts += 1;
          return attempts === 1 ? apiError('SERVER_ERROR', 'Overview is unavailable.', 500) : jsonBody(makeOverview());
        },
      }],
    });
    render(<PortalApp />);
    expect(await screen.findByText('Overview could not be loaded')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('opens the obligation from Pay instead of jumping to the beneficiary', async () => {
    const mock = installPortalMock();
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    expect(await screen.findByRole('heading', { name: 'Term fee' })).toBeInTheDocument();
    expect(mock.callsFor('/api/v1/portal/obligations/9').length).toBe(1);
  });
});

describe('beneficiary directory and account', () => {
  it('filters and searches beneficiaries using backend balances', async () => {
    installPortalMock({
      overview: makeOverview({
        beneficiaryCount: 2,
        beneficiaries: [
          { ...beneficiarySummary, overdueCount: 1, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '2000' }] },
          { ...beneficiarySummary, beneficiaryId: 8, firstName: 'Kofi', overdueCount: 0, outstandingByCurrency: [] },
        ],
      }),
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Beneficiaries' })[0]);
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByText('Kofi Mensah')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Settled (1)' }));
    expect(screen.queryByText('Ama Mensah')).not.toBeInTheDocument();
    expect(screen.getByText('Kofi Mensah')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All (2)' }));
    fireEvent.change(screen.getByPlaceholderText('Search by name or ID...'), { target: { value: 'Ama' } });
    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.queryByText('Kofi Mensah')).not.toBeInTheDocument();
  });

  it('opens a beneficiary and shows recent receipts', async () => {
    installPortalMock({
      beneficiaryDetail: makeBeneficiaryDetail({ recentTransactions: [makeTransaction()] }),
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    expect(await screen.findByRole('heading', { name: 'Ama Mensah', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('RCP-2026-0130')).toBeInTheDocument();
    expect(screen.getAllByText('GH₵50.00').length).toBeGreaterThan(0);
  });
});

describe('ordinary payments', () => {
  it('runs beneficiary, fee, amount, review, provider handoff, pending status and receipt', async () => {
    let statusCalls = 0;
    const mock = installPortalMock({
      extra: [
        {
          path: '/api/v1/portal/payments/checkout',
          method: 'POST',
          handle: () => jsonBody({
            paymentRequestId: 10,
            attemptId: 11,
            providerReference: 'ASEDA-test-123456',
            status: 'pending',
            checkoutUrl: 'https://checkout.paystack.com/abc123',
            amountMinor: '5100',
            currency: 'GHS',
            principalAmountMinor: '5000',
            payerContributionMinor: '100',
            organisationContributionMinor: '100',
            organisationNetMinor: '4900',
            platformGrossMinor: '200',
            grossChargeAmountMinor: '5100',
            obligationAmountMinor: '5000',
            platformFeeMinor: '100',
          }),
        },
        {
          path: '/api/v1/portal/payments/ASEDA-test-123456',
          handle: () => {
            statusCalls += 1;
            if (statusCalls === 1) {
              return jsonBody({
                providerReference: 'ASEDA-test-123456',
                attemptId: 11,
                organisationId: 5,
                status: 'pending',
                attemptStatus: 'pending',
                amountMinor: '5100',
                currency: 'GHS',
                paymentId: null,
                safeFailureCode: null,
                receipt: null,
              });
            }
            return jsonBody({
              providerReference: 'ASEDA-test-123456',
              attemptId: 11,
              organisationId: 5,
              status: 'confirmed',
              attemptStatus: 'confirmed',
              amountMinor: '5100',
              currency: 'GHS',
              paymentId: 30,
              safeFailureCode: null,
              allocationStatus: 'completed',
              receipt: {
                id: 30,
                amountMinor: '5100',
                currency: 'GHS',
                method: 'mobile_money',
                status: 'confirmed',
                receivedAt: '2026-12-14T00:00:00.000Z',
                receiptNumber: 'RCP-2026-0130',
                paymentReference: 'ASEDA-test-123456',
                organisationName: 'North School',
                beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' },
                allocations: [{ id: 100, obligationId: 9, feeNameSnapshot: 'Term fee', amountMinor: '5000' }],
              },
            });
          },
        },
        {
          path: '/api/v1/portal/receipts/30',
          handle: () => jsonBody({
            id: 30,
            amountMinor: '5100',
            currency: 'GHS',
            method: 'mobile_money',
            status: 'confirmed',
            receivedAt: '2026-12-14T00:00:00.000Z',
            receiptNumber: 'RCP-2026-0130',
            paymentReference: 'ASEDA-test-123456',
            receiptIssuedAt: '2026-12-14T00:05:00.000Z',
            organisationName: 'North School',
            beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' },
            allocations: [{ id: 100, obligationId: 9, feeNameSnapshot: 'Term fee', amountMinor: '5000' }],
            paymentStatus: 'confirmed',
            allocationStatus: 'completed',
            totalChargedMinor: '5100',
            allocatedAmountMinor: '5000',
            creditAppliedMinor: '0',
            newMoneyPrincipalMinor: '5000',
            payerContributionMinor: '100',
            principalAmountMinor: '5000',
            outstandingBalanceMinor: '0',
          }),
        },
      ],
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    await screen.findByRole('heading', { name: 'Ama Mensah', level: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Pay or view' }));

    expect(await screen.findByRole('heading', { name: 'Term fee' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue to payment/ }));

    expect(await screen.findByRole('heading', { name: 'How much are you paying?' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Amount towards this fee/)).toHaveValue('50.00');
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));

    expect(await screen.findByRole('heading', { name: 'Review before you pay' })).toBeInTheDocument();
    const checkoutCall = mock.callsFor('/api/v1/portal/payments/checkout')[0]!;
    expect(checkoutCall.body).toMatchObject({ obligationId: 9, amountMinor: '5000' });
    expect(checkoutCall.body.idempotencyKey).toMatch(/^payer-/);
    expect(checkoutCall.body.creditAllocation).toBeUndefined();
    expect(checkoutCall.headers.get('Content-Type')).toBe('application/json');
    expect(screen.getByText('GH₵50.00')).toBeInTheDocument();
    expect(screen.getByText('GH₵1.00')).toBeInTheDocument();
    expect(screen.getByText('GH₵51.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Check payment status instead' }));
    expect(await screen.findByRole('heading', { name: 'Waiting for payment confirmation' })).toBeInTheDocument();
    expect(screen.getByText(/Do not start another payment for this fee/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Start a new payment/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh status' }));
    expect(await screen.findByRole('heading', { name: 'Payment confirmed' })).toBeInTheDocument();
    expect(screen.getByText('Receipt RCP-2026-0130 is ready.')).toBeInTheDocument();
    expect(screen.getByText('It has been applied to your fee balances.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Start a new payment/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View receipt' }));
    expect(await screen.findByRole('heading', { name: 'Receipt RCP-2026-0130' })).toBeInTheDocument();
    expect(screen.getAllByText('GH₵51.00').length).toBeGreaterThan(0);
    expect(screen.getByText('Term fee')).toBeInTheDocument();
    expect(screen.getByText('Applied')).toBeInTheDocument();
  });

  it('shows a confirmed payment with pending allocation without prompting another payment', async () => {
    window.history.replaceState({}, '', '/?paymentReference=ASEDA-pending-alloc-123456');
    installPortalMock({
      extra: [{
        path: '/api/v1/portal/payments/ASEDA-pending-alloc-123456',
        handle: () => jsonBody({
          providerReference: 'ASEDA-pending-alloc-123456',
          attemptId: 12,
          organisationId: 5,
          status: 'confirmed',
          attemptStatus: 'confirmed',
          amountMinor: '5100',
          currency: 'GHS',
          paymentId: null,
          safeFailureCode: null,
          allocationStatus: 'pending',
          receipt: {
            id: 30,
            amountMinor: '5100',
            currency: 'GHS',
            method: 'mobile_money',
            status: 'confirmed',
            receivedAt: '2026-12-14T00:00:00.000Z',
            receiptNumber: 'RCP-2026-0130',
            paymentReference: 'ASEDA-pending-alloc-123456',
            organisationName: 'North School',
            beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' },
            allocations: [],
          },
        }),
      }],
    });
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Payment confirmed' })).toBeInTheDocument();
    expect(screen.getByText(/Allocation status: pending/)).toBeInTheDocument();
    expect(screen.getByText(/Your organisation's records will update shortly. Do not pay again./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View receipt' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Start a new payment/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/pay again$/i)).not.toBeInTheDocument();
  });

  it('lets the payer restart only after a failed attempt, with a fresh idempotency key', async () => {
    let checkoutCount = 0;
    const mock = installPortalMock({
      extra: [
        {
          path: '/api/v1/portal/payments/checkout',
          method: 'POST',
          handle: () => {
            checkoutCount += 1;
            return jsonBody({
              paymentRequestId: 10 + checkoutCount,
              attemptId: 20 + checkoutCount,
              providerReference: `ASEDA-attempt-${checkoutCount}-123456`,
              status: 'pending',
              checkoutUrl: 'https://checkout.paystack.com/abc123',
              amountMinor: '5100',
              currency: 'GHS',
              principalAmountMinor: '5000',
              payerContributionMinor: '100',
              organisationContributionMinor: '100',
              organisationNetMinor: '4900',
              platformGrossMinor: '200',
              grossChargeAmountMinor: '5100',
              obligationAmountMinor: '5000',
              platformFeeMinor: '100',
            });
          },
        },
        {
          path: '/api/v1/portal/payments/ASEDA-attempt-1-123456',
          handle: () => jsonBody({
            providerReference: 'ASEDA-attempt-1-123456',
            attemptId: 14,
            organisationId: 5,
            status: 'failed',
            attemptStatus: 'failed',
            amountMinor: '5100',
            currency: 'GHS',
            paymentId: null,
            safeFailureCode: 'DECLINED',
            receipt: null,
          }),
        },
        {
          path: '/api/v1/portal/payments/ASEDA-attempt-2-123456',
          handle: () => jsonBody({
            providerReference: 'ASEDA-attempt-2-123456',
            attemptId: 22,
            organisationId: 5,
            status: 'pending',
            attemptStatus: 'pending',
            amountMinor: '5100',
            currency: 'GHS',
            paymentId: null,
            safeFailureCode: null,
            receipt: null,
          }),
        },
      ],
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to payment/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to payment summary' }));
    await screen.findByRole('heading', { name: 'Review before you pay' });
    fireEvent.click(screen.getByRole('button', { name: 'Check payment status instead' }));

    expect(await screen.findByRole('heading', { name: 'Payment was not completed' })).toBeInTheDocument();
    expect(screen.getByText('Provider code: DECLINED')).toBeInTheDocument();
    expect(screen.queryByText(/Allocation status/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Start a new payment' }));
    expect(await screen.findByRole('heading', { name: 'Term fee' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue to payment/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to payment summary' }));
    await screen.findByRole('heading', { name: 'Review before you pay' });
    const keys = mock.callsFor('/api/v1/portal/payments/checkout').map((call) => call.body.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Check payment status instead' }));
    expect(await screen.findByRole('heading', { name: 'Waiting for payment confirmation' })).toBeInTheDocument();
  });

  it('reuses the same idempotency key when the same checkout is retried after an error', async () => {
    let attempts = 0;
    const mock = installPortalMock({
      extra: [{
        path: '/api/v1/portal/payments/checkout',
        method: 'POST',
        handle: () => {
          attempts += 1;
          if (attempts === 1) return apiError('PAYMENT_START_FAILED', 'The payment service is unavailable.', 500);
          return jsonBody({
            paymentRequestId: 10,
            attemptId: 11,
            providerReference: 'ASEDA-retry-123456',
            status: 'pending',
            amountMinor: '5100',
            currency: 'GHS',
            principalAmountMinor: '5000',
            payerContributionMinor: '100',
            organisationContributionMinor: '100',
            organisationNetMinor: '4900',
            platformGrossMinor: '200',
            grossChargeAmountMinor: '5100',
            obligationAmountMinor: '5000',
            platformFeeMinor: '100',
          });
        },
      }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to payment/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to payment summary' }));

    expect(await screen.findByText('The payment service is unavailable.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(await screen.findByRole('heading', { name: 'Review before you pay' })).toBeInTheDocument();
    const keys = mock.callsFor('/api/v1/portal/payments/checkout').map((call) => call.body.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(screen.getByText('No payment page link was returned')).toBeInTheDocument();
  });

  it('blocks an unexpected payment provider redirect address', async () => {
    installPortalMock({
      extra: [{
        path: '/api/v1/portal/payments/checkout',
        method: 'POST',
        handle: () => jsonBody({
          paymentRequestId: 10,
          attemptId: 11,
          providerReference: 'ASEDA-evil-123456',
          status: 'pending',
          checkoutUrl: 'https://evil.example/pay',
          amountMinor: '5100',
          currency: 'GHS',
          principalAmountMinor: '5000',
          payerContributionMinor: '100',
          organisationContributionMinor: '100',
          organisationNetMinor: '4900',
          platformGrossMinor: '200',
          grossChargeAmountMinor: '5100',
          obligationAmountMinor: '5000',
          platformFeeMinor: '100',
        }),
      }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to payment/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to payment summary' }));
    await screen.findByRole('heading', { name: 'Review before you pay' });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment page' }));
    expect(await screen.findByText('Could not open the payment page')).toBeInTheDocument();
    expect(screen.getByText(/unexpected payment address/)).toBeInTheDocument();
  });

  it('applies general credit from the real balance and shows backend credit figures', async () => {
    const mock = installPortalMock({
      extra: [{
        path: '/api/v1/portal/payments/checkout',
        method: 'POST',
        handle: () => jsonBody({
          paymentRequestId: 20,
          attemptId: 21,
          providerReference: 'ASEDA-credit-123456',
          status: 'pending',
          amountMinor: '4080',
          currency: 'GHS',
          principalAmountMinor: '5000',
          creditAppliedMinor: '1000',
          newMoneyPrincipalMinor: '4000',
          payerContributionMinor: '80',
          organisationContributionMinor: '80',
          organisationNetMinor: '3920',
          platformGrossMinor: '160',
          grossChargeAmountMinor: '4080',
          obligationAmountMinor: '5000',
          platformFeeMinor: '80',
        }),
      }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to payment/ }));
    await screen.findByRole('heading', { name: 'How much are you paying?' });
    fireEvent.click(await screen.findByRole('radio', { name: /General credit/ }));
    const creditInput = screen.getByLabelText(/Credit to apply/);
    expect(creditInput).toHaveValue('15.00');
    fireEvent.change(creditInput, { target: { value: '10.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));

    expect(await screen.findByRole('heading', { name: 'Review before you pay' })).toBeInTheDocument();
    const body = mock.callsFor('/api/v1/portal/payments/checkout')[0]!.body;
    expect(body.creditAllocation).toEqual({ creditCategory: 'general', amountMinor: '1000' });
    expect(screen.getByText('Advance credit applied')).toBeInTheDocument();
    expect(screen.getByText('GH₵10.00')).toBeInTheDocument();
    expect(screen.getByText('New payment amount')).toBeInTheDocument();
    expect(screen.getAllByText('GH₵40.00').length).toBeGreaterThan(0);
    expect(screen.getByText('GH₵40.80')).toBeInTheDocument();
  });

  it('resolves an unresolved payment attempt and refreshes the real status', async () => {
    window.history.replaceState({}, '', '/?paymentReference=ASEDA-unresolved-123456');
    let statusCalls = 0;
    let resolveBody: unknown = null;
    installPortalMock({
      extra: [
        {
          path: '/api/v1/portal/payments/ASEDA-unresolved-123456',
          handle: () => {
            statusCalls += 1;
            return jsonBody({
              providerReference: 'ASEDA-unresolved-123456',
              attemptId: 15,
              organisationId: 5,
              status: statusCalls === 1 ? 'unresolved' : 'pending',
              attemptStatus: 'unresolved',
              amountMinor: '5100',
              currency: 'GHS',
              paymentId: null,
              safeFailureCode: null,
              receipt: null,
            });
          },
        },
        {
          path: '/api/v1/portal/payments/attempts/15/resolve',
          method: 'POST',
          handle: ({ body }) => {
            resolveBody = body;
            return jsonBody({ attemptId: 15, paymentRequestId: 10, status: 'pending', action: 'retry', changed: true });
          },
        },
      ],
    });
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Payment outcome is still being verified' })).toBeInTheDocument();
    expect(screen.getByText(/Do not start a second payment yet/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'retry' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Payer says the prompt failed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Resolve attempt' }));
    expect(await screen.findByText('A new payment attempt was started. We are checking its status now.')).toBeInTheDocument();
    expect(resolveBody).toMatchObject({ action: 'retry', reason: 'Payer says the prompt failed' });
    expect(await screen.findByRole('heading', { name: 'Waiting for payment confirmation' })).toBeInTheDocument();
  });

  it('does not offer the provider page when the checkout total disagrees with its own summary', async () => {
    installPortalMock({
      extra: [{
        path: '/api/v1/portal/payments/checkout',
        method: 'POST',
        handle: () => jsonBody({
          paymentRequestId: 10,
          attemptId: 11,
          providerReference: 'ASEDA-mismatch-123456',
          status: 'pending',
          amountMinor: '5100',
          currency: 'GHS',
          principalAmountMinor: '5000',
          payerContributionMinor: '100',
          organisationContributionMinor: '100',
          organisationNetMinor: '4900',
          platformGrossMinor: '200',
          grossChargeAmountMinor: '5200',
          obligationAmountMinor: '5000',
          platformFeeMinor: '100',
          checkoutUrl: 'https://checkout.paystack.com/mismatch',
        }),
      }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to payment/ }));
    await screen.findByRole('heading', { name: 'How much are you paying?' });
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(await screen.findByText(/does not match its own summary/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Review before you pay' })).not.toBeInTheDocument();
  });
});

describe('payments and receipts', () => {
  it('lists payments, loads the next page, and opens a receipt with separated payment and allocation status', async () => {
    const firstPage = Array.from({ length: 20 }, (_, index) => makeTransaction({
      id: 100 + index,
      receiptNumber: `RCP-2026-01${String(index).padStart(2, '0')}`,
      status: index === 0 ? 'failed' : 'confirmed',
    }));
    const mock = installPortalMock({
      transactions: (params) => {
        const offset = Number(params.get('offset') ?? '0');
        if (offset === 0) return jsonBody({ items: firstPage, total: 21 });
        return jsonBody({ items: [makeTransaction({ id: 200, receiptNumber: 'RCP-2026-0200', status: 'pending' })], total: 21 });
      },
      extra: [{
        path: '/api/v1/portal/receipts/100',
        handle: () => jsonBody({
          id: 100,
          amountMinor: '5100',
          currency: 'GHS',
          method: 'mobile_money',
          status: 'confirmed',
          receivedAt: '2026-12-14T00:00:00.000Z',
          receiptNumber: 'RCP-2026-0100',
          paymentReference: 'ASEDA-tx-123456',
          receiptIssuedAt: '2026-12-14T00:05:00.000Z',
          organisationName: 'North School',
          beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' },
          allocations: [{ id: 100, obligationId: 9, feeNameSnapshot: 'Term fee', amountMinor: '5000' }],
          paymentStatus: 'confirmed',
          allocationStatus: 'completed',
          totalChargedMinor: '5100',
          allocatedAmountMinor: '5000',
          creditAppliedMinor: '0',
          newMoneyPrincipalMinor: '5000',
          payerContributionMinor: '100',
          principalAmountMinor: '5000',
          outstandingBalanceMinor: '0',
        }),
      }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Payments' })[0]);
    expect(await screen.findByRole('heading', { name: 'Payments & receipts' })).toBeInTheDocument();
    expect(screen.getByText(/Showing 20 of 21 payments/)).toBeInTheDocument();
    expect(screen.getAllByText('Failed').length).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Load more payments' }));
    expect(await screen.findByText('RCP-2026-0200')).toBeInTheDocument();
    expect(screen.getByText(/Showing 21 of 21 payments/)).toBeInTheDocument();
    expect(mock.callsFor('/api/v1/portal/transactions?limit=20&offset=20').length).toBe(1);

    const firstReceiptButton = screen.getByRole('button', { name: /RCP-2026-0100/ });
    fireEvent.click(firstReceiptButton);
    expect(await screen.findByRole('heading', { name: 'Receipt RCP-2026-0100' })).toBeInTheDocument();
    expect(screen.getByText('Total charged')).toBeInTheDocument();
    expect(screen.getByText('Allocation to fees')).toBeInTheDocument();
    expect(screen.getByText('Applied')).toBeInTheDocument();
    expect(screen.getByText('Term fee')).toBeInTheDocument();
    expect(screen.getByText(/Remaining balance on fee/)).toBeInTheDocument();
  });

  it('shows an empty payment history state', async () => {
    installPortalMock();
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Payments' })[0]);
    expect(await screen.findByText('No payments yet')).toBeInTheDocument();
  });

  it('falls back to the transaction record when a receipt is not available yet', async () => {
    installPortalMock({
      transactions: () => jsonBody({ items: [makeTransaction()], total: 1 }),
      extra: [
        { path: '/api/v1/portal/receipts/30', handle: () => apiError('PORTAL_RECEIPT_NOT_AVAILABLE', 'Receipt is not available.', 404) },
        {
          path: '/api/v1/portal/transactions/30',
          handle: () => jsonBody({
            id: 30,
            amountMinor: '5100',
            currency: 'GHS',
            method: 'mobile_money',
            status: 'confirmed',
            receivedAt: '2026-11-14T09:12:00.000Z',
            receiptNumber: null,
            paymentReference: 'ASEDA-tx-123456',
            receiptIssuedAt: null,
            organisationName: 'North School',
            beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' },
            allocations: [],
            paymentStatus: 'confirmed',
            allocationStatus: 'pending',
            totalChargedMinor: '5100',
          }),
        },
      ],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Payments' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /RCP-2026-0130/ }));
    expect(await screen.findByRole('heading', { name: 'Payment #30' })).toBeInTheDocument();
    expect(screen.getByText('No receipt number has been issued')).toBeInTheDocument();
    expect(screen.getByText(/Receipt details are not available for this payment yet/)).toBeInTheDocument();
    expect(screen.getByText('Payment confirmed, allocation pending')).toBeInTheDocument();
  });

  it('retries a failed payment history load', async () => {
    let attempts = 0;
    installPortalMock({
      transactions: () => {
        attempts += 1;
        if (attempts === 1) return apiError('SERVER_ERROR', 'History unavailable.', 500);
        return jsonBody({ items: [makeTransaction()], total: 1 });
      },
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Payments' })[0]);
    expect(await screen.findByText('Payments could not be loaded')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('RCP-2026-0130')).toBeInTheDocument();
  });
});

describe('advance credit', () => {
  it('shows general and designated credit per beneficiary and reports a failed balance load', async () => {
    installPortalMock({
      overview: makeOverview({
        beneficiaryCount: 2,
        beneficiaries: [
          beneficiarySummary,
          { ...beneficiarySummary, beneficiaryId: 8, firstName: 'Kofi', outstandingByCurrency: [] },
        ],
      }),
      creditBalances: (beneficiaryId) => {
        if (beneficiaryId === 8) return apiError('SERVER_ERROR', 'Credit unavailable.', 500);
        return jsonBody([generalBalance, designatedFeedingBalance]);
      },
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Advance Credit' })[0]);
    expect(await screen.findByRole('heading', { name: 'Advance credit & balances' })).toBeInTheDocument();
    expect(screen.getByText('Credit could not be loaded')).toBeInTheDocument();
    expect(screen.getByText('Some credit balances could not be loaded')).toBeInTheDocument();
    expect(screen.getAllByText('GH₵15.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('GH₵100.00').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Ama Mensah/ }));
    expect(await screen.findByRole('heading', { name: 'Advance credit', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add advance funds' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Designated credit' })).toBeInTheDocument();
    expect(screen.getByText('Feeding')).toBeInTheDocument();
  });

  it('labels credit history by whether credit was added or used, not by credit type, and loads more by cursor', async () => {
    installPortalMock({
      creditBalances: [generalBalance, designatedFeedingBalance],
      creditHistory: (params) => {
        const cursor = params.get('cursor');
        if (!cursor) {
          return jsonBody({
            entries: [
              makeCreditHistoryEntry({ id: 1, creditType: 'designated', creditCategory: null, feeDefinitionId: 1, amountDeltaMinor: '20000' }),
              makeCreditHistoryEntry({ id: 2, creditType: 'general', creditCategory: 'general', feeDefinitionId: null, amountDeltaMinor: '-500' }),
            ],
            nextCursor: '2',
          });
        }
        return jsonBody({
          entries: [makeCreditHistoryEntry({ id: 3, creditType: 'general', creditCategory: 'general', feeDefinitionId: null, amountDeltaMinor: '1500' })],
          nextCursor: null,
        });
      },
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Advance Credit' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    await screen.findByRole('heading', { name: 'Credit history' });

    expect(screen.getByText('+GH₵200.00')).toBeInTheDocument();
    expect(screen.getByText('Designated · Feeding')).toBeInTheDocument();
    expect(screen.getByText('Credit used')).toBeInTheDocument();
    expect(screen.getByText('-GH₵5.00')).toBeInTheDocument();
    expect(screen.queryByText('Credit allocation')).not.toBeInTheDocument();
    expect(screen.getByText('Credit added')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Load more history' }));
    expect(await screen.findByText('+GH₵15.00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more history' })).not.toBeInTheDocument();
  });

  it('validates the distribution, reviews the funding, and pays through the backend summary', async () => {
    let fundCalls = 0;
    const mock = installPortalMock({
      creditBalances: [generalBalance],
      creditHistory: () => jsonBody({ entries: [], nextCursor: null }),
      extra: [
        {
          path: '/api/v1/portal/credit/fund',
          method: 'POST',
          handle: () => {
            fundCalls += 1;
            return jsonBody({
              paymentRequestId: 40,
              attemptId: 41,
              providerReference: 'ASEDA-fund-123456',
              status: 'pending',
              amountMinor: '10200',
              currency: 'GHS',
              principalAmountMinor: '10000',
              payerContributionMinor: '200',
              organisationContributionMinor: '200',
              organisationNetMinor: '9800',
              platformGrossMinor: '400',
              grossChargeAmountMinor: '10200',
              platformFeeMinor: '200',
              checkoutUrl: 'https://checkout.paystack.com/fund123',
              distribution: [
                { creditCategory: null, feeDefinitionId: 1, amountMinor: '6000', currency: 'GHS' },
                { creditCategory: 'general', feeDefinitionId: null, amountMinor: '4000', currency: 'GHS' },
              ],
            });
          },
        },
        {
          path: '/api/v1/portal/payments/ASEDA-fund-123456',
          handle: () => jsonBody({
            providerReference: 'ASEDA-fund-123456',
            attemptId: 41,
            organisationId: 5,
            status: 'confirmed',
            attemptStatus: 'confirmed',
            amountMinor: '10200',
            currency: 'GHS',
            paymentId: 50,
            safeFailureCode: null,
            allocationStatus: 'completed',
            receipt: null,
          }),
        },
      ],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Advance Credit' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add advance funds' }));

    expect(await screen.findByRole('heading', { name: 'Add advance funds' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Funding amount/), { target: { value: '100' } });
    fireEvent.change(await screen.findByLabelText('Feeding amount'), { target: { value: '60' } });
    expect(screen.getByText('Allocate the full funding amount. GH₵40.00 is still unallocated.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review funding' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('General credit amount'), { target: { value: '50' } });
    expect(screen.getByText('The distribution is more than the funding amount.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Feeding amount'), { target: { value: '60' } });
    fireEvent.change(screen.getByLabelText('General credit amount'), { target: { value: '40' } });
    expect(screen.getByRole('button', { name: 'Review funding' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Review funding' }));

    expect(await screen.findByRole('heading', { name: 'Review advance funding' })).toBeInTheDocument();
    expect(screen.getByText('GH₵60.00')).toBeInTheDocument();
    expect(screen.getAllByText('GH₵40.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('GH₵100.00').length).toBeGreaterThan(0);
    // No invented contribution figures before the backend returns the summary.
    expect(screen.queryByText(/Total charged/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(await screen.findByRole('heading', { name: 'Review before you pay' })).toBeInTheDocument();
    expect(fundCalls).toBe(1);
    const fundCall = mock.callsFor('/api/v1/portal/credit/fund')[0]!;
    expect(fundCall.headers.get('Content-Type')).toBe('application/json');
    expect(fundCall.body).toMatchObject({ beneficiaryId: 7, amountMinor: '10000' });
    expect(fundCall.body.idempotencyKey).toMatch(/^payer-/);
    expect(fundCall.body.distribution).toEqual([
      { feeDefinitionId: 1, amountMinor: '6000' },
      { feeDefinitionId: null, amountMinor: '4000' },
    ]);
    expect(screen.getAllByText('GH₵100.00').length).toBeGreaterThan(0);
    expect(screen.getByText('GH₵2.00')).toBeInTheDocument();
    expect(screen.getByText('GH₵102.00')).toBeInTheDocument();
    expect(screen.getByText('Feeding')).toBeInTheDocument();
    expect(screen.getByText('General credit')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Check payment status instead' }));
    expect(await screen.findByRole('heading', { name: 'Advance credit payment confirmed' })).toBeInTheDocument();
    expect(screen.getByText('The payment has been processed.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View advance credit' }));
    expect(await screen.findByRole('heading', { name: 'Advance credit', level: 1 })).toBeInTheDocument();
  });

  it('keeps the first failed funding attempt id and handles a missing checkout link', async () => {
    let fundCalls = 0;
    const mock = installPortalMock({
      creditHistory: () => jsonBody({ entries: [], nextCursor: null }),
      extra: [{
        path: '/api/v1/portal/credit/fund',
        method: 'POST',
        handle: () => {
          fundCalls += 1;
          if (fundCalls === 1) return apiError('FUNDING_FAILED', 'The funding service is unavailable.', 500);
          return jsonBody({
            paymentRequestId: 40,
            attemptId: 41,
            providerReference: 'ASEDA-fund-654321',
            status: 'pending',
            amountMinor: '10200',
            currency: 'GHS',
            principalAmountMinor: '10000',
            payerContributionMinor: '200',
            organisationContributionMinor: '200',
            organisationNetMinor: '9800',
            platformGrossMinor: '400',
            grossChargeAmountMinor: '10200',
            platformFeeMinor: '200',
            distribution: [{ creditCategory: 'general', feeDefinitionId: null, amountMinor: '10000', currency: 'GHS' }],
          });
        },
      }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Advance Credit' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add advance funds' }));
    fireEvent.change(await screen.findByLabelText(/Funding amount/), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('General credit amount'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review funding' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to payment summary' }));

    expect(await screen.findByText('The funding service is unavailable.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue to payment summary' }));
    expect(await screen.findByRole('heading', { name: 'Review before you pay' })).toBeInTheDocument();
    const keys = mock.callsFor('/api/v1/portal/credit/fund').map((call) => call.body.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(screen.getByText('No payment page link was returned')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue to payment page' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check payment status' })).toBeInTheDocument();
  });

  it('still allows general credit funding when fee definitions cannot be loaded', async () => {
    installPortalMock({
      creditHistory: () => jsonBody({ entries: [], nextCursor: null }),
      extra: [{ path: '/api/v1/portal/fee-definitions', handle: () => apiError('SERVER_ERROR', 'Fee definitions unavailable.', 500) }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Advance Credit' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add advance funds' }));
    expect(await screen.findByText('Fee options could not be loaded')).toBeInTheDocument();
    expect(screen.queryByLabelText('Feeding amount')).not.toBeInTheDocument();
    expect(screen.getByLabelText('General credit amount')).toBeInTheDocument();
  });
});

describe('access and permissions', () => {
  it('hides payment actions and funding from a secondary contact', async () => {
    installPortalMock({
      overview: makeOverview({
        beneficiaries: [{ ...beneficiarySummary, accessProfile: 'secondary_balance_and_obligations' }],
      }),
      beneficiaryDetail: makeBeneficiaryDetail({
        beneficiary: { ...makeBeneficiaryDetail().beneficiary, accessProfile: 'secondary_balance_and_obligations' },
      }),
      obligationDetail: makeObligationDetail({ accessProfile: 'secondary_balance_and_obligations' }),
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    expect(screen.getByText('Balances and obligations access')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Payments' })).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'View details' }));
    expect(await screen.findByRole('heading', { name: 'Term fee' })).toBeInTheDocument();
    expect(screen.getByText(/Only a primary financial contact can make payments/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue to payment/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Advance Credit' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    expect(await screen.findByRole('heading', { name: 'Advance credit', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add advance funds' })).not.toBeInTheDocument();
  });

  it('renders the account access list and its empty state', async () => {
    installPortalMock({
      access: [{
        id: 1,
        accessRole: 'payer',
        grantMethod: 'organisation',
        status: 'active',
        createdAt: '2026-01-10T00:00:00.000Z',
        revokedAt: null,
        beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: 'NR-2017' },
        organisation: { id: 5, name: 'North School' },
      }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Account' })[0]);
    expect(await screen.findByRole('heading', { name: 'Account & access' })).toBeInTheDocument();
    expect(screen.getByText('North School · Role: payer')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('switches organisation and clears the previous organisation data', async () => {
    let overviewRequests = 0;
    const mock = installPortalMock({
      extra: [{
        path: '/api/v1/portal/overview',
        handle: () => {
          overviewRequests += 1;
          if (overviewRequests === 1) {
            return jsonBody(makeOverview());
          }
          return jsonBody(makeOverview({ beneficiaries: [], beneficiaryCount: 0, outstandingByCurrency: [] }));
        },
      }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getByRole('button', { name: /North School/ }));
    expect(await screen.findByRole('heading', { name: 'Choose your organisation' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'South School' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: /Ama Mensah/ })).not.toBeInTheDocument());
    expect(mock.callsFor('/api/v1/portal/overview').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Nothing outstanding')).toBeInTheDocument();
  });

  it('shows loading and error states for a beneficiary that fails to load', async () => {
    installPortalMock({
      extra: [{ path: '/api/v1/portal/beneficiaries/7', handle: () => apiError('SERVER_ERROR', 'Beneficiary unavailable.', 500) }],
    });
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Beneficiaries' })[0]);
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    fireEvent.click(screen.getByRole('button', { name: /Ama Mensah/ }));
    expect(await screen.findByText('Beneficiary could not be loaded')).toBeInTheDocument();
    expect(within(screen.getByRole('alert')).getByText('Beneficiary unavailable.')).toBeInTheDocument();
  });
});

describe('screen links and browser history', () => {
  it('round-trips screen links and rejects unknown or malformed links', () => {
    expect(portalRouteToSearch({ view: 'overview' })).toBe('');
    expect(parsePortalRoute('')).toEqual({ view: 'overview' });
    expect(portalRouteToSearch({ view: 'beneficiary', beneficiaryId: 7 })).toBe('?view=beneficiary&beneficiaryId=7');
    expect(parsePortalRoute('?view=beneficiary&beneficiaryId=7')).toEqual({ view: 'beneficiary', beneficiaryId: 7 });
    const creditStatus = portalRouteToSearch({ view: 'payment-status', reference: 'ASEDA-unresolved-123456', purpose: 'credit' });
    expect(parsePortalRoute(creditStatus)).toEqual({ view: 'payment-status', reference: 'ASEDA-unresolved-123456', purpose: 'credit' });
    expect(parsePortalRoute('?view=payment-status&reference=ASEDA-unresolved-123456')).toEqual({
      view: 'payment-status',
      reference: 'ASEDA-unresolved-123456',
      purpose: 'unknown',
    });
    expect(parsePortalRoute('?view=beneficiary&beneficiaryId=0')).toBeNull();
    expect(parsePortalRoute('?view=beneficiary&beneficiaryId=abc')).toBeNull();
    expect(parsePortalRoute('?view=payment-status&reference=not-a-reference')).toBeNull();
    expect(parsePortalRoute('?view=nowhere')).toBeNull();
    expect(parsePortalRoute('?paymentReference=ASEDA-unresolved-123456')).toBeNull();
  });

  it('opens a linked beneficiary directly after sign-in', async () => {
    window.history.replaceState({}, '', '/?view=beneficiary&beneficiaryId=7');
    installPortalMock();
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Ama Mensah', level: 1 })).toBeInTheDocument();
    expect(window.location.search).toBe('?view=beneficiary&beneficiaryId=7');
  });

  it('opens a linked payment screen and steps back through the fee to the beneficiary', async () => {
    window.history.replaceState({}, '', '/?view=payment&obligationId=9');
    installPortalMock();
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'How much are you paying?' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to fee' }));
    expect(await screen.findByRole('heading', { name: 'Term fee' })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe('?view=obligation&obligationId=9'));

    fireEvent.click(screen.getByRole('button', { name: 'Back to Ama Mensah' }));
    expect(await screen.findByRole('heading', { name: 'Ama Mensah', level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe('?view=beneficiary&beneficiaryId=7'));
  });

  it('opens a linked advance funding screen with the credit account loaded', async () => {
    window.history.replaceState({}, '', '/?view=advance-credit-fund&beneficiaryId=7');
    installPortalMock();
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Add advance funds' })).toBeInTheDocument();
    expect(window.location.search).toBe('?view=advance-credit-fund&beneficiaryId=7');
  });

  it('sends a secondary contact from a linked payment or funding screen to the read-only record', async () => {
    window.history.replaceState({}, '', '/?view=payment&obligationId=9');
    installPortalMock({
      obligationDetail: makeObligationDetail({ accessProfile: 'secondary_balance_and_obligations' }),
    });
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Term fee' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'How much are you paying?' })).not.toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe('?view=obligation&obligationId=9'));
  });

  it('blocks a linked funding screen for a secondary contact', async () => {
    window.history.replaceState({}, '', '/?view=advance-credit-fund&beneficiaryId=7');
    installPortalMock({
      beneficiaryDetail: makeBeneficiaryDetail({
        beneficiary: { ...makeBeneficiaryDetail().beneficiary, accessProfile: 'secondary_balance_and_obligations' },
      }),
    });
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Advance credit', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Add advance funds' })).not.toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe('?view=advance-credit-account&beneficiaryId=7'));
  });

  it('keeps the link in the URL and follows browser navigation between screens', async () => {
    installPortalMock();
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Welcome back' });

    fireEvent.click(screen.getAllByRole('button', { name: 'Beneficiaries' })[0]);
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    await waitFor(() => expect(window.location.search).toBe('?view=beneficiaries'));

    fireEvent.click(screen.getByRole('button', { name: /Ama Mensah/ }));
    expect(await screen.findByRole('heading', { name: 'Ama Mensah', level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe('?view=beneficiary&beneficiaryId=7'));

    window.history.replaceState({}, '', '/?view=beneficiaries');
    fireEvent.popState(window);
    expect(await screen.findByRole('heading', { name: 'Beneficiaries' })).toBeInTheDocument();

    window.history.replaceState({}, '', '/');
    fireEvent.popState(window);
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('returns to the overview and fixes the URL for an unrecognised link', async () => {
    window.history.replaceState({}, '', '/?view=nowhere');
    installPortalMock();
    render(<PortalApp />);
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe(''));
  });

  it('clears a screen link when the organisation is switched', async () => {
    window.history.replaceState({}, '', '/?view=beneficiary&beneficiaryId=7');
    installPortalMock();
    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Ama Mensah', level: 1 });
    fireEvent.click(screen.getAllByRole('button', { name: 'Beneficiaries' })[0]);
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    fireEvent.click(screen.getByRole('button', { name: /North School/ }));
    expect(await screen.findByRole('heading', { name: 'Choose your organisation' })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe(''));
    fireEvent.click(screen.getByRole('button', { name: 'South School' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe(''));
  });
});
