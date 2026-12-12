import React, { useMemo, useState } from 'react';
import {
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { MenuCategory, MenuItem, RecipeIngredient } from '../types/pos';
import { MENU_CATEGORIES, formatPKR } from '../utils/format';
import { DishImage } from './DishImage';

const IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'No photo (Category Card)', url: '' },
  {
    label: 'Mutton Karahi',
    url: '/src/assets/images/menu_mutton_karahi_1796989384967.jpg',
  },
  {
    label: 'Sindhi Biryani',
    url: '/src/assets/images/menu_sindhi_biryani_1796989386070.jpg',
  },
  {
    label: 'Zinger Burger',
    url: '/src/assets/images/menu_zinger_burger_1796989383369.jpg',
  },
  {
    label: 'Chicken Tikka Pizza',
    url: '/src/assets/images/menu_tikka_pizza_1796989386427.jpg',
  },
  {
    label: 'Charcoal BBQ Platter',
    url: '/src/assets/images/menu_bbq_platter_1796989388468.jpg',
  },
  {
    label: 'Mint Margarita',
    url: '/src/assets/images/menu_mint_margarita_1796989387957.jpg',
  },
];

export function MenuManagementView() {
  const { db, busy, activeRole, addMenuItem, updateMenuItem, deleteMenuItem, notify } =
    usePos();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | MenuCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('500');
  const [itemCategory, setItemCategory] = useState<MenuCategory>('Karahi');
  const [prepTimeMins, setPrepTimeMins] = useState('15');
  const [imageUrl, setImageUrl] = useState('');
  const [available, setAvailable] = useState(true);
  const [recipe, setRecipe] = useState<RecipeIngredient[]>([]);

  const isAdmin = activeRole === 'admin';

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.menu.filter((m) => {
      const catOk = category === 'All' || m.category === category;
      const textOk =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [db, search, category]);

  if (!db) return null;
  const sym = db.settings.currencySymbol || 'Rs.';

  function openCreate() {
    setEditingItem(null);
    setName('');
    setDescription('');
    setPrice('650');
    setItemCategory('Karahi');
    setPrepTimeMins('15');
    setImageUrl('');
    setAvailable(true);
    setRecipe([]);
    setModalOpen(true);
  }

  function openEdit(item: MenuItem) {
    setEditingItem(item);
    setName(item.name);
    setDescription(item.description);
    setPrice(String(item.price));
    setItemCategory(item.category);
    setPrepTimeMins(String(item.prepTimeMins));
    setImageUrl(item.imageUrl || '');
    setAvailable(item.available);
    setRecipe(item.recipe || []);
    setModalOpen(true);
  }

  function addRecipeRow() {
    if (!db || db.inventory.length === 0) return;
    setRecipe((prev) => [
      ...prev,
      { ingredientId: db.inventory[0].id, quantity: 0.25 },
    ]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericPrice = Number(price);
    if (!name.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) {
      notify('Enter a valid dish name and price.', 'error');
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      price: Math.round(numericPrice),
      category: itemCategory,
      prepTimeMins: Math.max(1, Number(prepTimeMins) || 15),
      imageUrl: imageUrl.trim() || undefined,
      available,
      recipe: recipe.filter((r) => r.ingredientId && r.quantity > 0),
    };

    const ok = editingItem
      ? await updateMenuItem(editingItem.id, payload)
      : await addMenuItem(payload);

    if (ok) {
      if (editingItem) notify(`Updated "${payload.name}"`);
      setModalOpen(false);
    }
  }

  async function toggleAvailability(item: MenuItem) {
    const ok = await updateMenuItem(item.id, { available: !item.available });
    if (ok) {
      notify(
        `"${item.name}" marked ${!item.available ? 'Available' : 'Unavailable'}`
      );
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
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
              placeholder="Search dishes..."
              className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['All', ...MENU_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Menu Item
          </button>
        )}
      </div>

      {/* Menu Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No menu items found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Add a new dish or adjust your category filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Dish</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Recipe Link</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3">Availability</th>
                  {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200">
                          <DishImage
                            src={item.imageUrl}
                            alt={item.name}
                            category={item.category}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900">
                            {item.name}
                          </div>
                          <div className="max-w-xs truncate text-[11px] text-slate-500">
                            {item.description}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {item.category}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      {item.recipe?.length || 0} ingredients
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatPKR(item.price, sym)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleAvailability(item)}
                        className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          item.available
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                        }`}
                      >
                        {item.available ? 'Available' : 'Unavailable'}
                      </button>
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            aria-label={`Edit ${item.name}`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => deleteMenuItem(item.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Dish Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2
                id="menu-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Dish Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Hyderabadi Mutton Pulao"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Price ({sym})
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    value={itemCategory}
                    onChange={(e) =>
                      setItemCategory(e.target.value as MenuCategory)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  >
                    {MENU_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    Prep (mins)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={prepTimeMins}
                    onChange={(e) => setPrepTimeMins(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-600 focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description of ingredients and portion size..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Image Preset
                </label>
                <select
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {IMAGE_PRESETS.map((preset) => (
                    <option key={preset.label} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="dish-available"
                  type="checkbox"
                  checked={available}
                  onChange={(e) => setAvailable(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <label
                  htmlFor="dish-available"
                  className="font-medium text-slate-700"
                >
                  Available for ordering on POS
                </label>
              </div>

              {/* Recipe Builder */}
              <div className="border-t border-slate-200 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-800">
                    Recipe Stock Deduction
                  </span>
                  <button
                    type="button"
                    onClick={addRecipeRow}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800"
                  >
                    + Link Ingredient
                  </button>
                </div>
                {recipe.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    No ingredients linked. Link ingredients so stock deducts
                    automatically per sale.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recipe.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <select
                          value={row.ingredientId}
                          onChange={(e) =>
                            setRecipe((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, ingredientId: e.target.value }
                                  : r
                              )
                            )
                          }
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        >
                          {db.inventory.map((inv) => (
                            <option key={inv.id} value={inv.id}>
                              {inv.name} ({inv.unit})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={row.quantity}
                          onChange={(e) =>
                            setRecipe((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      quantity: Number(e.target.value) || 0,
                                    }
                                  : r
                              )
                            )
                          }
                          className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-right font-mono text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRecipe((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label="Remove ingredient link"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {editingItem ? 'Save Changes' : 'Create Dish'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
