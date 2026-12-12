import { useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Minus,
  Plus,
  Search,
  Send,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type {
  DiscountType,
  MenuCategory,
  OrderItem,
  OrderType,
  PaymentMethod,
} from '../types/pos';
import {
  MENU_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  formatPKR,
} from '../utils/format';
import { DishImage } from './DishImage';

const TABLES = [
  'T-01',
  'T-02',
  'T-03',
  'T-04',
  'T-05',
  'T-06',
  'T-07',
  'T-08',
  'T-09',
  'T-10',
  'T-11',
  'T-12',
];

export function PosView() {
  const { db, busy, createOrder, setReceiptOrder, notify } = usePos();
  const [selectedCategory, setSelectedCategory] = useState<'All' | MenuCategory>(
    'All'
  );
  const [search, setSearch] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('dine-in');
  const [tableNumber, setTableNumber] = useState('T-01');
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [discountType, setDiscountType] = useState<DiscountType>('fixed');
  const [discountInput, setDiscountInput] = useState<string>('0');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const occupiedTables = useMemo(() => {
    if (!db) return new Set<string>();
    return new Set(
      db.orders
        .filter(
          (o) =>
            o.orderType === 'dine-in' &&
            o.tableNumber &&
            (o.kitchenStatus !== 'completed' || o.paymentStatus === 'unpaid')
        )
        .map((o) => o.tableNumber as string)
    );
  }, [db]);

  const filteredMenu = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.menu.filter((item) => {
      const catMatch =
        selectedCategory === 'All' || item.category === selectedCategory;
      const textMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [db, selectedCategory, search]);

  if (!db) return null;

  const sym = db.settings.currencySymbol || 'Rs.';
  const taxRate = db.settings.defaultTaxRate;

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const parsedDiscount = Math.max(0, Number(discountInput) || 0);
  const discountAmount = Math.round(
    discountType === 'percent'
      ? (subtotal * Math.min(parsedDiscount, 100)) / 100
      : Math.min(parsedDiscount, subtotal)
  );
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((taxable * taxRate) / 100);
  const total = taxable + taxAmount;

  const totalQty = cart.reduce((s, i) => s + i.quantity, 0);

  function addToCart(menuId: string) {
    const item = db?.menu.find((m) => m.id === menuId);
    if (!item || !item.available) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === menuId);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === menuId ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          quantity: 1,
        },
      ];
    });
  }

  function updateQty(menuId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) =>
          c.menuItemId === menuId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  }

  function clearCart() {
    setCart([]);
    setNotes('');
    setCustomerName('');
    setDiscountInput('0');
    setCashTendered('');
  }

  async function handleSendUnpaid() {
    if (cart.length === 0) {
      notify('Add at least one item to place an order.', 'error');
      return;
    }
    if (orderType === 'dine-in' && !tableNumber) {
      notify('Please select a table number.', 'error');
      return;
    }
    const created = await createOrder({
      orderType,
      tableNumber: orderType === 'dine-in' ? tableNumber : undefined,
      customerName: orderType === 'takeaway' ? customerName : undefined,
      items: cart,
      notes,
      discountType,
      discountValue: parsedDiscount,
      taxRate,
      paymentStatus: 'unpaid',
    });
    if (created) {
      clearCart();
      setMobileCartOpen(false);
      setReceiptOrder(created);
    }
  }

  async function handleConfirmPaid() {
    if (cart.length === 0) return;
    const created = await createOrder({
      orderType,
      tableNumber: orderType === 'dine-in' ? tableNumber : undefined,
      customerName: orderType === 'takeaway' ? customerName : undefined,
      items: cart,
      notes,
      discountType,
      discountValue: parsedDiscount,
      taxRate,
      paymentStatus: 'paid',
      paymentMethod,
    });
    if (created) {
      setPaymentModalOpen(false);
      clearCart();
      setMobileCartOpen(false);
      setReceiptOrder(created);
    }
  }

  const cashReceivedNum = Number(cashTendered) || 0;
  const changeDue = Math.max(0, cashReceivedNum - total);

  const CartPanel = (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Current Order Ticket
          </h2>
          <p className="text-xs text-slate-500 tabular-nums">
            {totalQty} {totalQty === 1 ? 'item' : 'items'} selected
          </p>
        </div>
        <div className="flex items-center gap-2">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-red-600"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileCartOpen(false)}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close order ticket"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Order Type & Table / Customer */}
      <div className="space-y-3 border-b border-slate-200 p-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setOrderType('dine-in')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              orderType === 'dine-in'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dine-In
          </button>
          <button
            type="button"
            onClick={() => setOrderType('takeaway')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              orderType === 'takeaway'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Takeaway
          </button>
        </div>

        {orderType === 'dine-in' ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Assign Table</span>
              <span className="text-[11px] text-slate-500">
                Amber = Active table
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {TABLES.map((t) => {
                const isSelected = tableNumber === t;
                const isOccupied = occupiedTables.has(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTableNumber(t)}
                    className={`rounded-md border py-1.5 font-mono text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : isOccupied
                          ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div>
            <label
              htmlFor="pos-customer-name"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Customer Name / Phone (optional)
            </label>
            <input
              id="pos-customer-name"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Salman Raza · 0300-1234567"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto p-4">
        {cart.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center text-center">
            <ShoppingCart
              className="mb-2 h-8 w-8 text-slate-300"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-700">
              No items in ticket
            </p>
            <p className="mt-1 max-w-[210px] text-xs text-slate-500">
              Tap dishes on the left menu grid to build an order.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {cart.map((line) => (
              <li
                key={line.menuItemId}
                className="flex items-start justify-between gap-3 py-3 first:pt-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-slate-900">
                    {line.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                    {formatPKR(line.price, sym)} each
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateQty(line.menuItemId, -1)}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100"
                    aria-label={`Decrease quantity of ${line.name}`}
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(line.menuItemId, 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100"
                    aria-label={`Increase quantity of ${line.name}`}
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateQty(line.menuItemId, -line.quantity)}
                    className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    aria-label={`Remove ${line.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Notes & Discount */}
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
          <div>
            <label
              htmlFor="pos-order-notes"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Kitchen Notes / Special Instructions
            </label>
            <textarea
              id="pos-order-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Less oil, extra green chilies, no ice..."
              className="w-full resize-none rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">Discount</span>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDiscountType('fixed')}
                  className={`rounded px-2 py-0.5 font-medium ${
                    discountType === 'fixed'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  {sym}
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('percent')}
                  className={`rounded px-2 py-0.5 font-medium ${
                    discountType === 'percent'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  %
                </button>
              </div>
              <input
                type="number"
                min="0"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                aria-label="Discount value"
                className="w-20 rounded-md border border-slate-200 px-2 py-1 text-right font-mono text-xs text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Totals & Actions */}
      <div className="border-t border-slate-200 bg-slate-50/70 p-4">
        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">
              {formatPKR(subtotal, sym)}
            </span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span className="font-mono tabular-nums">
                - {formatPKR(discountAmount, sym)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>SST / Tax ({taxRate}%)</span>
            <span className="font-mono tabular-nums">
              {formatPKR(taxAmount, sym)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
            <span>Grand Total</span>
            <span className="font-mono tabular-nums">
              {formatPKR(total, sym)}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <button
            type="button"
            disabled={busy || cart.length === 0}
            onClick={handleSendUnpaid}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send to Kitchen
          </button>
          <button
            type="button"
            disabled={busy || cart.length === 0}
            onClick={() => {
              setCashTendered(String(total));
              setPaymentModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            Pay &amp; Confirm
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* Menu Catalog Area */}
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes (Karahi, Zinger, Biryani, Pizza...)"
              className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['All', ...MENU_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredMenu.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No dishes match your filter
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing the search query or selecting All categories.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredMenu.map((item) => {
              const inCart = cart.find((c) => c.menuItemId === item.id);
              return (
                <div
                  key={item.id}
                  className={`group flex flex-col overflow-hidden rounded-xl border bg-white transition-colors ${
                    item.available
                      ? 'border-slate-200 hover:border-teal-400'
                      : 'border-slate-200 opacity-65'
                  }`}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <DishImage
                      src={item.imageUrl}
                      alt={item.name}
                      category={item.category}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>{item.category}</span>
                        <span className="font-mono tabular-nums">
                          {item.prepTimeMins} min
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">
                        {item.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {formatPKR(item.price, sym)}
                      </span>
                      {item.available ? (
                        <button
                          type="button"
                          onClick={() => addToCart(item.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            inCart
                              ? 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                              : 'bg-slate-900 text-white hover:bg-teal-700'
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          {inCart ? `Added (${inCart.quantity})` : 'Add'}
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-red-600">
                          Unavailable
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

      {/* Desktop Sticky Cart */}
      <div className="hidden w-full shrink-0 lg:sticky lg:top-20 lg:block lg:h-[calc(100vh-6.5rem)] lg:w-[370px]">
        {CartPanel}
      </div>

      {/* Mobile Floating Cart Trigger */}
      <div className="fixed right-4 bottom-4 z-30 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="inline-flex items-center gap-2.5 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-teal-800"
        >
          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          <span>Ticket ({totalQty})</span>
          <span className="font-mono tabular-nums">{formatPKR(total, sym)}</span>
        </button>
      </div>

      {/* Mobile Slide-Over Cart */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/50 lg:hidden">
          <div className="h-full w-full max-w-md p-3">{CartPanel}</div>
        </div>
      )}

      {/* Payment Checkout Modal */}
      {paymentModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pos-pay-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="pos-pay-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Collect Payment &amp; Confirm Order
              </h2>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close payment modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  {orderType === 'dine-in'
                    ? `Dine-In · Table ${tableNumber}`
                    : `Takeaway${customerName ? ` · ${customerName}` : ''}`}
                </span>
                <span className="tabular-nums">{totalQty} items</span>
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatPKR(total, sym)}
              </div>
            </div>

            <div className="mt-4">
              <span className="mb-2 block text-xs font-medium text-slate-700">
                Select Payment Method
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map(
                  (method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        paymentMethod === method
                          ? 'border-teal-700 bg-teal-50 text-teal-900'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">
                        {PAYMENT_METHOD_LABELS[method]}
                      </span>
                      {paymentMethod === method && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                      )}
                    </button>
                  )
                )}
              </div>
            </div>

            {paymentMethod === 'cash' && (
              <div className="mt-4 space-y-2">
                <label
                  htmlFor="pos-cash-tendered"
                  className="block text-xs font-medium text-slate-700"
                >
                  Cash Tendered ({sym})
                </label>
                <input
                  id="pos-cash-tendered"
                  type="number"
                  min={total}
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                />
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Change Due</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatPKR(changeDue, sym)}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmPaid}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {busy ? 'Processing...' : 'Complete Payment & Print'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
