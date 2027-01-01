'use client';

import { ChevronsUpDown, LogOut, School } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { BrandMark } from '@/components/ui/brand-logo';

type TopNavBarProps = {
  person: { phoneE164: string };
  activeOrganisation?: { name: string } | null;
  onSwitchOrganisation: () => void;
  onLogout: () => void;
  activeView: string;
  onNavigate: (view: string) => void;
  canViewPrimaryFinancialData?: boolean;
};

export function TopNavBar({
  activeOrganisation,
  onSwitchOrganisation,
  onLogout,
}: TopNavBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <span className="md:hidden">
          <BrandMark className="h-8 w-8" />
        </span>

        <div className="ml-auto flex min-w-0 items-center gap-2">
          {activeOrganisation && (
            <button
              type="button"
              onClick={onSwitchOrganisation}
              title="Switch organisation"
              className="flex min-w-0 items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <School className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span className="max-w-[10.5rem] truncate sm:max-w-[14rem]">{activeOrganisation.name}</span>
              <ChevronsUpDown className="hidden h-3.5 w-3.5 shrink-0 text-ink-3 sm:block" aria-hidden="true" />
            </button>
          )}
          <ThemeToggle />
          <button
            type="button"
            aria-label="Sign out"
            title="Sign out"
            onClick={onLogout}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-control border border-line bg-surface text-ink-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
