import { useMemo } from 'react';
import { Search, SearchX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface BeneficiaryDirectoryPageProps {
  beneficiaries: Array<{
    beneficiaryId: number;
    firstName: string;
    lastName: string;
    externalReference: string | null;
    organisationId: number;
    organisationName: string;
    accessRoles: string[];
    accessProfile: 'primary_financial' | 'secondary_balance_and_obligations';
    overdueCount: number;
    outstandingByCurrency: Array<{ currency: string; amountMinor: string }>;
    paidByCurrency?: Array<{ currency: string; amountMinor: string }>;
  }>;
  onNavigateToBeneficiary: (beneficiaryId: number) => void;
  search: string;
  setSearch: (value: string) => void;
  filter: 'all' | 'outstanding' | 'settled';
  setFilter: (value: 'all' | 'outstanding' | 'settled') => void;
}

function formatCedi(amountMinor: string, currency: string = 'GHS'): string {
  const units = BigInt(amountMinor);
  const whole = units / 100n;
  const minor = units % 100n;
  const minorStr = minor.toString().padStart(2, '0');
  const wholeStr = whole.toLocaleString('en-GH');
  return `GH₵${wholeStr}.${minorStr}`;
}

function avatarInitials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
}

function beneficiaryMeta(beneficiary: BeneficiaryDirectoryPageProps['beneficiaries'][number]): string {
  return [beneficiary.organisationName, beneficiary.externalReference].filter(Boolean).join(' · ');
}

export function BeneficiaryDirectoryPage({
  beneficiaries,
  onNavigateToBeneficiary,
  search,
  setSearch,
  filter,
  setFilter,
}: BeneficiaryDirectoryPageProps) {
  // Counts follow what is actually listed: first the search, then the filter pills.
  const searched = useMemo(() => {
    const query = search.trim().toLowerCase();
    return beneficiaries.filter((b) =>
      !query ||
      b.firstName.toLowerCase().includes(query) ||
      b.lastName.toLowerCase().includes(query) ||
      String(b.beneficiaryId).includes(query),
    );
  }, [beneficiaries, search]);

  const outstandingMatches = searched.filter((b) => b.outstandingByCurrency.length > 0);
  const settledMatches = searched.filter((b) => b.outstandingByCurrency.length === 0);

  const filtered = filter === 'outstanding' ? outstandingMatches : filter === 'settled' ? settledMatches : searched;

  const shownOutstanding = filtered.filter((b) => b.outstandingByCurrency.length > 0);
  const shownSettled = filtered.filter((b) => b.outstandingByCurrency.length === 0);

  const filterPills = [
    { id: 'all' as const, label: `All (${searched.length})` },
    { id: 'outstanding' as const, label: `Outstanding (${outstandingMatches.length})` },
    { id: 'settled' as const, label: `Settled (${settledMatches.length})` },
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Beneficiaries</h1>
          <p className="mt-1.5 text-sm text-ink-2 sm:text-base">
            Review fee balances for each beneficiary and pay what is due.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
            <input
              id="search-input"
              type="search"
              aria-label="Search beneficiaries"
              placeholder="Search by name or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 w-full rounded-control border border-line-2 bg-surface pl-10 pr-3 text-base text-ink placeholder:text-ink-3 transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>

          <div role="group" aria-label="Filter beneficiaries" className="flex w-full items-center gap-1 rounded-control border border-line bg-surface-2 p-1 sm:w-auto">
            {filterPills.map((pill) => {
              const active = filter === pill.id;
              return (
                <button
                  key={pill.id}
                  data-filter={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(pill.id)}
                  className={`flex-1 whitespace-nowrap rounded-[9px] px-3 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:flex-none ${
                    active ? 'bg-surface text-ink shadow-card' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {shownOutstanding.length > 0 && (
        <section aria-labelledby="needs-payment-heading" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="needs-payment-heading" className="text-base font-semibold tracking-tight text-ink">Needs payment</h2>
            <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
              {shownOutstanding.length}
            </span>
          </div>

          <ul className="grid gap-4 md:grid-cols-2">
            {shownOutstanding.map((beneficiary) => {
              const outstanding = beneficiary.outstandingByCurrency.reduce((acc, cur) => acc + BigInt(cur.amountMinor), 0n);
              const paid = (beneficiary.paidByCurrency ?? []).reduce((acc, cur) => acc + BigInt(cur.amountMinor), 0n);
              const isPartial = paid > 0n;
              return (
                <li key={beneficiary.beneficiaryId} className="min-w-0">
                  <article className="flex h-full flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-card">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-pill bg-brand-soft text-sm font-semibold text-brand-strong" aria-hidden="true">
                          {avatarInitials(beneficiary.firstName, beneficiary.lastName)}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)}
                            className="block max-w-full truncate text-left text-base font-semibold text-ink underline-offset-4 transition-colors hover:text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                          >
                            {beneficiary.firstName} {beneficiary.lastName}
                          </button>
                          <p className="mt-0.5 truncate text-sm text-ink-2">{beneficiaryMeta(beneficiary)}</p>
                        </div>
                      </div>
                      <Badge tone={isPartial ? 'partial' : 'error'}>{isPartial ? 'Partially Paid' : 'Outstanding'}</Badge>
                    </div>

                    <div className="flex items-baseline justify-between gap-3 rounded-control bg-surface-2 px-4 py-3">
                      <span className="text-sm text-ink-2">Balance due</span>
                      <span className="text-xl font-semibold tabular-nums text-ink">{formatCedi(outstanding.toString(), 'GHS')}</span>
                    </div>

                    <Button type="button" onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)} className="mt-auto w-full">
                      Pay
                    </Button>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {shownSettled.length > 0 && (
        <section aria-labelledby="settled-heading" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="settled-heading" className="text-base font-semibold tracking-tight text-ink">Settled</h2>
            <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
              {shownSettled.length}
            </span>
          </div>

          <ul className="grid gap-4 md:grid-cols-2">
            {shownSettled.map((beneficiary) => (
              <li key={beneficiary.beneficiaryId} className="min-w-0">
                <article className="flex h-full flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-card">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-pill bg-surface-2 text-sm font-semibold text-ink-2" aria-hidden="true">
                        {avatarInitials(beneficiary.firstName, beneficiary.lastName)}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)}
                          className="block max-w-full truncate text-left text-base font-semibold text-ink underline-offset-4 transition-colors hover:text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        >
                          {beneficiary.firstName} {beneficiary.lastName}
                        </button>
                        <p className="mt-0.5 truncate text-sm text-ink-2">{beneficiaryMeta(beneficiary)}</p>
                      </div>
                    </div>
                    <Badge tone="settled">Settled</Badge>
                  </div>

                  <div className="flex items-baseline justify-between gap-3 rounded-control bg-surface-2 px-4 py-3">
                    <span className="text-sm text-ink-2">Balance due</span>
                    <span className="text-xl font-semibold tabular-nums text-ink">GH₵0.00</span>
                  </div>

                  <Button type="button" variant="secondary" onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)} className="mt-auto w-full">
                    View account
                  </Button>
                </article>
              </li>
            ))}
          </ul>
        </section>
      )}

      {filtered.length === 0 && (
        <Card className="flex flex-col items-center gap-1.5 p-10 text-center">
          <SearchX className="h-6 w-6 text-ink-3" aria-hidden="true" />
          <h3 className="text-base font-semibold text-ink">No beneficiaries found</h3>
          <p className="text-sm text-ink-2">Try adjusting your search or filter.</p>
        </Card>
      )}
    </div>
  );
}
