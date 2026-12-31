'use client';

import { LogOut, School } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme-toggle';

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
  person,
  activeOrganisation,
  onSwitchOrganisation,
  onLogout,
  activeView,
  onNavigate,
  canViewPrimaryFinancialData,
}: TopNavBarProps) {
  const navItems = [
    { id: 'overview', label: 'Overview' },
    { id: 'directory', label: 'Beneficiaries' },
    ...(canViewPrimaryFinancialData ? [{ id: 'transactions', label: 'Transactions' }] : []),
    ...(canViewPrimaryFinancialData ? [{ id: 'access', label: 'Access' }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 w-full border-b border-[var(--outline-variant)] bg-[var(--surface-container-lowest)]">
      <div className="flex justify-between items-center w-full max-w-7xl mx-auto px-8 h-16">
        <div className="flex items-center gap-10">
          <span className="text-[18px] font-semibold text-[var(--primary)] tracking-tight">Aseda</span>
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`text-on-surface-variant font-label-md text-label-md pb-1 hover:text-on-surface transition-colors duration-200 border-b-2 pb-1 ${
                    active
                      ? 'border-[var(--primary)] text-[var(--primary)]'
                      : 'border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          {activeOrganisation && (
            <button
              type="button"
              onClick={onSwitchOrganisation}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface-container-low)] hover:bg-[var(--surface-container)] text-[var(--on-surface)] text-sm font-medium transition-colors active:scale-95"
            >
              <School className="w-4 h-4 text-[var(--primary)]" />
              <span>{activeOrganisation.name}</span>
            </button>
          )}
          <button type="button" onClick={onLogout} className="rounded-lg p-2 text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] hover:bg-[var(--surface-container-low)] transition-colors active:scale-95">
            <LogOut className="w-5 h-5" />
          </button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
