'use client';

import { Home, Users, Receipt, CreditCard, ShieldCheck, LogOut } from 'lucide-react';

type SidebarProps = {
  activeView: string;
  onNavigate: (view: string) => void;
  organisationName?: string;
  showPayments?: boolean;
};

export function Sidebar({ activeView, onNavigate, organisationName, showPayments = true }: SidebarProps) {
  const navItems = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'beneficiaries', label: 'Beneficiaries', icon: Users },
    ...(showPayments ? [{ id: 'transactions', label: 'Payments', icon: Receipt }] : []),
    { id: 'credit', label: 'Advance Credit', icon: CreditCard },
    { id: 'access', label: 'Account', icon: ShieldCheck },
  ];

  return (
    <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 overflow-y-auto bg-[var(--surface-container-lowest)] border-r border-[var(--outline-variant)]">
      <div className="flex h-14 items-center px-4 border-b border-[var(--outline-variant)]">
        <span className="text-lg font-bold text-[var(--primary)]">Aseda</span>
        <span className="ml-2 text-xs text-[var(--on-surface-variant)]">Fees</span>
      </div>
      {organisationName && (
        <div className="px-4 py-2.5 border-b border-[var(--outline-variant)]">
          <p className="text-xs font-semibold text-[var(--on-surface-variant)]">Organisation</p>
          <p className="text-sm font-bold text-[var(--on-surface)] truncate">{organisationName}</p>
        </div>
      )}
      <nav className="flex-1 px-2 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-container)] hover:text-[var(--on-surface)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>
      <div className="px-2 py-3 border-t border-[var(--outline-variant)]">
        <button
          type="button"
          onClick={() => onNavigate('logout')}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--on-surface-variant)] hover:bg-[var(--surface-container)] hover:text-[var(--on-surface)] transition"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
