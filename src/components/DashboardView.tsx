import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChefHat,
  Clock,
  Receipt,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import {
  PAYMENT_METHOD_LABELS,
  formatPKR,
  formatTime,
  isSameLocalDay,
} from '../utils/format';
import type { NavTab } from '../utils/format';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { db, setReceiptOrder } = usePos();
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const metrics = useMemo(() => {
    if (!db) return null;
    const today = new Date();
    const activeOrders = db.orders.filter(
      (o) => o.branchId === db.settings.activeBranchId
    );
    const todayOrders = activeOrders.filter((o) =>
      isSameLocalDay(o.createdAt, today)
    );
    const todayRevenue = todayOrders.reduce((acc, o) => acc + o.total, 0);
    const todayPaidRevenue = todayOrders
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((acc, o) => acc + o.total, 0);
    const completedToday = todayOrders.filter(
      (o) => o.kitchenStatus === 'completed'
    ).length;
    const pendingKitchen = activeOrders.filter(
      (o) => o.kitchenStatus !== 'completed'
    );
    const lowStock = db.inventory.filter(
      (i) => i.quantity <= i.minThreshold
    );

    // 7-day chart series
    const days: {
      label: string;
      dateStr: string;
      revenue: number;
      ordersCount: number;
    }[] = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const dayOrders = activeOrders.filter((o) => isSameLocalDay(o.createdAt, d));
      days.push({
        label:
          offset === 0
            ? 'Today'
            : d.toLocaleDateString('en-PK', { weekday: 'short' }),
        dateStr: d.toLocaleDateString('en-PK', {
          day: '2-digit',
          month: 'short',
        }),
        revenue: dayOrders.reduce((s, o) => s + o.total, 0),
        ordersCount: dayOrders.length,
      });
    }
    const maxRevenue = Math.max(...days.map((d) => d.revenue), 1000);

    // Category revenue breakdown
    const categoryTotals = new Map<string, number>();
    for (const order of activeOrders) {
      for (const line of order.items) {
        const menu = db.menu.find((m) => m.id === line.menuItemId);
        const cat = menu?.category ?? 'Other';
        categoryTotals.set(
          cat,
          (categoryTotals.get(cat) ?? 0) + line.price * line.quantity
        );
      }
    }
    const categorySeries = Array.from(categoryTotals.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    const totalCategoryRev = Math.max(
      categorySeries.reduce((s, c) => s + c.amount, 0),
      1
    );

    return {
      todayOrdersCount: todayOrders.length,
      completedToday,
      todayRevenue,
      todayPaidRevenue,
      pendingKitchen,
      lowStock,
      days,
      maxRevenue,
      categorySeries,
      totalCategoryRev,
      recentTransactions: activeOrders.slice(0, 7),
    };
  }, [db]);

  if (!db || !metrics) return null;
  const sym = db.settings.currencySymbol || 'Rs.';

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Today&apos;s Total Sales</span>
            <TrendingUp className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatPKR(metrics.todayRevenue, sym)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Collected {formatPKR(metrics.todayPaidRevenue, sym)} · GST{' '}
            {db.settings.defaultTaxRate}% incl.
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Today&apos;s Orders</span>
            <ShoppingBag className="h-4 w-4 text-slate-500" aria-hidden="true" />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.todayOrdersCount}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.completedToday} completed ·{' '}
            {Math.max(0, metrics.todayOrdersCount - metrics.completedToday)} active
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('kds')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-teal-300"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Kitchen Queue</span>
            <ChefHat className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.pendingKitchen.length}
          </div>
          <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-teal-700">
            <span>Open Kitchen Display</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-amber-300"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Low-Stock Alerts</span>
            <AlertTriangle
              className={`h-4 w-4 ${
                metrics.lowStock.length > 0 ? 'text-red-600' : 'text-emerald-600'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.lowStock.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {metrics.lowStock.length > 0
              ? `${metrics.lowStock
                  .slice(0, 2)
                  .map((i) => i.name.split(' ')[0])
                  .join(', ')} need restock`
              : 'All ingredients healthy'}
          </div>
        </button>
      </div>

      {/* Charts + Alerts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 7-Day Revenue Bar Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                7-Day Revenue Overview
              </h2>
              <p className="text-xs text-slate-500">
                Daily gross sales in PKR across dine-in and takeaway orders
              </p>
            </div>
            {hoveredDayIdx !== null && (
              <div className="text-right font-mono text-xs tabular-nums">
                <span className="font-semibold text-slate-900">
                  {metrics.days[hoveredDayIdx].dateStr}:{' '}
                  {formatPKR(metrics.days[hoveredDayIdx].revenue, sym)}
                </span>
                <span className="ml-2 text-slate-500">
                  ({metrics.days[hoveredDayIdx].ordersCount} orders)
                </span>
              </div>
            )}
          </div>

          <div className="mt-6 grid h-52 grid-cols-7 items-end gap-3 border-b border-slate-100 pb-3">
            {metrics.days.map((day, idx) => {
              const pct = Math.max(
                6,
                Math.round((day.revenue / metrics.maxRevenue) * 100)
              );
              const isToday = idx === metrics.days.length - 1;
              return (
                <div
                  key={day.dateStr}
                  onMouseEnter={() => setHoveredDayIdx(idx)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                  className="group flex h-full flex-col items-center justify-end gap-2"
                >
                  <div className="font-mono text-[11px] font-medium text-slate-500 opacity-0 transition-opacity group-hover:opacity-100 tabular-nums">
                    {day.revenue > 0
                      ? `${Math.round(day.revenue / 1000)}k`
                      : '0'}
                  </div>
                  <div className="relative flex w-full flex-1 items-end justify-center">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full max-w-[44px] rounded-t-md transition-all duration-200 ${
                        isToday
                          ? 'bg-teal-700 group-hover:bg-teal-800'
                          : 'bg-slate-200 group-hover:bg-teal-600'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-3 text-center">
            {metrics.days.map((day, idx) => (
              <div key={day.dateStr} className="text-xs">
                <div
                  className={
                    idx === metrics.days.length - 1
                      ? 'font-semibold text-teal-800'
                      : 'text-slate-600'
                  }
                >
                  {day.label}
                </div>
                <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                  {day.ordersCount} ord
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Category Mix + Low Stock */}
        <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Top Revenue Categories
            </h2>
            <p className="text-xs text-slate-500">
              Share of item sales across all recorded orders
            </p>
            <div className="mt-4 space-y-3">
              {metrics.categorySeries.map((cat) => {
                const share = Math.round(
                  (cat.amount / metrics.totalCategoryRev) * 100
                );
                return (
                  <div key={cat.category}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">
                        {cat.category}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {formatPKR(cat.amount, sym)} · {share}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-700"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                Low-Stock Watchlist
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                Manage Stock
              </button>
            </div>
            {metrics.lowStock.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                All pantry and fresh ingredients are above threshold.
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-slate-100">
                {metrics.lowStock.slice(0, 4).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between py-2 text-xs"
                  >
                    <span className="truncate pr-2 font-medium text-slate-800">
                      {item.name}
                    </span>
                    <span className="shrink-0 font-mono text-red-700 tabular-nums">
                      {item.quantity} {item.unit} / min {item.minThreshold}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Transactions
            </h2>
            <p className="text-xs text-slate-500">
              Live order feed synced with POS counter and Kitchen Display
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            View All Orders
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">Order</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Kitchen</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.recentTransactions.map((order) => (
                <tr
                  key={order.id}
                  className="transition-colors hover:bg-slate-50/80"
                >
                  <td className="px-5 py-3">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {order.orderNumber}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatTime(order.createdAt)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {order.orderType === 'dine-in'
                      ? `Dine-In · ${order.tableNumber || 'Table'}`
                      : `Takeaway${
                          order.customerName ? ` · ${order.customerName}` : ''
                        }`}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                    {order.items.reduce((s, i) => s + i.quantity, 0)} items
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium capitalize text-slate-700">
                      {order.kitchenStatus === 'completed' ? (
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-emerald-600"
                          aria-hidden="true"
                        />
                      ) : order.kitchenStatus === 'ready' ? (
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-teal-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <Clock
                          className="h-3.5 w-3.5 text-amber-600"
                          aria-hidden="true"
                        />
                      )}
                      {order.kitchenStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {order.paymentStatus === 'paid' ? (
                      <span className="font-medium text-emerald-700">
                        Paid ·{' '}
                        {order.paymentMethod
                          ? PAYMENT_METHOD_LABELS[order.paymentMethod].split(
                              ' '
                            )[0]
                          : 'Cash'}
                      </span>
                    ) : (
                      <span className="font-medium text-amber-700">Unpaid</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {formatPKR(order.total, sym)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                    >
                      <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                      Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
