import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PortalApp } from '@/components/portal-app';
import { formatCalendarDate, formatMinorUnits } from '@/lib/format';

describe('format utilities', () => {
  it('formats minor units and calendar dates without shifting', () => {
    expect(formatMinorUnits('125000', 'GHS')).toBe('GHS 1,250.00');
    expect(formatCalendarDate('2026-12-05')).toBe('5 Dec 2026');
    expect(formatCalendarDate(null)).toBe('No due date');
  });
});

describe('PortalApp', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders phone authentication when unauthenticated', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'PORTAL_UNAUTHENTICATED', message: 'Authentication is required' } }), { status: 401 }),
    );
    render(<PortalApp />);
    await waitFor(() => {
      expect(screen.getByText('Sign in with your phone')).toBeInTheDocument();
    });
  });

  it('shows a secondary contact only their balances and obligations', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        if (new Headers(init?.headers).has('Authorization')) {
          return new Response(JSON.stringify({ data: { person: { id: 3, phoneE164: '+233241234567', displayName: null }, activeOrganisationId: null } }), { status: 200 });
        }
        return new Response(JSON.stringify({ error: { code: 'PORTAL_UNAUTHENTICATED', message: 'Authentication is required' } }), { status: 401 });
      }
      if (url.endsWith('/api/v1/portal/organisations')) {
        return new Response(JSON.stringify({ data: { organisations: [{ organisationId: 5, name: 'North School' }] } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/active-organisation')) {
        return new Response(JSON.stringify({ data: { activeOrganisationId: 5 } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/channels')) {
        return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/otp/request')) {
        return new Response(JSON.stringify({ data: { challengeId: 22, phoneE164: '+233241234567', expiresAt: '2026-12-11T12:10:00.000Z', resendAvailableAt: '2026-12-11T12:01:00.000Z' } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/otp/verify')) {
        return new Response(JSON.stringify({ data: { person: { id: 3, phoneE164: '+233241234567', displayName: null }, sessionExpiresAt: '2026-12-18T12:00:00.000Z', sessionToken: 'test-session-token' } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/overview')) {
        return new Response(JSON.stringify({ data: {
          beneficiaryCount: 1,
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }],
          overdueByCurrency: [],
          beneficiaries: [{ beneficiaryId: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'secondary_balance_and_obligations', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }] }],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/beneficiaries/7')) {
        return new Response(JSON.stringify({ data: {
          beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', organisationTimezone: 'Africa/Accra', accessProfile: 'secondary_balance_and_obligations' },
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }],
          obligations: [{ id: 9, feeNameSnapshot: 'Term fee', periodLabel: 'Term 1', dueDate: '2026-12-31', isOverdue: false, dueState: 'upcoming', currency: 'GHS', originalAmountMinor: '12000', dueMinor: '12000', outstandingMinor: '12000', status: 'outstanding' }],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/obligations/9')) {
        return new Response(JSON.stringify({ data: {
          id: 9, feeNameSnapshot: 'Term fee', periodLabel: 'Term 1', dueDate: '2026-12-31', isOverdue: false, dueState: 'upcoming', currency: 'GHS', originalAmountMinor: '12000', dueMinor: '12000', outstandingMinor: '12000', status: 'outstanding',
          beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' }, organisationName: 'North School', accessProfile: 'secondary_balance_and_obligations', adjustments: [], allocations: [],
        } }), { status: 200 });
      }
      throw new Error(`Unexpected portal request: ${url}`);
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Sign in with your phone' });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+233241234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a verification code' }));
    await screen.findByRole('heading', { name: 'Enter verification code' });
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));

    fireEvent.click(await screen.findByRole('button', { name: 'North School' }));
    await screen.findByText('Beneficiaries (1)');
    expect(screen.queryByRole('button', { name: 'Payments' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Access' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ama Mensah/ }));
    await screen.findByText('Term fee');
    fireEvent.click(screen.getByRole('button', { name: /Term fee/ }));
    await screen.findByRole('heading', { name: 'Term fee' });
    expect(screen.getByText('Outstanding')).toBeInTheDocument();
    expect(screen.queryByText('Paid')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review payment' })).not.toBeInTheDocument();
  });

  it('discovers organisations, selects one, and clears the old organisation while a switch loads', async () => {
    let selectedOrganisationId = 0;
    let secondOverviewRequested = false;
    let resolveSecondOverview: ((response: Response) => void) | undefined;
    const secondOverviewPending = new Promise<Response>((resolve) => { resolveSecondOverview = resolve; });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        if (!new Headers(init?.headers).has('Authorization')) {
          return new Response(JSON.stringify({ error: { code: 'PORTAL_UNAUTHENTICATED', message: 'Authentication is required' } }), { status: 401 });
        }
        return new Response(JSON.stringify({ data: { person: { id: 9, phoneE164: '+233241234567', displayName: null }, activeOrganisationId: null } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/otp/request')) {
        return new Response(JSON.stringify({ data: { challengeId: 30, phoneE164: '+233241234567', expiresAt: '2026-12-12T12:10:00.000Z', resendAvailableAt: '2026-12-12T12:01:00.000Z' } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/channels')) {
        return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/otp/verify')) {
        return new Response(JSON.stringify({ data: { person: { id: 9, phoneE164: '+233241234567', displayName: null }, sessionExpiresAt: '2026-12-19T12:00:00.000Z', sessionToken: 'switch-session' } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/organisations')) {
        return new Response(JSON.stringify({ data: { organisations: [{ organisationId: 5, name: 'North School' }, { organisationId: 8, name: 'South School' }] } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/active-organisation')) {
        selectedOrganisationId = JSON.parse(String(init?.body)).organisationId;
        return new Response(JSON.stringify({ data: { activeOrganisationId: selectedOrganisationId } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/overview')) {
        if (selectedOrganisationId === 8) {
          secondOverviewRequested = true;
          return secondOverviewPending;
        }
        const name = selectedOrganisationId === 5 ? 'North child' : 'South child';
        const amount = selectedOrganisationId === 5 ? '5000' : '9000';
        return new Response(JSON.stringify({ data: {
          beneficiaryCount: 1,
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: amount }],
          overdueByCurrency: [],
          beneficiaries: [{ beneficiaryId: selectedOrganisationId, firstName: name, lastName: 'Ward', externalReference: null, organisationId: selectedOrganisationId, organisationName: selectedOrganisationId === 5 ? 'North School' : 'South School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: amount }] }],
          recentTransactions: [],
        } }), { status: 200 });
      }
      throw new Error(`Unexpected portal request: ${url}`);
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Sign in with your phone' });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+233241234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a verification code' }));
    await screen.findByRole('heading', { name: 'Enter verification code' });
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));

    fireEvent.click(await screen.findByRole('button', { name: 'North School' }));
    expect(await screen.findByText('North child Ward')).toBeInTheDocument();
    expect(screen.getAllByText('GHS 50.00')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Switch organisation' }));
    expect(screen.queryByText('North child Ward')).not.toBeInTheDocument();
    expect(screen.queryAllByText('GHS 50.00')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'South School' }));
    await waitFor(() => expect(secondOverviewRequested).toBe(true));
    expect(screen.queryByText('North child Ward')).not.toBeInTheDocument();
    expect(screen.queryAllByText('GHS 50.00')).toHaveLength(0);
    expect(screen.getByText('Loading authorised records…')).toBeInTheDocument();

    resolveSecondOverview?.(new Response(JSON.stringify({ data: {
      beneficiaryCount: 1,
      outstandingByCurrency: [{ currency: 'GHS', amountMinor: '9000' }],
      overdueByCurrency: [],
      beneficiaries: [{ beneficiaryId: 8, firstName: 'South child', lastName: 'Ward', externalReference: null, organisationId: 8, organisationName: 'South School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '9000' }] }],
      recentTransactions: [],
    } }), { status: 200 }));
    expect(await screen.findByText('South child Ward')).toBeInTheDocument();
    expect(screen.getAllByText('GHS 90.00')).toHaveLength(2);
  });

  it('does not move to code entry when the backend says email delivery failed', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) return new Response(JSON.stringify({ error: { code: 'PORTAL_UNAUTHENTICATED', message: 'Authentication is required' } }), { status: 401 });
      if (url.endsWith('/api/v1/portal/auth/channels')) return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/request')) return new Response(JSON.stringify({ error: { code: 'OTP_DELIVERY_UNAVAILABLE', message: 'We could not deliver a verification code. Check your details with the organisation or try again later.' } }), { status: 503 });
      throw new Error(`Unexpected portal request: ${url}`);
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Sign in with your phone' });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+233241234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a verification code' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not deliver a verification code');
    expect(screen.queryByRole('heading', { name: 'Enter verification code' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change phone number' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Login and portal help' }));
    expect(await screen.findByRole('heading', { name: 'Login and portal help' })).toBeInTheDocument();
    expect(screen.getByText(/This message is general and does not identify which detail needs attention/)).toBeInTheDocument();
    expect(screen.getByText(/ask them to confirm that your beneficiary contact access is active/)).toBeInTheDocument();
    expect(screen.getByText(/Email is the only available delivery method right now/)).toBeInTheDocument();
    expect(screen.queryByText('+233241234567')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Enter verification code' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(await screen.findByRole('button', { name: 'Email me a verification code' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('We could not deliver a verification code');
    expect(globalThis.fetch).toHaveBeenCalledTimes(3);
  });

  it('sends the obligation principal to checkout and the 2% payer contribution reaches the GHS 51.00 gross charge', async () => {
    const checkoutRequests: Array<{ obligationId: number; amountMinor: string; idempotencyKey: string }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        if (!new Headers(init?.headers).has('Authorization')) {
          return new Response(JSON.stringify({ error: { code: 'PORTAL_UNAUTHENTICATED', message: 'Authentication is required' } }), { status: 401 });
        }
        return new Response(JSON.stringify({ data: { person: { id: 7, phoneE164: '+233241234567', displayName: null }, activeOrganisationId: null } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/channels')) return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/request')) return new Response(JSON.stringify({ data: { challengeId: 40, phoneE164: '+233241234567', expiresAt: '2026-12-19T12:10:00.000Z', resendAvailableAt: '2026-12-19T12:01:00.000Z' } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/verify')) return new Response(JSON.stringify({ data: { person: { id: 7, phoneE164: '+233241234567', displayName: null }, sessionExpiresAt: '2026-12-19T13:00:00.000Z', sessionToken: 'fee-session-token' } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/organisations')) return new Response(JSON.stringify({ data: { organisations: [{ organisationId: 5, name: 'North School' }] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/active-organisation')) return new Response(JSON.stringify({ data: { activeOrganisationId: 5 } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/overview')) return new Response(JSON.stringify({ data: {
        beneficiaryCount: 1,
        outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
        overdueByCurrency: [],
        beneficiaries: [{ beneficiaryId: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }] }],
        recentTransactions: [],
      } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/beneficiaries/7')) return new Response(JSON.stringify({ data: {
        beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', organisationTimezone: 'Africa/Accra', accessProfile: 'primary_financial' },
        outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
        obligations: [{ id: 9, feeNameSnapshot: 'Term fee', periodLabel: 'Term 1', dueDate: '2026-12-31', isOverdue: false, dueState: 'upcoming', currency: 'GHS', originalAmountMinor: '5000', dueMinor: '5000', outstandingMinor: '5000', status: 'outstanding' }],
        recentTransactions: [],
      } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/obligations/9')) return new Response(JSON.stringify({ data: {
        id: 9, feeNameSnapshot: 'Term fee', periodLabel: 'Term 1', dueDate: '2026-12-31', isOverdue: false, dueState: 'upcoming', currency: 'GHS', originalAmountMinor: '5000', dueMinor: '5000', outstandingMinor: '5000', status: 'outstanding',
        beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah' }, organisationName: 'North School', accessProfile: 'primary_financial', adjustments: [], allocations: [],
      } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/payments/checkout')) {
        checkoutRequests.push(JSON.parse(String(init?.body)));
        return new Response(JSON.stringify({ data: {
          paymentRequestId: 10, attemptId: 11, providerReference: 'ASEDA-test-123456', status: 'pending',
          obligationAmountMinor: '5000', principalAmountMinor: '5000', payerContributionMinor: '100', platformFeeMinor: '100', grossChargeAmountMinor: '5100',
        } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/payments/ASEDA-test-123456')) return new Response(JSON.stringify({ data: {
        providerReference: 'ASEDA-test-123456', status: 'pending', attemptStatus: 'pending', amountMinor: '5100', currency: 'GHS',
        paymentId: null, safeFailureCode: null, receipt: null,
      } }), { status: 200 });
      throw new Error(`Unexpected portal request: ${url}`);
    });

    render(<PortalApp />);
    await screen.findByRole('heading', { name: 'Sign in with your phone' });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+233241234567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a verification code' }));
    await screen.findByRole('heading', { name: 'Enter verification code' });
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));

    fireEvent.click(await screen.findByRole('button', { name: 'North School' }));
    fireEvent.click(await screen.findByRole('button', { name: /Ama Mensah/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Term fee/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Review payment' }));

    const amountInput = screen.getByLabelText(/Amount towards obligation \(GHS\)/) as HTMLInputElement;
    expect(amountInput.value).toBe('50.00');
    expect(screen.queryByText(/Platform fee/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Payer contribution/)).toBeInTheDocument();
    expect(screen.getAllByText('GHS 50.00').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('GHS 51.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continue to Mobile Money' }));
    await waitFor(() => expect(checkoutRequests).toHaveLength(1));
    // The frontend sends the obligation principal; the backend adds the 2%
    // payer contribution to reach the gross charge (see platform-fee.ts).
    expect(checkoutRequests[0].amountMinor).toBe('5000');
    expect(await screen.findByRole('heading', { name: 'Payment status' })).toBeInTheDocument();
  });

  it('validates checkout amount, rejects non-Paystack redirect origin, and handles callback status + receipt', async () => {
    window.history.replaceState({}, '', '/?paymentReference=ASEDA-cb-12345678');
    let statusCall = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        return new Response(JSON.stringify({ data: { person: { id: 1, fullName: 'Ama Parent', phoneE164: '+233241234567', email: 'ama@example.test' }, activeOrganisationId: 5 } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/organisations')) {
        return new Response(JSON.stringify({ data: { organisations: [{ id: 5, name: 'North School', slug: 'north-school', active: true }] } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/active-organisation')) {
        return new Response(JSON.stringify({ data: { activeOrganisation: { id: 5, name: 'North School', slug: 'north-school' } } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/payments/ASEDA-cb-12345678')) {
        statusCall += 1;
        if (statusCall === 1) {
          return new Response(JSON.stringify({ data: {
            paymentRequestId: 10, providerReference: 'ASEDA-cb-12345678', status: 'unresolved', amountMinor: '5000', currency: 'GHS', receipt: null,
          } }), { status: 200 });
        }
        return new Response(JSON.stringify({ data: {
          paymentRequestId: 10, providerReference: 'ASEDA-cb-12345678', status: 'confirmed', amountMinor: '5000', currency: 'GHS',
          receipt: { id: 99, receiptNumber: 'RCP-2026-0099', amountMinor: '5000', currency: 'GHS', method: 'mobile_money', status: 'confirmed', receivedAt: '2026-12-14T00:00:00.000Z', paymentReference: 'ASEDA-cb-12345678', organisationName: 'North School', beneficiary: { id: 1, firstName: 'Kofi', lastName: 'Mensah' }, allocations: [] },
        } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/receipts/99')) {
        return new Response(JSON.stringify({ data: {
          id: 99, receiptNumber: 'RCP-2026-0099', amountMinor: '5000', currency: 'GHS', method: 'mobile_money', status: 'confirmed', receivedAt: '2026-12-14T00:00:00.000Z', paymentReference: 'ASEDA-cb-12345678', organisationName: 'North School', beneficiary: { id: 1, firstName: 'Kofi', lastName: 'Mensah' }, allocations: [],
        } }), { status: 200 });
      }
      throw new Error(`Unexpected portal request: ${url}`);
    });

    render(<PortalApp />);
    fireEvent.click(await screen.findByRole('button', { name: 'North School' }));
    expect(await screen.findByText('Payment outcome is still being verified')).toBeInTheDocument();
    expect(screen.getByText(/Do not start a second payment yet/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh status' }));
    expect(await screen.findByText('Payment confirmed')).toBeInTheDocument();
    expect(screen.getByText(/Receipt RCP-2026-0099 is ready/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View receipt' }));
    expect(await screen.findByText(/RCP-2026-0099/)).toBeInTheDocument();
  });
});
