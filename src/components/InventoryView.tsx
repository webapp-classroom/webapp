import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { InventoryItem } from '../types/pos';
import { formatDateTime, formatPKR } from '../utils/format';

export function InventoryView() {
  const {
    db,
    busy,
    activeRole,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    notify,
  } = usePos();
  const [search, setSearch] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [restockItem, setRestockItem] = useState<InventoryItem | null>(null);
  const [restockDelta, setRestockDelta] = useState('5');
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('kg');
  const [newQty, setNewQty] = useState('10');
  const [newMin, setNewMin] = useState('4');
  const [newCost, setNewCost] = useState('450');
  const [newCategory, setNewCategory] = useState('Dry Staples');

  const isAdmin = activeRole === 'admin';

  const items = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.inventory.filter((i) => {
      const lowOk = !onlyLow || i.quantity <= i.minThreshold;
      const textOk =
        !q ||
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q);
      return lowOk && textOk;
    });
  }, [db, search, onlyLow]);

  const lowCount = useMemo(
    () =>
      db ? db.inventory.filter((i) => i.quantity <= i.minThreshold).length : 0,
    [db]
  );

  if (!db) return null;
  const sym = db.settings.currencySymbol || 'Rs.';

  async function handleQuickRestock(e: React.FormEvent) {
    e.preventDefault();
    if (!restockItem) return;
    const delta = Number(restockDelta);
    if (!Number.isFinite(delta)) return;
    const nextQty = Math.max(
      0,
      Number((restockItem.quantity + delta).toFixed(2))
    );
    const ok = await updateInventoryItem(restockItem.id, { quantity: nextQty });
    if (ok) {
      notify(
        `${restockItem.name} updated to ${nextQty} ${restockItem.unit}`
      );
      setRestockItem(null);
    }
  }

  async function handleCreateIngredient(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newUnit.trim()) return;
    const ok = await addInventoryItem({
      name: newName.trim(),
      unit: newUnit.trim(),
      quantity: Math.max(0, Number(newQty) || 0),
      minThreshold: Math.max(0, Number(newMin) || 0),
      costPerUnit: Math.max(0, Number(newCost) || 0),
      category: newCategory.trim() || 'Dry Staples',
    });
    if (ok) {
      setNewName('');
      setAddModalOpen(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ingredients (Mutton, Mozzarella, Rice...)"
              className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyLow((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              onlyLow
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle
              className={`h-3.5 w-3.5 ${
                lowCount > 0 ? 'text-amber-600' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            Low Stock Only ({lowCount})
          </button>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Ingredient
          </button>
        )}
      </div>

      {/* Inventory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No ingredients match your filter
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Clear search or toggle off Low Stock Only to view all ingredients.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Ingredient</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Current Stock</th>
                  <th className="px-4 py-3 text-right">Min Alert</th>
                  <th className="px-4 py-3 text-right">Unit Cost</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const isOut = item.quantity <= 0;
                  const isLow = !isOut && item.quantity <= item.minThreshold;
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3.5">
                        <div className="text-xs font-semibold text-slate-900">
                          {item.name}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          Updated {formatDateTime(item.lastUpdated)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {item.category}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-slate-900 tabular-nums">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {item.minThreshold} {item.unit}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {formatPKR(item.costPerUnit, sym)}/{item.unit}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                            <AlertTriangle
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Out of Stock
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <AlertTriangle
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            In Stock
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setRestockItem(item);
                              setRestockDelta('5');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                          >
                            <PackagePlus
                              className="h-3.5 w-3.5 text-teal-700"
                              aria-hidden="true"
                            />
                            Adjust Stock
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => deleteInventoryItem(item.id)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${item.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adjust / Restock Modal */}
      {restockItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restock-modal-title"
        >
          <form
            onSubmit={handleQuickRestock}
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="restock-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Update Stock · {restockItem.name}
              </h2>
              <button
                type="button"
                onClick={() => setRestockItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500 tabular-nums">
              Current level:{' '}
              <strong className="font-mono text-slate-900">
                {restockItem.quantity} {restockItem.unit}
              </strong>
            </p>
            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Add or Subtract Quantity ({restockItem.unit})
              </label>
              <input
                type="number"
                step="0.1"
                required
                value={restockDelta}
                onChange={(e) => setRestockDelta(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Use positive values (e.g. 10) for deliveries, negative (e.g. -2)
                for spoilage.
              </p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestockItem(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                Apply Update
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Ingredient Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-ingredient-title"
        >
          <form
            onSubmit={handleCreateIngredient}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="add-ingredient-title"
                className="text-base font-semibold text-slate-900"
              >
                Add Inventory Ingredient
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Ingredient Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Desi Ghee"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Unit (kg, L, pcs, bunch)
                  </label>
                  <input
                    type="text"
                    required
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Category
                  </label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Initial Qty
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Min Threshold
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={newMin}
                    onChange={(e) => setNewMin(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Cost ({sym})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newCost}
                    onChange={(e) => setNewCost(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                Save Ingredient
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
