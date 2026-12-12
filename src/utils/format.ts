import type { MenuCategory, PaymentMethod, UserRole } from '../types/pos';

export type NavTab =
  | 'dashboard'
  | 'pos'
  | 'kds'
  | 'orders'
  | 'menu'
  | 'inventory'
  | 'reports'
  | 'staff';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin / Owner',
  cashier: 'Cashier',
  waiter: 'Floor Waiter',
  kitchen: 'Kitchen Staff',
};

export const ROLE_ALLOWED_TABS: Record<UserRole, NavTab[]> = {
  admin: ['dashboard', 'pos', 'kds', 'orders', 'menu', 'inventory', 'reports', 'staff'],
  cashier: ['dashboard', 'pos', 'orders', 'reports'],
  waiter: ['pos', 'kds', 'orders'],
  kitchen: ['kds', 'menu', 'inventory'],
};

export const ROLE_DEFAULT_TAB: Record<UserRole, NavTab> = {
  admin: 'dashboard',
  cashier: 'pos',
  waiter: 'pos',
  kitchen: 'kds',
};

export const MENU_CATEGORIES: MenuCategory[] = [
  'Karahi',
  'Biryani',
  'BBQ',
  'Burgers',
  'Pizza',
  'Drinks',
  'Sides',
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash (PKR)',
  card: 'Debit / Credit Card',
  easypaisa: 'Easypaisa',
  jazzcash: 'JazzCash',
  bank_transfer: 'Bank Transfer / Raast',
};

export function formatPKR(amount: number, symbol = 'Rs.'): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${symbol} ${rounded.toLocaleString('en-PK')}`;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('en-PK', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatElapsedMinutes(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function isSameLocalDay(iso: string, refDate = new Date()): boolean {
  const d = new Date(iso);
  return (
    d.getFullYear() === refDate.getFullYear() &&
    d.getMonth() === refDate.getMonth() &&
    d.getDate() === refDate.getDate()
  );
}

export function isSameLocalMonth(iso: string, refDate = new Date()): boolean {
  const d = new Date(iso);
  return (
    d.getFullYear() === refDate.getFullYear() &&
    d.getMonth() === refDate.getMonth()
  );
}
