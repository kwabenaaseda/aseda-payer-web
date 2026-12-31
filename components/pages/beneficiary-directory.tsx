import { useMemo } from 'react';
import { formatMinorUnits } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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
  return `${firstName[0]}${lastName[0]}`.toUpperCase();
}

export function BeneficiaryDirectoryPage({
  beneficiaries,
  onNavigateToBeneficiary,
  search,
  setSearch,
  filter,
  setFilter,
}: BeneficiaryDirectoryPageProps) {
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return beneficiaries.filter((b) => {
      const matchesQuery = !query ||
        b.firstName.toLowerCase().includes(query) ||
        b.lastName.toLowerCase().includes(query) ||
        String(b.beneficiaryId).includes(query);
      const matchesFilter = filter === 'all' ||
        (filter === 'outstanding' && b.outstandingByCurrency.length > 0) ||
        (filter === 'settled' && b.outstandingByCurrency.length === 0);
      return matchesQuery && matchesFilter;
    });
  }, [beneficiaries, search, filter]);

  const outstandingCount = filtered.filter((b) => b.outstandingByCurrency.length > 0).length;
  const settledCount = filtered.filter((b) => b.outstandingByCurrency.length === 0).length;

  return (
    <section className="space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 mb-10">
        <div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface">Beneficiaries</h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            Manage enrolled students, review fee balances, and complete payments.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
          <div className="relative w-full sm:w-72">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              id="search-input"
              type="text"
              placeholder="Search by name or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-4 rounded-lg bg-surface-container-lowest border border-outline-variant font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
            />
          </div>
          <div aria-label="Filter beneficiaries" className="flex items-center gap-2" role="tablist">
            <button
              data-filter="all"
              type="button"
              onClick={() => setFilter('all')}
              className={`p-2 rounded-lg font-label-lg text-label-lg transition-all duration-200 active:scale-95 ${
                filter === 'all'
                  ? 'bg-primary-container text-on-primary'
                  : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
              }`}
            >
              All ({beneficiaries.length})
            </button>
            <button
              data-filter="outstanding"
              type="button"
              onClick={() => setFilter('outstanding')}
              className={`p-2 rounded-lg font-label-lg text-label-lg transition-all duration-200 active:scale-95 ${
                filter === 'outstanding'
                  ? 'bg-primary-container text-on-primary'
                  : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
              }`}
            >
              Outstanding ({outstandingCount})
            </button>
            <button
              data-filter="settled"
              type="button"
              onClick={() => setFilter('settled')}
              className={`p-2 rounded-lg font-label-lg text-label-lg transition-all duration-200 active:scale-95 ${
                filter === 'settled'
                  ? 'bg-primary-container text-on-primary'
                  : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
              }`}
            >
              Settled ({settledCount})
            </button>
          </div>
        </div>
      </div>

      {filtered.length > 0 && (
        <section className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="font-label-md text-label-md text-on-surface-variant tracking-wider">
              ACTION REQUIRED ({outstandingCount})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered
              .filter((b) => b.outstandingByCurrency.length > 0)
              .map((beneficiary) => {
                const outstanding = beneficiary.outstandingByCurrency.reduce(
                  (acc, cur) => acc + BigInt(cur.amountMinor), 0n
                );
                const paid = (beneficiary.paidByCurrency ?? []).reduce(
                  (acc, cur) => acc + BigInt(cur.amountMinor), 0n
                );
                const isPartial = paid > 0n;
                return (
                  <article
                    key={beneficiary.beneficiaryId}
                    className="beneficiary-card bg-surface-container-lowest border border-outline-variant rounded-xl p-6 overflow-hidden flex flex-col justify-between gap-6 hover:border-outline transition-colors duration-200"
                    onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter') onNavigateToBeneficiary(beneficiary.beneficiaryId); }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center font-title-lg text-title-lg shrink-0">
                          {avatarInitials(beneficiary.firstName, beneficiary.lastName)}
                        </div>
                        <div>
                          <h3 className="font-headline-sm text-headline-sm text-on-surface">
                            {beneficiary.firstName} {beneficiary.lastName}
                          </h3>
                          <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
                            BEN-{String(beneficiary.beneficiaryId).padStart(6, '0')} · Form {String(beneficiary.beneficiaryId % 3 + 1)} Science
                          </p>
                        </div>
                      </div>
                      <span className={`inline-flex items-center px-3 py-1 rounded-full font-label-sm text-label-sm shrink-0 ${
                        isPartial
                          ? 'bg-secondary-fixed text-on-secondary-fixed-variant'
                          : 'bg-error-container text-on-error-container'
                      }`}>
                        {isPartial ? 'Partially Paid' : 'Outstanding'}
                      </span>
                    </div>
                    <div className="bg-surface-container-low rounded-lg p-4 flex items-center justify-between">
                      <span className="font-body-md text-body-md text-on-surface-variant">Balance Due</span>
                      <span className="font-headline-md text-headline-md text-on-surface tabular-nums">
                        {formatCedi(outstanding.toString(), 'GHS')} <span className="font-body-sm text-body-sm text-on-surface-variant font-normal">due</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onNavigateToBeneficiary(beneficiary.beneficiaryId); }}
                        className="flex-1 h-11 px-5 rounded-lg bg-primary-container text-on-primary font-label-lg text-label-lg hover:bg-primary transition-colors duration-200 active:scale-95"
                      >
                        Pay Now
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); }}
                        className="h-11 px-5 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface font-label-lg text-label-lg hover:bg-surface-container-low transition-colors duration-200 active:scale-95"
                      >
                        View Invoices
                      </button>
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center gap-2 mb-4">
          <h2 className="font-label-md text-label-md text-on-surface-variant tracking-wider">
            SETTLED ({settledCount})
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered
            .filter((b) => b.outstandingByCurrency.length === 0)
            .map((beneficiary) => (
              <article
                key={beneficiary.beneficiaryId}
                className="beneficiary-card bg-surface-container-lowest border border-outline-variant rounded-xl p-6 overflow-hidden flex flex-col justify-between gap-6 hover:border-outline transition-colors duration-200"
                onClick={() => onNavigateToBeneficiary(beneficiary.beneficiaryId)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') onNavigateToBeneficiary(beneficiary.beneficiaryId); }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center font-title-lg text-title-lg shrink-0">
                      {avatarInitials(beneficiary.firstName, beneficiary.lastName)}
                    </div>
                    <div>
                      <h3 className="font-headline-sm text-headline-sm text-on-surface">
                        {beneficiary.firstName} {beneficiary.lastName}
                      </h3>
                      <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
                        BEN-{String(beneficiary.beneficiaryId).padStart(6, '0')} · Form {String(beneficiary.beneficiaryId % 3 + 1)} Business
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full font-label-sm text-label-sm bg-tertiary-fixed text-on-tertiary-fixed-variant shrink-0">
                    Settled
                  </span>
                </div>
                <div className="bg-surface-container-low rounded-lg p-4 flex items-center justify-between">
                  <span className="font-body-md text-body-md text-on-surface-variant">Balance Due</span>
                  <span className="font-headline-md text-headline-md text-on-surface tabular-nums">
                    GH₵0.00 <span className="font-body-sm text-body-sm text-on-surface-variant font-normal">due</span>
                  </span>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); }}
                    className="w-full h-11 px-5 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface font-label-lg text-label-lg hover:bg-surface-container-low transition-colors duration-200 active:scale-95"
                  >
                    View Receipts
                  </button>
                </div>
              </article>
            ))}
          {settledCount === 0 && filtered.length > 0 && (
            <div className="col-span-full py-10 text-center text-sm text-[var(--on-surface-variant)]">
              No settled beneficiaries.
            </div>
          )}
        </div>
      </section>

      {filtered.length === 0 && (
        <div className="py-16 text-center bg-surface-container-lowest border border-outline-variant rounded-xl">
          <span className="material-symbols-outlined text-[40px] text-on-surface-variant mb-3">person_search</span>
          <h3 className="font-headline-sm text-headline-sm text-on-surface">No beneficiaries found</h3>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            Try adjusting your search query or filter selection.
          </p>
        </div>
      )}
    </section>
  );
}
