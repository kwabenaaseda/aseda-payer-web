'use client';

import { Home, Users, Receipt, CreditCard, ShieldCheck, LogOut, Package, ShoppingBag } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';

type SidebarProps = {
  activeView: string;
  onNavigate: (view: string) => void;
  organisationName?: string;
  showPayments?: boolean;
  showPurchasing?: boolean;
};

export function Sidebar({ activeView, onNavigate, organisationName, showPayments = true, showPurchasing = false }: SidebarProps) {
  const navItems = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'beneficiaries', label: 'Beneficiaries', icon: Users },
    ...(showPayments ? [{ id: 'transactions', label: 'Payments', icon: Receipt }] : []),
    { id: 'credit', label: 'Advance Credit', icon: CreditCard },
    ...(showPurchasing ? [{ id: 'shop', label: 'Shop', icon: ShoppingBag }] : []),
    ...(showPurchasing ? [{ id: 'purchases', label: 'Purchases', icon: Package }] : []),
    { id: 'access', label: 'Account', icon: ShieldCheck },
  ];

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface md:flex">
      <div className="flex h-[72px] shrink-0 items-center px-5">
        <BrandLogo className="h-9 w-auto" />
      </div>

      {organisationName && (
        <div className="mx-3 mb-2 rounded-control border border-line bg-surface-2 px-3.5 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">Organisation</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-ink">{organisationName}</p>
        </div>
      )}

      <nav aria-label="Portal sections" className="flex-1 overflow-y-auto px-3 py-3">
        <ul className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                  className={`flex w-full items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                    active
                      ? 'bg-brand-soft text-brand-strong'
                      : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-line px-3 py-3">
        <button
          type="button"
          onClick={() => onNavigate('logout')}
          className="flex w-full items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
