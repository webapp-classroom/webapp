import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Boxes,
  ChefHat,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  ShoppingBag,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import type { AuthMode } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { KdsView } from './components/KdsView';
import { LandingPage } from './components/LandingPage';
import { MenuManagementView } from './components/MenuManagementView';
import { OrdersBillingView } from './components/OrdersBillingView';
import { PosView } from './components/PosView';
import { ReceiptModal } from './components/ReceiptModal';
import { ReportsView } from './components/ReportsView';
import { StaffSettingsView } from './components/StaffSettingsView';
import { PosProvider, usePos } from './context/PosContext';
import type { UserRole } from './types/pos';
import {
  ROLE_ALLOWED_TABS,
  ROLE_DEFAULT_TAB,
  ROLE_LABELS,
} from './utils/format';
import type { NavTab } from './utils/format';

interface NavItem {
  id: NavTab;
  label: string;
  Icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'pos', label: 'POS Terminal', Icon: ShoppingBag },
  { id: 'kds', label: 'Kitchen Display', Icon: ChefHat },
  { id: 'orders', label: 'Orders & Billing', Icon: ReceiptText },
  { id: 'menu', label: 'Menu Items', Icon: UtensilsCrossed },
  { id: 'inventory', label: 'Inventory', Icon: Boxes },
  { id: 'reports', label: 'Reports & Profit', Icon: BarChart3 },
  { id: 'staff', label: 'Staff & Settings', Icon: Users },
];

