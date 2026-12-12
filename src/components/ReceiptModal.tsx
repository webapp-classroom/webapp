import { Printer, X } from 'lucide-react';
import { usePos } from '../context/PosContext';
import {
  PAYMENT_METHOD_LABELS,
  formatDateTime,
  formatPKR,
} from '../utils/format';

export function ReceiptModal() {
  const { db, receiptOrder, setReceiptOrder } = usePos();

  if (!receiptOrder || !db) return null;

  const branch =
    db.branches.find((b) => b.id === receiptOrder.branchId) || db.branches[0];
  const sym = db.settings.currencySymbol || 'Rs.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2
            id="receipt-modal-title"
            className="text-base font-semibold text-slate-900"
          >
            Customer Receipt · {receiptOrder.orderNumber}
          </h2>
          <button
            type="button"
            onClick={() => setReceiptOrder(null)}
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close receipt"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto bg-slate-50 p-5">
          <div
            id="printable-receipt"
            className="mx-auto max-w-[320px] rounded-lg border border-slate-200 bg-white p-5 font-mono text-xs text-slate-900"
          >
            <div className="border-b border-dashed border-slate-300 pb-3 text-center">
              <div className="text-sm font-bold tracking-tight text-slate-950">
                {db.settings.restaurantName}
              </div>
              {branch && (
                <>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    {branch.name} · {branch.city}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500">
                    {branch.address}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500">
                    Tel: {branch.phone} · SRB: {branch.srbNumber}
                  </div>
                </>
              )}
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 py-3 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Order #</span>
                <span className="font-semibold">{receiptOrder.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span>{formatDateTime(receiptOrder.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Service</span>
                <span className="capitalize">
                  {receiptOrder.orderType === 'dine-in'
                    ? `Dine-In · Table ${receiptOrder.tableNumber || '—'}`
                    : `Takeaway${
                        receiptOrder.customerName
                          ? ` · ${receiptOrder.customerName}`
                          : ''
                      }`}
                </span>
              </div>
              {receiptOrder.waiterName && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Server</span>
                  <span>{receiptOrder.waiterName}</span>
                </div>
              )}
            </div>

            <div className="border-b border-dashed border-slate-300 py-3">
              <div className="mb-1.5 flex justify-between text-[10px] font-semibold text-slate-500">
                <span>ITEM</span>
                <span>AMOUNT</span>
              </div>
              <div className="space-y-2">
                {receiptOrder.items.map((item, idx) => (
                  <div key={`${item.menuItemId}-${idx}`}>
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {item.quantity}x {item.name}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatPKR(item.price * item.quantity, sym)}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      @ {formatPKR(item.price, sym)} each
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 py-3 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="tabular-nums">
                  {formatPKR(receiptOrder.subtotal, sym)}
                </span>
              </div>
              {receiptOrder.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Discount
                    {receiptOrder.discountType === 'percent'
                      ? ` (${receiptOrder.discountValue}%)`
                      : ''}
                  </span>
                  <span className="tabular-nums">
                    - {formatPKR(receiptOrder.discountAmount, sym)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-600">
                  SST / Tax ({receiptOrder.taxRate}%)
                </span>
                <span className="tabular-nums">
                  {formatPKR(receiptOrder.taxAmount, sym)}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-950">
                <span>TOTAL</span>
                <span className="tabular-nums">
                  {formatPKR(receiptOrder.total, sym)}
                </span>
              </div>
            </div>

            <div className="space-y-1 pt-3 text-center text-[11px]">
              <div className="font-semibold text-slate-900">
                {receiptOrder.paymentStatus === 'paid'
                  ? `PAID · ${
                      receiptOrder.paymentMethod
                        ? PAYMENT_METHOD_LABELS[receiptOrder.paymentMethod]
                        : 'Cash'
                    }`
                  : 'PAYMENT PENDING'}
              </div>
              {receiptOrder.notes && (
                <div className="pt-1 text-[10px] text-slate-500">
                  Note: {receiptOrder.notes}
                </div>
              )}
              <div className="pt-2 text-[10px] text-slate-500">
                {db.settings.receiptFooter}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={() => setReceiptOrder(null)}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
