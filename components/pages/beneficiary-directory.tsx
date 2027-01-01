import { useMemo } from 'react';
import { ChevronRight, Search, SearchX } from 'lucide-react';
import { formatAmounts, positiveAmounts } from '@/lib/amounts';
import { plural } from '@/lib/amounts';
import type { PortalOverview } from '@/lib/portal-api';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

type DirectoryBeneficiary = PortalOverview['beneficiaries'][number];

interface BeneficiaryDirectoryPageProps {
  beneficiaries: DirectoryBeneficiary[];
  onNavigateToBeneficiary: (beneficiaryId: number) => void;
  search: string;
  setSearch: (value: string) => void;
  filter: 'all' | 'outstanding' | 'settled';
  setFilter: (value: 'all' | 'outstanding' | 'settled') => void;
}

function avatarInitials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
}

function beneficiaryMeta(beneficiary: DirectoryBeneficiary): string {
  return [beneficiary.organisationName, beneficiary.externalReference].filter(Boolean).join(' · ');
}

function hasBalanceDue(beneficiary: DirectoryBeneficiary): boolean {
  return positiveAmounts(beneficiary.outstandingByCurrency).length > 0;
}

export function BeneficiaryDirectoryPage({
  beneficiaries,
  onNavigateToBeneficiary,
  search,
  setSearch,
  filter,
  setFilter,
}: BeneficiaryDirectoryPageProps) {
  const searched = useMemo(() => {
    const query = search.trim().toLowerCase();
    return beneficiaries.filter((b) =>
      !query ||
      b.firstName.toLowerCase().includes(query) ||
      b.lastName.toLowerCase().includes(query) ||
      (b.externalReference ?? '').toLowerCase().includes(query) ||
      String(b.beneficiaryId).includes(query),
    );
  }, [beneficiaries, search]);

  const outstandingMatches = searched.filter(hasBalanceDue);
  const settledMatches = searched.filter((b) => !hasBalanceDue(b));

  const filtered = filter === 'outstanding' ? outstandingMatches : filter === 'settled' ? settledMatches : searched;
  const shownOutstanding = filtered.filter(hasBalanceDue);
  const shownSettled = filtered.filter((b) => !hasBalanceDue(b));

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
            See each beneficiary&apos;s balance and open their fees.
          </p>
        </div>

        {beneficiaries.length > 0 && (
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
        )}
      </header>

      {beneficiaries.length === 0 ? (
        <Card className="p-8 text-center text-sm text-ink-2">No beneficiaries are linked to your account in this organisation.</Card>
      ) : (
        <>
          {shownOutstanding.length > 0 && (
            <section aria-labelledby="needs-payment-heading" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="needs-payment-heading" className="text-base font-semibold tracking-tight text-ink">Balance due</h2>
                <span className="inline-flex items-center rounded-pill border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-2">
                  {shownOutstanding.length}
                </span>
              </div>

              <ul className="grid gap-4 md:grid-cols-2">
                {shownOutstanding.map((beneficiary) => (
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
                        {beneficiary.overdueCount > 0 ? (
                          <Badge tone="error">{`${beneficiary.overdueCount} overdue`}</Badge>
                        ) : (
                          <Badge tone="partial">Outstanding</Badge>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between gap-3 rounded-control bg-surface-2 px-4 py-3">
                        <span className="text-sm text-ink-2">Balance due</span>
                        <span className="text-right text-xl font-semibold tabular-nums text-ink">
                          {formatAmounts(beneficiary.outstandingByCurrency)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)}
                        className="mt-auto inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-control bg-brand-strong px-5 text-sm font-semibold text-on-brand transition-colors duration-150 hover:bg-brand-strong-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                      >
                        Open fees
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </article>
                  </li>
                ))}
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
                        <span className="text-xl font-semibold text-ink">Nothing due</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)}
                        className="mt-auto inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-line-2 bg-surface px-5 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      >
                        View account
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </article>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {filtered.length === 0 && (
            <Card className="flex flex-col items-center gap-1.5 p-10 text-center">
              <SearchX className="h-6 w-6 text-ink-3" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">No beneficiaries found</h2>
              <p className="text-sm text-ink-2">Try a different name or filter.</p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
