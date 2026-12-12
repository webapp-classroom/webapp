import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  MessageSquare,
  Utensils,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { KitchenStatus, Order } from '../types/pos';
import { formatElapsedMinutes, formatTime } from '../utils/format';

type KdsFilter = 'active' | KitchenStatus;

const NEXT_STATUS: Partial<Record<KitchenStatus, KitchenStatus>> = {
  new: 'preparing',
  preparing: 'ready',
  ready: 'completed',
};

const NEXT_ACTION_LABEL: Partial<Record<KitchenStatus, string>> = {
  new: 'Start Preparing',
  preparing: 'Mark Ready',
  ready: 'Mark Completed',
};

export function KdsView() {
  const { db, busy, updateOrder, notify } = usePos();
  const [filter, setFilter] = useState<KdsFilter>('active');
  const [, setTick] = useState(0);

  // Refresh elapsed minute timers every 30s
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  const orders = useMemo(() => {
    if (!db) return [];
    const branchOrders = db.orders.filter(
      (o) => o.branchId === db.settings.activeBranchId
    );
    if (filter === 'active') {
      return branchOrders.filter((o) => o.kitchenStatus !== 'completed');
    }
    return branchOrders.filter((o) => o.kitchenStatus === filter);
  }, [db, filter]);

  const counts = useMemo(() => {
    if (!db) return { active: 0, new: 0, preparing: 0, ready: 0, completed: 0 };
    const branchOrders = db.orders.filter(
      (o) => o.branchId === db.settings.activeBranchId
    );
    return {
      active: branchOrders.filter((o) => o.kitchenStatus !== 'completed').length,
      new: branchOrders.filter((o) => o.kitchenStatus === 'new').length,
      preparing: branchOrders.filter((o) => o.kitchenStatus === 'preparing')
        .length,
      ready: branchOrders.filter((o) => o.kitchenStatus === 'ready').length,
      completed: branchOrders.filter((o) => o.kitchenStatus === 'completed')
        .length,
    };
  }, [db]);

  async function advanceOrder(order: Order) {
    const next = NEXT_STATUS[order.kitchenStatus];
    if (!next) return;
    const updated = await updateOrder(order.id, { kitchenStatus: next });
    if (updated) {
      notify(
        `${updated.orderNumber} moved to ${next.toUpperCase()}${
          next === 'completed' ? ' · Stock synced' : ''
        }`
      );
    }
  }

  async function setSpecificStatus(order: Order, status: KitchenStatus) {
    if (order.kitchenStatus === status) return;
    const updated = await updateOrder(order.id, { kitchenStatus: status });
    if (updated) {
      notify(`${updated.orderNumber} updated to ${status.toUpperCase()}`);
    }
  }

  if (!db) return null;

  return (
    <div className="space-y-5">
      {/* KDS Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Kitchen Display Queue
          </h2>
          <p className="text-xs text-slate-500">
            Completing an order automatically deducts recipe ingredients from
            inventory
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'active', label: `Active (${counts.active})` },
              { id: 'new', label: `New (${counts.new})` },
              { id: 'preparing', label: `Preparing (${counts.preparing})` },
              { id: 'ready', label: `Ready (${counts.ready})` },
              { id: 'completed', label: `Completed (${counts.completed})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tickets Grid */}
      {orders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-14 text-center">
          <ChefHat
            className="mx-auto mb-3 h-10 w-10 text-slate-300"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-slate-800">
            No orders in this kitchen queue
          </p>
          <p className="mt-1 text-xs text-slate-500">
            New tickets from the POS counter or floor waiters will appear here
            instantly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orders.map((order) => {
            const nextStatus = NEXT_STATUS[order.kitchenStatus];
            const nextLabel = NEXT_ACTION_LABEL[order.kitchenStatus];
            const statusTone =
              order.kitchenStatus === 'new'
                ? 'border-red-200 bg-red-50/40'
                : order.kitchenStatus === 'preparing'
                  ? 'border-amber-200 bg-amber-50/40'
                  : order.kitchenStatus === 'ready'
                    ? 'border-teal-200 bg-teal-50/40'
                    : 'border-slate-200 bg-slate-50/60';

            return (
              <div
                key={order.id}
                className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <div>
                  {/* Ticket Header */}
                  <div
                    className={`flex items-start justify-between gap-3 border-b px-4 py-3.5 ${statusTone}`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold text-slate-900">
                          {order.orderNumber}
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs font-semibold text-slate-800">
                          {order.orderType === 'dine-in'
                            ? `Table ${order.tableNumber || '—'}`
                            : `Takeaway${
                                order.customerName
                                  ? ` · ${order.customerName}`
                                  : ''
                              }`}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-slate-500 tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>{formatTime(order.createdAt)}</span>
                        <span>·</span>
                        <span>{formatElapsedMinutes(order.createdAt)}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold capitalize ${
                          order.kitchenStatus === 'new'
                            ? 'text-red-700'
                            : order.kitchenStatus === 'preparing'
                              ? 'text-amber-700'
                              : order.kitchenStatus === 'ready'
                                ? 'text-teal-700'
                                : 'text-emerald-700'
                        }`}
                      >
                        {order.kitchenStatus === 'new' && (
                          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {order.kitchenStatus === 'preparing' && (
                          <Utensils
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )}
                        {(order.kitchenStatus === 'ready' ||
                          order.kitchenStatus === 'completed') && (
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )}
                        {order.kitchenStatus}
                      </span>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {order.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                      </div>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="p-4">
                    <ul className="divide-y divide-slate-100">
                      {order.items.map((item, idx) => (
                        <li
                          key={`${item.menuItemId}-${idx}`}
                          className="flex items-start gap-3 py-2 first:pt-0 last:pb-0"
                        >
                          <span className="flex h-6 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-bold text-slate-900 tabular-nums">
                            {item.quantity}x
                          </span>
                          <span className="text-sm font-medium text-slate-900">
                            {item.name}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {order.notes && (
                      <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950">
                        <MessageSquare
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                        <span>{order.notes}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      aria-label={`Set status for ${order.orderNumber}`}
                      value={order.kitchenStatus}
                      disabled={busy}
                      onChange={(e) =>
                        setSpecificStatus(
                          order,
                          e.target.value as KitchenStatus
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="new">New</option>
                      <option value="preparing">Preparing</option>
                      <option value="ready">Ready</option>
                      <option value="completed">Completed</option>
                    </select>

                    {nextStatus && nextLabel ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => advanceOrder(order)}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 ${
                          order.kitchenStatus === 'new'
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : order.kitchenStatus === 'preparing'
                              ? 'bg-teal-700 hover:bg-teal-800'
                              : 'bg-emerald-700 hover:bg-emerald-800'
                        }`}
                      >
                        {nextLabel}
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-emerald-700">
                        Served &amp; Archived
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
