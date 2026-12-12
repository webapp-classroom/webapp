import { useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Receipt,
  Search,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type {
  DiscountType,
  KitchenStatus,
  Order,
  PaymentMethod,
} from '../types/pos';
import {
  PAYMENT_METHOD_LABELS,
  formatDateTime,
  formatPKR,
} from '../utils/format';

export function OrdersBillingView() {
  const { db, busy, updateOrder, setReceiptOrder, notify } = usePos();
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'unpaid' | 'paid'>(
    'all'
  );
  const [typeFilter, setTypeFilter] = useState<'all' | 'dine-in' | 'takeaway'>(
    'all'
  );
  const [settlingOrder, setSettlingOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [discountType, setDiscountType] = useState<DiscountType>('fixed');
  const [discountInput, setDiscountInput] = useState('0');
  const [taxRateInput, setTaxRateInput] = useState('13');
  const [cashTendered, setCashTendered] = useState('');

  const filteredOrders = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.orders
      .filter((o) => o.branchId === db.settings.activeBranchId)
      .filter((o) => {
        if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) {
          return false;
        }
        if (typeFilter !== 'all' && o.orderType !== typeFilter) return false;
        if (!q) return true;
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          (o.tableNumber && o.tableNumber.toLowerCase().includes(q)) ||
          (o.customerName && o.customerName.toLowerCase().includes(q))
        );
      });
  }, [db, search, paymentFilter, typeFilter]);

  if (!db) return null;
  const sym = db.settings.currencySymbol || 'Rs.';

  function openSettleModal(order: Order) {
    setSettlingOrder(order);
    setPaymentMethod(order.paymentMethod ?? 'cash');
    setDiscountType(order.discountType);
    setDiscountInput(String(order.discountValue || 0));
    setTaxRateInput(String(order.taxRate));
    setCashTendered(String(order.total));
  }

  const modalCalc = useMemo(() => {
    if (!settlingOrder) return null;
    const sub = settlingOrder.subtotal;
    const discVal = Math.max(0, Number(discountInput) || 0);
    const discAmt = Math.round(
      discountType === 'percent'
        ? (sub * Math.min(discVal, 100)) / 100
        : Math.min(discVal, sub)
    );
    const taxRate = Math.max(0, Number(taxRateInput) || 0);
    const taxable = Math.max(0, sub - discAmt);
    const taxAmt = Math.round((taxable * taxRate) / 100);
    const total = taxable + taxAmt;
    return { sub, discVal, discAmt, taxRate, taxAmt, total };
  }, [settlingOrder, discountType, discountInput, taxRateInput]);

  async function handleConfirmPayment() {
    if (!settlingOrder || !modalCalc) return;
    const updated = await updateOrder(settlingOrder.id, {
      paymentStatus: 'paid',
      paymentMethod,
      discountType,
      discountValue: modalCalc.discVal,
      taxRate: modalCalc.taxRate,
    });
    if (updated) {
      notify(`${updated.orderNumber} settled via ${PAYMENT_METHOD_LABELS[paymentMethod]}`);
      setSettlingOrder(null);
      setReceiptOrder(updated);
    }
  }

  async function handleKitchenChange(order: Order, next: KitchenStatus) {
    const updated = await updateOrder(order.id, { kitchenStatus: next });
    if (updated) {
      notify(`${updated.orderNumber} kitchen status set to ${next}`);
    }
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order #, table (T-04), or customer name..."
            className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'unpaid', 'paid'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setPaymentFilter(status)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  paymentFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'dine-in', 'takeaway'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No matching orders found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your search or payment status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Order &amp; Time</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3">Kitchen</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {order.orderNumber}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatDateTime(order.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {order.orderType === 'dine-in'
                        ? `Dine-In · ${order.tableNumber || '—'}`
                        : `Takeaway${
                            order.customerName
                              ? ` · ${order.customerName}`
                              : ''
                          }`}
                    </td>
                    <td className="max-w-[260px] px-4 py-3.5 text-xs text-slate-600">
                      <div className="truncate">
                        {order.items
                          .map((i) => `${i.quantity}x ${i.name}`)
                          .join(', ')}
                      </div>
                      {order.discountAmount > 0 && (
                        <div className="mt-0.5 font-mono text-[11px] text-emerald-700 tabular-nums">
                          Discount: -{formatPKR(order.discountAmount, sym)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        aria-label={`Kitchen status for ${order.orderNumber}`}
                        value={order.kitchenStatus}
                        disabled={busy}
                        onChange={(e) =>
                          handleKitchenChange(
                            order,
                            e.target.value as KitchenStatus
                          )
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium capitalize text-slate-700 focus:border-teal-600 focus:outline-none"
                      >
                        <option value="new">New</option>
                        <option value="preparing">Preparing</option>
                        <option value="ready">Ready</option>
                        <option value="completed">Completed</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {order.paymentStatus === 'paid' ? (
                        <div>
                          <span className="font-semibold text-emerald-700">
                            Paid
                          </span>
                          <div className="text-[11px] text-slate-500">
                            {order.paymentMethod
                              ? PAYMENT_METHOD_LABELS[order.paymentMethod]
                              : 'Cash'}
                          </div>
                        </div>
                      ) : (
                        <span className="font-semibold text-amber-700">
                          Unpaid
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {formatPKR(order.total, sym)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {order.paymentStatus === 'unpaid' && (
                          <button
                            type="button"
                            onClick={() => openSettleModal(order)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
                          >
                            <CreditCard
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Collect Bill
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(order)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                        >
                          <Receipt
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Collect Payment Modal */}
      {settlingOrder && modalCalc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settle-bill-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="settle-bill-title"
                className="text-base font-semibold text-slate-900"
              >
                Settle Bill · {settlingOrder.orderNumber}
              </h2>
              <button
                type="button"
                onClick={() => setSettlingOrder(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close billing modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatPKR(modalCalc.sub, sym)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Discount</span>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Discount type"
                    value={discountType}
                    onChange={(e) =>
                      setDiscountType(e.target.value as DiscountType)
                    }
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                  >
                    <option value="fixed">{sym}</option>
                    <option value="percent">%</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    aria-label="Discount value"
                    className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Tax Rate (%)</span>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(e.target.value)}
                  aria-label="Tax percentage"
                  className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums"
                />
              </div>

              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                <span>Payable Total</span>
                <span className="font-mono tabular-nums">
                  {formatPKR(modalCalc.total, sym)}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <span className="mb-2 block text-xs font-medium text-slate-700">
                Payment Method
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map(
                  (m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        paymentMethod === m
                          ? 'border-teal-700 bg-teal-50 text-teal-900'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">
                        {PAYMENT_METHOD_LABELS[m]}
                      </span>
                      {paymentMethod === m && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                      )}
                    </button>
                  )
                )}
              </div>
            </div>

            {paymentMethod === 'cash' && (
              <div className="mt-4 space-y-1.5">
                <label
                  htmlFor="settle-cash-tendered"
                  className="block text-xs font-medium text-slate-700"
                >
                  Cash Received ({sym})
                </label>
                <input
                  id="settle-cash-tendered"
                  type="number"
                  min={modalCalc.total}
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                />
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Change Return</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatPKR(
                      Math.max(0, (Number(cashTendered) || 0) - modalCalc.total),
                      sym
                    )}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSettlingOrder(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmPayment}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Mark Paid & Print Receipt'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
