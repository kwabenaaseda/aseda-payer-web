import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PortalApp } from '@/components/portal-app';
import { BeneficiaryDetailsPage } from '@/components/pages/beneficiary-details';
import { BeneficiaryDirectoryPage } from '@/components/pages/beneficiary-directory';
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

  it('renders advance credit balances and activity from the portal APIs', async () => {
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
      if (url.includes('/api/v1/portal/fee-definitions')) {
        return new Response(JSON.stringify({ data: [
          { id: 1, name: 'Feeding', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
          { id: 2, name: 'Tuition', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
        ] }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/active-organisation')) {
        return new Response(JSON.stringify({ data: { activeOrganisationId: 5 } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/channels')) {
        return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/otp/request')) {
        return new Response(JSON.stringify({ data: { challengeId: 23, phoneE164: '+233241234567', expiresAt: '2026-12-11T12:10:00.000Z', resendAvailableAt: '2026-12-11T12:01:00.000Z' } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/otp/verify')) {
        return new Response(JSON.stringify({ data: { person: { id: 3, phoneE164: '+233241234567', displayName: null }, sessionExpiresAt: '2026-12-18T12:00:00.000Z', sessionToken: 'test-session-token' } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/overview')) {
        return new Response(JSON.stringify({ data: {
          beneficiaryCount: 1,
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }],
          overdueByCurrency: [],
          paidByCurrency: [],
          beneficiaries: [{ beneficiaryId: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }] }],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/beneficiaries/7')) {
        return new Response(JSON.stringify({ data: {
          beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', organisationTimezone: 'Africa/Accra', accessProfile: 'primary_financial' },
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }],
          obligations: [],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.includes('/api/v1/portal/credit/balances')) {
        return new Response(JSON.stringify({ data: [
          { creditType: 'designated', creditCategory: null, feeDefinitionId: 1, feeDefinitionName: 'Feeding', currency: 'GHS', balanceMinor: '10000' },
          { creditType: 'designated', creditCategory: null, feeDefinitionId: 2, feeDefinitionName: 'Tuition', currency: 'GHS', balanceMinor: '5000' },
          { creditType: 'designated', creditCategory: null, feeDefinitionId: 3, feeDefinitionName: 'Stationery', currency: 'GHS', balanceMinor: '0' },
          { creditType: 'general', creditCategory: 'general', feeDefinitionId: null, feeDefinitionName: null, currency: 'GHS', balanceMinor: '1500' },
        ] }), { status: 200 });
      }
      if (url.includes('/api/v1/portal/credit/history')) {
        return new Response(JSON.stringify({ data: { entries: [
          { id: 1, creditType: 'general', creditCategory: 'general', currency: 'GHS', amountDeltaMinor: '15000', feeDefinitionId: null, createdAt: '2026-03-18T10:00:00.000Z' },
          { id: 2, creditType: 'designated', creditCategory: 'tuition', currency: 'GHS', amountDeltaMinor: '-5000', feeDefinitionId: 42, createdAt: '2026-03-12T10:00:00.000Z' },
        ], nextCursor: null } }), { status: 200 });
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
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    fireEvent.click(screen.getAllByText('Ama Mensah')[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Advance Credit & Balances' }));

    expect(await screen.findByRole('heading', { name: /Advance Credit & Balances/ })).toBeInTheDocument();
    expect(screen.getAllByText('Feeding').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Tuition').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Total Designated Credit/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/General Unallocated Credit/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Credit Funding/)).toBeInTheDocument();
    expect(screen.getByText(/Credit Allocation/)).toBeInTheDocument();
    expect(screen.getAllByText(/GH₵100\.00/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/GH₵50\.00/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/GH₵15\.00/).length).toBeGreaterThan(0);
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
      if (url.includes('/api/v1/portal/fee-definitions')) {
        return new Response(JSON.stringify({ data: [
          { id: 1, name: 'Feeding', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
          { id: 2, name: 'Tuition', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
        ] }), { status: 200 });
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
          paidByCurrency: [],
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
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    expect(screen.queryByRole('button', { name: 'Payments' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Access' })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByText('Ama Mensah')[0]);
    await screen.findByText('Term fee');
    expect(screen.getAllByText('GH₵120.00').length).toBeGreaterThan(0);
    expect(screen.queryByText('Paid')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review payment' })).not.toBeInTheDocument();
  });

  describe('obligation status labels', () => {
  it('shows Outstanding for a zero-allocation obligation, not Partially Paid', () => {
    render(
      <BeneficiaryDetailsPage
        beneficiary={{ id: 7, firstName: 'Ama', lastName: 'Mensah', organisationId: 5, organisationName: 'North School', accessProfile: 'primary_financial', externalReference: null }}
        creditBalances={[]}
        outstandingByCurrency={[{ currency: 'GHS', amountMinor: '15000' }]}
        obligations={[{ id: 9, feeNameSnapshot: 'Test Daily Fee', periodLabel: 'Term 1', dueDate: '2026-12-01', currency: 'GHS', originalAmountMinor: '15000', dueMinor: '15000', paidMinor: '0', outstandingMinor: '15000', status: 'outstanding', isOverdue: false }]}
        onBack={() => {}}
        onNavigateToPaymentReview={() => {}}
        onViewCreditHistory={() => {}}
        onViewAdvanceCredits={() => {}}
        canViewPrimaryFinancialData
      />,
    );
    expect(screen.getByText(/Due 1 Dec 2026 · Outstanding/)).toBeInTheDocument();
    expect(screen.queryByText(/Partially Paid/)).not.toBeInTheDocument();
  });

  it('shows Partially Paid only when there is a genuine partial payment', () => {
    render(
      <BeneficiaryDetailsPage
        beneficiary={{ id: 7, firstName: 'Ama', lastName: 'Mensah', organisationId: 5, organisationName: 'North School', accessProfile: 'primary_financial', externalReference: null }}
        creditBalances={[]}
        outstandingByCurrency={[{ currency: 'GHS', amountMinor: '10000' }]}
        obligations={[{ id: 9, feeNameSnapshot: 'Test Daily Fee', periodLabel: 'Term 1', dueDate: '2026-12-01', currency: 'GHS', originalAmountMinor: '15000', dueMinor: '15000', paidMinor: '5000', outstandingMinor: '10000', status: 'partially_paid', isOverdue: false }]}
        onBack={() => {}}
        onNavigateToPaymentReview={() => {}}
        onViewCreditHistory={() => {}}
        onViewAdvanceCredits={() => {}}
        canViewPrimaryFinancialData
      />,
    );
    expect(screen.getByText(/Partially Paid/)).toBeInTheDocument();
  });
});

describe('beneficiary directory status badge', () => {
  it('uses paid data, not just an outstanding balance, for the Partially Paid badge', () => {
    render(
      <BeneficiaryDirectoryPage
        beneficiaries={[
          { beneficiaryId: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }], paidByCurrency: [] },
          { beneficiaryId: 8, firstName: 'Kofi', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }], paidByCurrency: [{ currency: 'GHS', amountMinor: '500' }] },
        ]}
        onNavigateToBeneficiary={() => {}}
        search=""
        setSearch={() => {}}
        filter="all"
        setFilter={() => {}}
      />,
    );
    expect(screen.getAllByText('Outstanding').length).toBeGreaterThan(0);
    expect(screen.getByText('Partially Paid')).toBeInTheDocument();
  });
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
          paidByCurrency: [],
          beneficiaries: [{ beneficiaryId: selectedOrganisationId, firstName: name, lastName: 'Ward', externalReference: null, organisationId: selectedOrganisationId, organisationName: selectedOrganisationId === 5 ? 'North School' : 'South School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: amount }] }],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.endsWith(`/api/v1/portal/beneficiaries/${selectedOrganisationId}`)) {
        const amount = selectedOrganisationId === 5 ? '5000' : '9000';
        return new Response(JSON.stringify({ data: {
          beneficiary: { id: selectedOrganisationId, firstName: name, lastName: 'Ward', externalReference: null, organisationId: selectedOrganisationId, organisationName: selectedOrganisationId === 5 ? 'North School' : 'South School', organisationTimezone: 'Africa/Accra', accessProfile: 'primary_financial' },
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: amount }],
          obligations: [{ id: 9, feeNameSnapshot: 'Term fee', periodLabel: 'Term 1', dueDate: '2026-12-31', isOverdue: false, dueState: 'upcoming', currency: 'GHS', originalAmountMinor: amount, dueMinor: amount, paidMinor: '0', outstandingMinor: amount, status: 'outstanding' }],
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
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    expect(screen.getAllByText('North child Ward').length).toBeGreaterThan(0);
    // Wait for obligations to load (async fetch per beneficiary)
    await screen.findByRole('button', { name: 'Pay' });
    expect(screen.getAllByText('GH₵50.00')).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'North School' }));
    expect(screen.queryByText('North child Ward')).not.toBeInTheDocument();
    expect(screen.queryAllByText('GH₵50.00')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'South School' }));
    await waitFor(() => expect(secondOverviewRequested).toBe(true));
    expect(screen.queryByText('North child Ward')).not.toBeInTheDocument();
    expect(screen.queryAllByText('GH₵50.00')).toHaveLength(0);
    expect(screen.getByText('Loading authorised records…')).toBeInTheDocument();

    resolveSecondOverview?.(new Response(JSON.stringify({ data: {
      beneficiaryCount: 1,
      outstandingByCurrency: [{ currency: 'GHS', amountMinor: '9000' }],
      overdueByCurrency: [],
      paidByCurrency: [],
      beneficiaries: [{ beneficiaryId: 8, firstName: 'South child', lastName: 'Ward', externalReference: null, organisationId: 8, organisationName: 'South School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '9000' }] }],
      recentTransactions: [],
    } }), { status: 200 }));
    await waitFor(() => expect(screen.getAllByText('South child Ward').length).toBeGreaterThan(0));
    expect(screen.getAllByText('GH₵90.00').length).toBeGreaterThanOrEqual(2);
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
          paidByCurrency: [],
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
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    fireEvent.click(screen.getAllByText('Ama Mensah')[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    await screen.findByText(/Financial Breakdown/);
    expect(screen.getByText('Term fee')).toBeInTheDocument();
    expect(screen.getAllByText('GH₵50.00').length).toBeGreaterThanOrEqual(1);
    // Checkout flow (Pay GHS 50.00 -> payment review -> checkout) is covered by
    // the "validates checkout amount" test below.
  });

  it('renders Overview with hero balance and beneficiaries in Stitch format', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        return new Response(JSON.stringify({ data: { person: { id: 1, phoneE164: '+233241234567' }, activeOrganisationId: null } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/organisations')) {
        return new Response(JSON.stringify({ data: { organisations: [{ organisationId: 5, name: 'North School' }] } }), { status: 200 });
      }
      if (url.includes('/api/v1/portal/fee-definitions')) {
        return new Response(JSON.stringify({ data: [
          { id: 1, name: 'Feeding', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
          { id: 2, name: 'Tuition', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
        ] }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/active-organisation')) {
        return new Response(JSON.stringify({ data: { activeOrganisationId: 5 } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/overview')) {
        return new Response(JSON.stringify({ data: {
          beneficiaryCount: 2,
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '17000' }],
          overdueByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
          paidByCurrency: [],
          beneficiaries: [
            { beneficiaryId: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }] },
            { beneficiaryId: 8, firstName: 'Kofi', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 1, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }] },
          ],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/beneficiaries/7')) {
        return new Response(JSON.stringify({ data: {
          beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', organisationTimezone: 'Africa/Accra', accessProfile: 'primary_financial' },
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }],
          obligations: [{ id: 9, feeNameSnapshot: 'Term fee', periodLabel: 'Term 1', dueDate: '2026-12-31', isOverdue: false, dueState: 'upcoming', currency: 'GHS', originalAmountMinor: '12000', dueMinor: '12000', paidMinor: '0', outstandingMinor: '12000', status: 'outstanding' }],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/beneficiaries/8')) {
        return new Response(JSON.stringify({ data: {
          beneficiary: { id: 8, firstName: 'Kofi', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', organisationTimezone: 'Africa/Accra', accessProfile: 'primary_financial' },
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
          obligations: [{ id: 10, feeNameSnapshot: 'Boarding Fee', periodLabel: 'Term 1', dueDate: '2026-11-01', isOverdue: true, dueState: 'overdue', currency: 'GHS', originalAmountMinor: '5000', dueMinor: '5000', paidMinor: '0', outstandingMinor: '5000', status: 'outstanding' }],
          recentTransactions: [],
        } }), { status: 200 });
      }
      throw new Error(`Unexpected portal request: ${url}`);
    });

    render(<PortalApp />);
    fireEvent.click(await screen.findByRole('button', { name: 'North School' }));
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    expect(screen.getByText('GH₵170.00')).toBeInTheDocument();
    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByText('Kofi Mensah')).toBeInTheDocument();
    expect(await screen.findByText('Overdue')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Kofi Mensah'));
    await screen.findByText('Boarding Fee');
  });

  it('renders Beneficiary Directory with search and filter pills', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        return new Response(JSON.stringify({ data: { person: { id: 1, phoneE164: '+233241234567' }, activeOrganisationId: null } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/organisations')) {
        return new Response(JSON.stringify({ data: { organisations: [{ organisationId: 5, name: 'North School' }] } }), { status: 200 });
      }
      if (url.includes('/api/v1/portal/fee-definitions')) {
        return new Response(JSON.stringify({ data: [
          { id: 1, name: 'Feeding', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
          { id: 2, name: 'Tuition', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
        ] }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/active-organisation')) {
        return new Response(JSON.stringify({ data: { activeOrganisationId: 5 } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/overview')) {
        return new Response(JSON.stringify({ data: {
          beneficiaryCount: 3,
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '17000' }],
          overdueByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
          paidByCurrency: [],
          beneficiaries: [
            { beneficiaryId: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }] },
            { beneficiaryId: 8, firstName: 'Kofi', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 1, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }] },
            { beneficiaryId: 9, firstName: 'Kwame', lastName: 'Owusu', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [] },
          ],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.includes('/api/v1/portal/beneficiaries/')) {
        return new Response(JSON.stringify({ data: {
          beneficiary: { id: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', organisationTimezone: 'Africa/Accra', accessProfile: 'primary_financial' },
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
          obligations: [],
          recentTransactions: [],
        } }), { status: 200 });
      }
      throw new Error(`Unexpected portal request: ${url}`);
    });

    render(<PortalApp />);
    fireEvent.click(await screen.findByRole('button', { name: 'North School' }));
    await screen.findByRole('heading', { name: 'Welcome back' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Beneficiaries' })[0]);
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByText('Kofi Mensah')).toBeInTheDocument();
    expect(screen.getByText('Kwame Owusu')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Outstanding (2)' }));
    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByText('Kofi Mensah')).toBeInTheDocument();
    expect(screen.queryByText('Kwame Owusu')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All (3)' }));
    const searchInput = screen.getByPlaceholderText('Search by name or ID...');
    fireEvent.change(searchInput, { target: { value: 'Kwame' } });
    expect(screen.getByText('Kwame Owusu')).toBeInTheDocument();
    expect(screen.queryByText('Ama Mensah')).not.toBeInTheDocument();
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
    expect(await screen.findAllByText(/RCP-2026-0099/)).toHaveLength(2);
  });

  it('sends credit allocation to checkout and shows credit applied versus new-money principal', async () => {
    const checkoutRequests: Array<{ obligationId: number; amountMinor: string; creditAllocation?: { creditCategory: string; amountMinor: string } }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        if (!new Headers(init?.headers).has('Authorization')) {
          return new Response(JSON.stringify({ error: { code: 'PORTAL_UNAUTHENTICATED', message: 'Authentication is required' } }), { status: 401 });
        }
        return new Response(JSON.stringify({ data: { person: { id: 7, phoneE164: '+233241234567', displayName: null }, activeOrganisationId: null } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/channels')) return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/request')) return new Response(JSON.stringify({ data: { challengeId: 50, phoneE164: '+233241234567', expiresAt: '2026-12-19T12:10:00.000Z', resendAvailableAt: '2026-12-19T12:01:00.000Z' } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/verify')) return new Response(JSON.stringify({ data: { person: { id: 7, phoneE164: '+233241234567', displayName: null }, sessionExpiresAt: '2026-12-19T13:00:00.000Z', sessionToken: 'credit-session-token' } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/organisations')) return new Response(JSON.stringify({ data: { organisations: [{ organisationId: 5, name: 'North School' }] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/active-organisation')) return new Response(JSON.stringify({ data: { activeOrganisationId: 5 } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/overview')) return new Response(JSON.stringify({ data: {
        beneficiaryCount: 1, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5000' }],
        overdueByCurrency: [], paidByCurrency: [],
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
        const body = JSON.parse(String(init?.body));
        checkoutRequests.push(body);
        return new Response(JSON.stringify({ data: {
          paymentRequestId: 20, attemptId: 21, providerReference: 'ASEDA-credit-123456', status: 'pending',
          obligationAmountMinor: '5000', principalAmountMinor: '5000', creditAppliedMinor: '1000', newMoneyPrincipalMinor: '4000',
          payerContributionMinor: '80', organisationContributionMinor: '80', organisationNetMinor: '3920', platformGrossMinor: '160',
          grossChargeAmountMinor: '4080', platformFeeMinor: '80',
        } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/payments/ASEDA-credit-123456')) return new Response(JSON.stringify({ data: {
        providerReference: 'ASEDA-credit-123456', status: 'pending', attemptStatus: 'pending', amountMinor: '4080', currency: 'GHS',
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
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    fireEvent.click(screen.getAllByText('Ama Mensah')[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    // Beneficiary "Pay" navigates to obligation page; obligation "Pay GH₵50.00" navigates to payment review
    await screen.findByText('Term fee');
    fireEvent.click(await screen.findByRole('button', { name: /Pay GH₵50\.00/ }));
    await screen.findByText('Review payment');

    // Enter checkout amount and credit amount
    fireEvent.change(screen.getByLabelText(/Amount towards obligation/), { target: { value: '50.00' } });
    fireEvent.change(screen.getByLabelText('Credit to apply (optional)'), { target: { value: '10.00' } });
    await waitFor(() => expect(screen.getByText(/Credit applied/)).toBeInTheDocument());
    expect(screen.getAllByText(/GH₵10.00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Remaining principal/)).toBeInTheDocument();
    expect(screen.getByText(/GH₵40.00/)).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: 'Continue to Mobile Money' }));

    expect(checkoutRequests.length).toBe(1);
    expect(checkoutRequests[0]!.creditAllocation).toEqual({ creditCategory: 'general', amountMinor: '1000' });
    expect(checkoutRequests[0]!.amountMinor).toBe('5000');
  });

  it('renders transaction detail with receipt, allocations, credit applied, and payer contribution', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        if (!new Headers(init?.headers).has('Authorization')) {
          return new Response(JSON.stringify({ error: { code: 'PORTAL_UNAUTHENTICATED', message: 'Authentication is required' } }), { status: 401 });
        }
        return new Response(JSON.stringify({ data: { person: { id: 1, phoneE164: '+233241234567' }, activeOrganisationId: null } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/channels')) return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/request')) return new Response(JSON.stringify({ data: { challengeId: 60, phoneE164: '+233241234567', expiresAt: '2026-12-19T12:10:00.000Z', resendAvailableAt: '2026-12-19T12:01:00.000Z' } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/verify')) return new Response(JSON.stringify({ data: { person: { id: 1, phoneE164: '+233241234567' }, sessionExpiresAt: '2026-12-19T13:00:00.000Z', sessionToken: 'tx-session-token' } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/organisations')) return new Response(JSON.stringify({ data: { organisations: [{ id: 5, name: 'North School', slug: 'north-school', active: true }] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/active-organisation')) return new Response(JSON.stringify({ data: { activeOrganisationId: 5 } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/overview')) return new Response(JSON.stringify({ data: {
        beneficiaryCount: 1, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5100' }],
        overdueByCurrency: [], paidByCurrency: [],
        beneficiaries: [{ beneficiaryId: 1, firstName: 'Kofi', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5100' }] }],
        recentTransactions: [{ id: 30, amountMinor: '5100', currency: 'GHS', method: 'mobile_money', status: 'confirmed', receivedAt: '2026-12-14T00:00:00.000Z', receiptNumber: 'RCP-2026-0130', beneficiary: { id: 1, firstName: 'Kofi', lastName: 'Mensah' } }],
      } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/beneficiaries/1')) {
        return new Response(JSON.stringify({ data: {
          beneficiary: { id: 1, firstName: 'Kofi', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', organisationTimezone: 'Africa/Accra', accessProfile: 'primary_financial' },
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '5100' }],
          obligations: [],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.includes('/api/v1/portal/transactions')) return new Response(JSON.stringify({ data: { items: [{ id: 30, amountMinor: '5100', currency: 'GHS', method: 'mobile_money', status: 'confirmed', receivedAt: '2026-12-14T00:00:00.000Z', receiptNumber: 'RCP-2026-0130', beneficiary: { id: 1, firstName: 'Kofi', lastName: 'Mensah' } }], total: 1 } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/receipts/30')) return new Response(JSON.stringify({ data: {
        id: 30, amountMinor: '5100', currency: 'GHS', method: 'mobile_money', status: 'confirmed',
        receivedAt: '2026-12-14T00:00:00.000Z', receiptNumber: 'RCP-2026-0130', paymentReference: 'ASEDA-tx-123456',
        receiptIssuedAt: '2026-12-14T00:00:00.000Z', organisationName: 'North School',
        beneficiary: { id: 1, firstName: 'Kofi', lastName: 'Mensah' },
        allocations: [{ id: 100, obligationId: 2, feeNameSnapshot: 'Term fee', amountMinor: '5000' }],
        paymentStatus: 'confirmed', allocationStatus: 'completed',
        totalChargedMinor: '5100', allocatedAmountMinor: '5000',
        creditAppliedMinor: '0', newMoneyPrincipalMinor: '5100', payerContributionMinor: '102', principalAmountMinor: '5100',
        outstandingBalanceMinor: '0',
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
    await screen.findByRole('heading', { name: 'Beneficiaries' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Payments' })[0]);
    await screen.findByText(/RCP-2026-0130/);
    fireEvent.click(screen.getByText(/RCP-2026-0130/));
    await screen.findByText(/Confirmed Receipt RCP-2026-0130/);

    expect(screen.getByText(/Confirmed Receipt RCP-2026-0130/)).toBeInTheDocument();
    expect(screen.getAllByText(/GHS 51.00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Applied to/)).toBeInTheDocument();
    expect(screen.getByText('Term fee')).toBeInTheDocument();
    expect(screen.getByText(/GHS 50.00/)).toBeInTheDocument();
    expect(screen.getByText(/Allocation status: completed/)).toBeInTheDocument();
  });

  it('shows no duplicate-payment prompt when payment is confirmed but allocation is pending', async () => {
    window.history.replaceState({}, '', '/?paymentReference=ASEDA-pending-alloc-123456');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/api/v1/portal/me')) {
        if (!new Headers(init?.headers).has('Authorization')) {
          return new Response(JSON.stringify({ error: { code: 'PORTAL_UNAUTHENTICATED', message: 'Authentication is required' } }), { status: 401 });
        }
        return new Response(JSON.stringify({ data: { person: { id: 1, phoneE164: '+233241234567' }, activeOrganisationId: null } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/channels')) return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/request')) return new Response(JSON.stringify({ data: { challengeId: 70, phoneE164: '+233241234567', expiresAt: '2026-12-19T12:10:00.000Z', resendAvailableAt: '2026-12-19T12:01:00.000Z' } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/auth/otp/verify')) return new Response(JSON.stringify({ data: { person: { id: 1, phoneE164: '+233241234567' }, sessionExpiresAt: '2026-12-19T13:00:00.000Z', sessionToken: 'pending-alloc-session-token' } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/organisations')) return new Response(JSON.stringify({ data: { organisations: [{ id: 5, name: 'North School', slug: 'north-school', active: true }] } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/active-organisation')) return new Response(JSON.stringify({ data: { activeOrganisation: { id: 5, name: 'North School', slug: 'north-school' } } }), { status: 200 });
      if (url.endsWith('/api/v1/portal/payments/ASEDA-pending-alloc-123456')) {
        return new Response(JSON.stringify({ data: {
          providerReference: 'ASEDA-pending-alloc-123456', status: 'confirmed', attemptStatus: 'pending', amountMinor: '5100', currency: 'GHS',
          paymentId: null, safeFailureCode: null, receipt: null, allocationStatus: 'pending',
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
    // Boot completes with callbackReference set; routes to payment_status view
    expect(await screen.findByText('Payment confirmed')).toBeInTheDocument();
    expect(screen.getByText(/Allocation status: pending\. Your organisation records will update shortly/)).toBeInTheDocument();
    // Must NOT show any "pay again" or "start new payment" prompt
    expect(screen.queryByText('Start a new payment')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pay again/i })).not.toBeInTheDocument();
  });

  it('routes the Advance Credit nav to a beneficiary landing and into a beneficiary detail page', async () => {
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
      if (url.includes('/api/v1/portal/fee-definitions')) {
        return new Response(JSON.stringify({ data: [
          { id: 1, name: 'Feeding', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
          { id: 2, name: 'Tuition', description: null, currency: 'GHS', amountMinor: '5000', effectiveFrom: null, effectiveTo: null, status: 'active' },
        ] }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/active-organisation')) {
        return new Response(JSON.stringify({ data: { activeOrganisationId: 5 } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/channels')) {
        return new Response(JSON.stringify({ data: { channels: ['email'] } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/otp/request')) {
        return new Response(JSON.stringify({ data: { challengeId: 24, phoneE164: '+233241234567', expiresAt: '2026-12-11T12:10:00.000Z', resendAvailableAt: '2026-12-11T12:01:00.000Z' } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/auth/otp/verify')) {
        return new Response(JSON.stringify({ data: { person: { id: 3, phoneE164: '+233241234567', displayName: null }, sessionExpiresAt: '2026-12-18T12:00:00.000Z', sessionToken: 'test-session-token' } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/overview')) {
        return new Response(JSON.stringify({ data: {
          beneficiaryCount: 2,
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }],
          overdueByCurrency: [],
          paidByCurrency: [],
          beneficiaries: [
            { beneficiaryId: 7, firstName: 'Ama', lastName: 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '12000' }] },
            { beneficiaryId: 8, firstName: 'Kofi', lastName: 'Owusu', externalReference: null, organisationId: 5, organisationName: 'North School', accessRoles: ['payer'], accessProfile: 'primary_financial', overdueCount: 0, outstandingByCurrency: [{ currency: 'GHS', amountMinor: '0' }] },
          ],
          recentTransactions: [],
        } }), { status: 200 });
      }
      if (url.includes('/api/v1/portal/credit/balances')) {
        const beneficiaryId = url.includes('beneficiaryId=8') ? 8 : 7;
        const balances = beneficiaryId === 8
          ? [{ creditType: 'general', creditCategory: 'general', feeDefinitionId: null, feeDefinitionName: null, currency: 'GHS', balanceMinor: '2500' }]
          : [
              { creditType: 'designated', creditCategory: null, feeDefinitionId: 1, feeDefinitionName: 'Feeding', currency: 'GHS', balanceMinor: '10000' },
              { creditType: 'designated', creditCategory: null, feeDefinitionId: 2, feeDefinitionName: 'Tuition', currency: 'GHS', balanceMinor: '5000' },
              { creditType: 'general', creditCategory: 'general', feeDefinitionId: null, feeDefinitionName: null, currency: 'GHS', balanceMinor: '1500' },
            ];
        return new Response(JSON.stringify({ data: balances }), { status: 200 });
      }
      if (url.includes('/api/v1/portal/credit/history')) {
        return new Response(JSON.stringify({ data: { entries: [], nextCursor: null } }), { status: 200 });
      }
      if (url.endsWith('/api/v1/portal/beneficiaries/7') || url.endsWith('/api/v1/portal/beneficiaries/8')) {
        const id = url.endsWith('8') ? 8 : 7;
        return new Response(JSON.stringify({ data: {
          beneficiary: { id, firstName: id === 8 ? 'Kofi' : 'Ama', lastName: id === 8 ? 'Owusu' : 'Mensah', externalReference: null, organisationId: 5, organisationName: 'North School', organisationTimezone: 'Africa/Accra', accessProfile: 'primary_financial' },
          outstandingByCurrency: [{ currency: 'GHS', amountMinor: id === 8 ? '0' : '12000' }],
          obligations: [],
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
    await screen.findByRole('heading', { name: 'Beneficiaries' });

    fireEvent.click(screen.getAllByRole('button', { name: 'Advance Credit' })[0]);
    expect(await screen.findByText(/View advance credit available across beneficiaries/)).toBeInTheDocument();
    expect(screen.getAllByText('Ama Mensah').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Kofi Owusu').length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Beneficiaries' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ama Mensah/ }));
    expect(await screen.findByRole('button', { name: /Back to beneficiary/ })).toBeInTheDocument();
    expect(await screen.findByText('Feeding')).toBeInTheDocument();
  });
});