function PosShell() {
  const {
    authUser,
    authBusy,
    logout,
    db,
    loading,
    error,
    reloadWorkspace,
    activeStaff,
    activeRole,
    switchStaff,
    switchRoleQuick,
    notify,
  } = usePos();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');

  const allowedTabs = useMemo(
    () => ROLE_ALLOWED_TABS[activeRole],
    [activeRole]
  );

  useEffect(() => {
    if (!allowedTabs.includes(activeTab)) {
      setActiveTab(ROLE_DEFAULT_TAB[activeRole]);
    }
  }, [activeRole, allowedTabs, activeTab]);

  const counts = useMemo(() => {
    if (!db) return { kds: 0, unpaid: 0, lowStock: 0 };
    const branchOrders = db.orders.filter(
      (o) => o.branchId === db.settings.activeBranchId
    );
    return {
      kds: branchOrders.filter((o) => o.kitchenStatus !== 'completed').length,
      unpaid: branchOrders.filter((o) => o.paymentStatus === 'unpaid').length,
      lowStock: db.inventory.filter((i) => i.quantity <= i.minThreshold).length,
    };
  }, [db]);

  if (loading && !db) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <div className="hidden w-64 border-r border-slate-200 bg-white p-5 lg:block">
          <div className="h-6 w-36 animate-pulse rounded bg-slate-200" />
          <div className="mt-8 space-y-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-9 w-full animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        </div>
        <div className="flex-1 p-6">
          <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error && !db) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center">
          <h1 className="text-base font-semibold text-slate-900">
            Unable to load POS workspace
          </h1>
          <p className="mt-2 text-xs text-slate-500">{error}</p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => reloadWorkspace()}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!db) return null;

  const activeBranch =
    db.branches.find((b) => b.id === db.settings.activeBranchId) ||
    db.branches[0];
  const currentTabMeta =
    NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  function handlePinLogin(e: React.FormEvent) {
    e.preventDefault();
    const match = db!.staff.find(
      (s) => s.active && s.pin === pinInput.trim()
    );
    if (!match) {
      notify('Invalid PIN code. Try 1111, 2222, 3333, or 4444.', 'error');
      return;
    }
    switchStaff(match.id);
    notify(`Signed in as ${match.name} (${ROLE_LABELS[match.role]})`);
    setPinInput('');
    setPinModalOpen(false);
  }

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Dastarkhwan POS
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.filter((item) => allowedTabs.includes(item.id)).map(
            (item) => {
              const Icon = item.Icon;
              const isActive = activeTab === item.id;
              const badgeCount =
                item.id === 'kds'
                  ? counts.kds
                  : item.id === 'orders'
                    ? counts.unpaid
                    : item.id === 'inventory'
                      ? counts.lowStock
                      : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-50 text-teal-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-teal-700' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isActive ? 'font-semibold text-teal-800' : 'text-slate-500'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            }
          )}
        </nav>
      </div>

      {/* Staff Profile, PIN Role Switcher & Workspace Sign Out */}
      <div className="border-t border-slate-200 p-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="truncate text-xs font-semibold text-slate-900">
            {activeStaff?.name || authUser?.name || 'Operator'}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-slate-500">
            {ROLE_LABELS[activeRole]}
            {authUser?.email ? ` · ${authUser.email}` : ''}
          </div>

          <div className="mt-3 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              <KeyRound className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              PIN Login / Switch Role
            </button>
            <button
              type="button"
              disabled={authBusy}
              onClick={() => logout()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 h-full w-64 border-r border-slate-200 bg-white">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Workspace Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb left, Role Switch + 1 Primary Action right */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden truncate font-medium text-slate-500 sm:inline">
                {db.settings.restaurantName}
              </span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="hidden truncate text-slate-500 md:inline">
                {activeBranch?.city}
              </span>
              <span className="hidden text-slate-300 md:inline">/</span>
              <h1 className="truncate font-semibold text-slate-900">
                {currentTabMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <label htmlFor="quick-role-select" className="sr-only">
              Demo Role Switcher
            </label>
            <select
              id="quick-role-select"
              value={activeRole}
              onChange={(e) => switchRoleQuick(e.target.value as UserRole)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  Role: {ROLE_LABELS[role]}
                </option>
              ))}
            </select>

            {allowedTabs.includes('pos') && activeTab !== 'pos' && (
              <button
                type="button"
                onClick={() => setActiveTab('pos')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Order
              </button>
            )}
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {activeTab === 'dashboard' && (
            <DashboardView onNavigate={(t) => setActiveTab(t)} />
          )}
          {activeTab === 'pos' && <PosView />}
          {activeTab === 'kds' && <KdsView />}
          {activeTab === 'orders' && <OrdersBillingView />}
          {activeTab === 'menu' && <MenuManagementView />}
          {activeTab === 'inventory' && <InventoryView />}
          {activeTab === 'reports' && <ReportsView />}
          {activeTab === 'staff' && <StaffSettingsView />}
        </main>
      </div>

      {/* Receipt Preview & Print Modal */}
      <ReceiptModal />

      {/* PIN Login / Demo User Switcher Modal */}
      {pinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-login-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="pin-login-title"
                className="text-base font-semibold text-slate-900"
              >
                Staff PIN Sign-In &amp; Demo Switcher
              </h2>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close login modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePinLogin} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="staff-pin-input"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Enter 4-Digit Staff PIN
                </label>
                <div className="flex gap-2">
                  <input
                    id="staff-pin-input"
                    type="password"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="e.g. 1111"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    Sign In
                  </button>
                </div>
              </div>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-medium text-slate-500">
                Quick Demo Accounts (1-Click Switch)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {db.staff
                  .filter((s) => s.active)
                  .map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => {
                        switchStaff(member.id);
                        notify(
                          `Signed in as ${member.name} (${ROLE_LABELS[member.role]})`
                        );
                        setPinModalOpen(false);
                      }}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        activeStaff?.id === member.id
                          ? 'border-teal-600 bg-teal-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        {member.name}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                        <span>{ROLE_LABELS[member.role]}</span>
                        <span className="font-mono">PIN {member.pin}</span>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function ToastStack() {
  const { toasts, dismissToast } = usePos();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-medium shadow-md ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : toast.tone === 'info'
                ? 'border-slate-200 bg-white text-slate-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="rounded p-0.5 opacity-60 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function AppRouter() {
  const { authUser, authChecked } = usePos();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [planHint, setPlanHint] = useState<string | null>(null);

  function openAuth(mode: AuthMode, selectedPlan?: string) {
    setAuthMode(mode);
    setPlanHint(selectedPlan ?? null);
    setAuthModalOpen(true);
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-teal-700" />
          <p className="mt-3 text-xs font-medium text-slate-500">
            Checking session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {authUser ? (
        <PosShell />
      ) : (
        <>
          <LandingPage onOpenAuth={openAuth} />
          <AuthModal
            open={authModalOpen}
            initialMode={authMode}
            planHint={planHint}
            onClose={() => setAuthModalOpen(false)}
          />
        </>
      )}
      <ToastStack />
    </>
  );
}

export default function App() {
  return (
    <PosProvider>
      <AppRouter />
    </PosProvider>
  );
}
