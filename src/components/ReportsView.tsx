import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2, X } from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { PaymentMethod } from '../types/pos';
import {
  PAYMENT_METHOD_LABELS,
  formatDateTime,
  formatPKR,
  isSameLocalDay,
  isSameLocalMonth,
} from '../utils/format';

type ReportWindow = 'today' | '7days' | 'month';

export function ReportsView() {
  const { db, busy, activeRole, addExpense, deleteExpense } = usePos();
  const [windowRange, setWindowRange] = useState<ReportWindow>('month');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState('Raw Ingredients');
  const [expAmount, setExpAmount] = useState('');
  const [expNotes, setExpNotes] = useState('');

  const isAdmin = activeRole === 'admin';

  const analytics = useMemo(() => {
    if (!db) return null;
    const now = new Date();
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;

    const branchOrders = db.orders.filter(
      (o) => o.branchId === db.settings.activeBranchId
    );
    const branchExpenses = db.expenses.filter(
      (e) => e.branchId === db.settings.activeBranchId
    );

    const inWindow = (iso: string) => {
      if (windowRange === 'today') return isSameLocalDay(iso, now);
      if (windowRange === '7days') return new Date(iso).getTime() >= sevenDaysAgo;
      return isSameLocalMonth(iso, now);
    };

    const orders = branchOrders.filter((o) => inWindow(o.createdAt));
    const expenses = branchExpenses.filter((e) => inWindow(e.date));

    const grossRevenue = orders.reduce((s, o) => s + o.total, 0);
    const collectedRevenue = orders
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((s, o) => s + o.total, 0);
    const totalTax = orders.reduce((s, o) => s + o.taxAmount, 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = grossRevenue - totalExpenses;
    const avgOrderValue =
      orders.length > 0 ? Math.round(grossRevenue / orders.length) : 0;

    // Best-selling items
    const itemMap = new Map<
      string,
      { name: string; qty: number; revenue: number }
    >();
    for (const o of orders) {
      for (const line of o.items) {
        const prev = itemMap.get(line.menuItemId) ?? {
          name: line.name,
          qty: 0,
          revenue: 0,
        };
        prev.qty += line.quantity;
        prev.revenue += line.price * line.quantity;
        itemMap.set(line.menuItemId, prev);
      }
    }
    const topItems = Array.from(itemMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 7);

    // Payment method totals
    const payTotals = new Map<PaymentMethod, number>();
    for (const o of orders) {
      if (o.paymentStatus !== 'paid' || !o.paymentMethod) continue;
      payTotals.set(
        o.paymentMethod,
        (payTotals.get(o.paymentMethod) ?? 0) + o.total
      );
    }

    return {
      orders,
      expenses,
      grossRevenue,
      collectedRevenue,
      totalTax,
      totalExpenses,
      netProfit,
      avgOrderValue,
      topItems,
      payTotals,
    };
  }, [db, windowRange]);

  if (!db || !analytics) return null;
  const sym = db.settings.currencySymbol || 'Rs.';

  function handleExportCsv() {
    if (!analytics) return;
    const headers = [
      'Order Number',
      'Date',
      'Order Type',
      'Table/Customer',
      'Subtotal (PKR)',
      'Discount (PKR)',
      'Tax (PKR)',
      'Total (PKR)',
      'Payment Status',
      'Payment Method',
    ];
    const rows = analytics.orders.map((o) => [
      o.orderNumber,
      o.createdAt,
      o.orderType,
      o.tableNumber || o.customerName || '',
      o.subtotal,
      o.discountAmount,
      o.taxAmount,
      o.total,
      o.paymentStatus,
      o.paymentMethod || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dastarkhwan-sales-${windowRange}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    const ok = await addExpense({
      branchId: db!.settings.activeBranchId,
      title: expTitle.trim(),
      category: expCategory,
      amount: Math.round(amt),
      date: new Date().toISOString(),
      notes: expNotes.trim() || undefined,
    });
    if (ok) {
      setExpTitle('');
      setExpAmount('');
      setExpNotes('');
      setExpenseModalOpen(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'today', label: 'Daily (Today)' },
              { id: '7days', label: 'Last 7 Days' },
              { id: 'month', label: 'Monthly Summary' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setWindowRange(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                windowRange === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setExpenseModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Log Expense
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Sales CSV
          </button>
        </div>
      </div>

      {/* Financial KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Gross Sales</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatPKR(analytics.grossRevenue, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.orders.length} orders · Avg{' '}
            {formatPKR(analytics.avgOrderValue, sym)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Collected Revenue
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatPKR(analytics.collectedRevenue, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            SST Tax: {formatPKR(analytics.totalTax, sym)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Operating Expenses
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {formatPKR(analytics.totalExpenses, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.expenses.length} recorded entries
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Net Operating Profit
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              analytics.netProfit >= 0 ? 'text-teal-800' : 'text-red-700'
            }`}
          >
            {formatPKR(analytics.netProfit, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Gross sales minus recorded expenses
          </div>
        </div>
      </div>

      {/* Best Sellers & Payment Methods */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">
            Best-Selling Products
          </h2>
          <p className="text-xs text-slate-500">
            Ranked by total PKR revenue generated in the selected period
          </p>

          {analytics.topItems.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No sales data recorded in this period yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2.5 font-medium">Dish Name</th>
                    <th className="pb-2.5 text-right font-medium">Units Sold</th>
                    <th className="pb-2.5 text-right font-medium">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.topItems.map((item) => (
                    <tr key={item.name}>
                      <td className="py-2.5 font-medium text-slate-900">
                        {item.name}
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-600 tabular-nums">
                        {item.qty}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatPKR(item.revenue, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">
            Collections by Method
          </h2>
          <p className="text-xs text-slate-500">
            Breakdown of paid settlements
          </p>
          <div className="mt-4 space-y-3">
            {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map(
              (method) => {
                const amt = analytics.payTotals.get(method) ?? 0;
                const share =
                  analytics.collectedRevenue > 0
                    ? Math.round((amt / analytics.collectedRevenue) * 100)
                    : 0;
                return (
                  <div key={method}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {PAYMENT_METHOD_LABELS[method]}
                      </span>
                      <span className="font-mono text-slate-900 tabular-nums">
                        {formatPKR(amt, sym)} ({share}%)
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
              }
            )}
          </div>
        </div>
      </div>

      {/* Expense Ledger */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Operating Expense Ledger
          </h2>
          <p className="text-xs text-slate-500">
            Raw material purchases, utilities, packaging, and staff daily wages
          </p>
        </div>

        {analytics.expenses.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No expenses logged for this period.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                  <th className="px-5 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  {isAdmin && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">
                        {exp.title}
                      </div>
                      {exp.notes && (
                        <div className="text-[11px] text-slate-500">
                          {exp.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{exp.category}</td>
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">
                      {formatDateTime(exp.date)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatPKR(exp.amount, sym)}
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => deleteExpense(exp.id)}
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${exp.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Log Expense Modal */}
      {expenseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-expense-title"
        >
          <form
            onSubmit={handleAddExpense}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="log-expense-title"
                className="text-base font-semibold text-slate-900"
              >
                Record Operating Expense
              </h2>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Expense Title
                </label>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="e.g. Fresh Vegetables & Herbs Delivery"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900"
                  >
                    <option value="Raw Ingredients">Raw Ingredients</option>
                    <option value="Utilities & Fuel">Utilities &amp; Fuel</option>
                    <option value="Payroll">Payroll</option>
                    <option value="Packaging">Packaging</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Amount ({sym})
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="Invoice # or vendor reference"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
