import fs from 'fs';
import path from 'path';
import type {
  Expense,
  InventoryItem,
  KitchenStatus,
  MenuItem,
  Order,
  OrderItem,
  PaymentMethod,
  PaymentStatus,
  PosDatabase,
  RestaurantSettings,
  StaffMember,
} from '../src/types/pos.ts';
import { createSeedDatabase } from './seedData.ts';

const WORKSPACES_DIR = path.resolve(process.cwd(), 'data', 'workspaces');
const workspaceCache = new Map<string, PosDatabase>();

function ensureWorkspacesDir() {
  if (!fs.existsSync(WORKSPACES_DIR)) {
    fs.mkdirSync(WORKSPACES_DIR, { recursive: true });
  }
}

function resolveWorkspaceFile(userId: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(userId)) {
    throw new Error('Invalid workspace identifier.');
  }
  ensureWorkspacesDir();
  const resolved = path.resolve(WORKSPACES_DIR, `${userId}.json`);
  if (!resolved.startsWith(WORKSPACES_DIR + path.sep)) {
    throw new Error('Workspace path escapes confinement directory.');
  }
  return resolved;
}

export function createUserWorkspaceDb(
  userId: string,
  ownerMeta: { ownerName: string; restaurantName: string }
): PosDatabase {
  const seed = createSeedDatabase();
  seed.settings.restaurantName = ownerMeta.restaurantName;
  seed.settings.receiptFooter = `Shukriya for dining with ${ownerMeta.restaurantName}`;
  if (seed.staff.length > 0) {
    seed.staff[0] = {
      ...seed.staff[0],
      name: ownerMeta.ownerName,
    };
  }
  saveUserDb(userId, seed);
  return seed;
}

export function loadUserDb(
  userId: string,
  ownerMeta?: { ownerName: string; restaurantName: string }
): PosDatabase {
  const cached = workspaceCache.get(userId);
  if (cached) return cached;

  const file = resolveWorkspaceFile(userId);
  if (fs.existsSync(file)) {
    try {
      const raw = fs.readFileSync(file, 'utf-8');
      const parsed = JSON.parse(raw) as PosDatabase;
      if (parsed && Array.isArray(parsed.menu) && Array.isArray(parsed.orders)) {
        workspaceCache.set(userId, parsed);
        return parsed;
      }
    } catch (err) {
      console.error(`Failed to read workspace ${userId}, re-seeding:`, err);
    }
  }

  return createUserWorkspaceDb(
    userId,
    ownerMeta ?? {
      ownerName: 'Restaurant Owner',
      restaurantName: 'My Restaurant POS',
    }
  );
}

export function saveUserDb(userId: string, db: PosDatabase): void {
  const file = resolveWorkspaceFile(userId);
  workspaceCache.set(userId, db);
  fs.writeFileSync(file, JSON.stringify(db, null, 2), 'utf-8');
}

export function resetUserDb(
  userId: string,
  ownerMeta: { ownerName: string; restaurantName: string }
): PosDatabase {
  return createUserWorkspaceDb(userId, ownerMeta);
}

export function calculateOrderTotals(
  items: OrderItem[],
  discountType: 'fixed' | 'percent',
  discountValue: number,
  taxRate: number
) {
  const subtotal = Math.round(
    items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  const rawDiscount =
    discountType === 'percent'
      ? (subtotal * Math.min(Math.max(discountValue, 0), 100)) / 100
      : Math.min(Math.max(discountValue, 0), subtotal);
  const discountAmount = Math.round(rawDiscount);
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((taxable * Math.max(0, taxRate)) / 100);
  const total = taxable + taxAmount;
  return { subtotal, discountAmount, taxAmount, total };
}

export function deductInventoryForOrder(db: PosDatabase, order: Order): boolean {
  if (order.inventoryDeducted) return false;

  const deductions = new Map<string, number>();
  for (const line of order.items) {
    const menuItem = db.menu.find((m) => m.id === line.menuItemId);
    if (!menuItem || !menuItem.recipe) continue;
    for (const ing of menuItem.recipe) {
      const prev = deductions.get(ing.ingredientId) ?? 0;
      deductions.set(ing.ingredientId, prev + ing.quantity * line.quantity);
    }
  }

  const now = new Date().toISOString();
  db.inventory = db.inventory.map((inv) => {
    const deduct = deductions.get(inv.id);
    if (!deduct) return inv;
    const nextQty = Math.max(0, Number((inv.quantity - deduct).toFixed(2)));
    return {
      ...inv,
      quantity: nextQty,
      lastUpdated: now,
    };
  });

  order.inventoryDeducted = true;
  return true;
}

export function createOrder(
  userId: string,
  payload: {
    branchId?: string;
    orderType: 'dine-in' | 'takeaway';
    tableNumber?: string;
    customerName?: string;
    waiterName?: string;
    items: OrderItem[];
    notes?: string;
    discountType?: 'fixed' | 'percent';
    discountValue?: number;
    taxRate?: number;
    paymentStatus?: PaymentStatus;
    paymentMethod?: PaymentMethod;
  }
): { order: Order; inventory: InventoryItem[] } {
  const db = loadUserDb(userId);
  const branchId = payload.branchId || db.settings.activeBranchId;
  const taxRate =
    typeof payload.taxRate === 'number'
      ? payload.taxRate
      : db.settings.defaultTaxRate;
  const discountType = payload.discountType ?? 'fixed';
  const discountValue = Number(payload.discountValue ?? 0);

  const totals = calculateOrderTotals(
    payload.items,
    discountType,
    discountValue,
    taxRate
  );
  const now = new Date().toISOString();
  const seq = db.nextOrderSeq++;
  const paymentStatus: PaymentStatus = payload.paymentStatus ?? 'unpaid';

  const order: Order = {
    id: `ord-${seq}-${Date.now().toString(36)}`,
    orderNumber: `ORD-${seq}`,
    branchId,
    orderType: payload.orderType,
    tableNumber: payload.orderType === 'dine-in' ? payload.tableNumber : undefined,
    customerName: payload.customerName?.trim() || undefined,
    waiterName: payload.waiterName?.trim() || undefined,
    items: payload.items,
    notes: payload.notes?.trim() || undefined,
    subtotal: totals.subtotal,
    discountType,
    discountValue,
    discountAmount: totals.discountAmount,
    taxRate,
    taxAmount: totals.taxAmount,
    total: totals.total,
    kitchenStatus: 'new',
    paymentStatus,
    paymentMethod:
      paymentStatus === 'paid' ? payload.paymentMethod ?? 'cash' : undefined,
    inventoryDeducted: false,
    createdAt: now,
    updatedAt: now,
  };

  if (order.paymentStatus === 'paid') {
    deductInventoryForOrder(db, order);
  }

  db.orders.unshift(order);
  saveUserDb(userId, db);
  return { order, inventory: db.inventory };
}

export function updateOrder(
  userId: string,
  id: string,
  patch: {
    kitchenStatus?: KitchenStatus;
    paymentStatus?: PaymentStatus;
    paymentMethod?: PaymentMethod;
    discountType?: 'fixed' | 'percent';
    discountValue?: number;
    taxRate?: number;
    notes?: string;
    tableNumber?: string;
  }
): { order: Order; inventory: InventoryItem[] } | null {
  const db = loadUserDb(userId);
  const idx = db.orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;

  const existing = db.orders[idx];
  const discountType = patch.discountType ?? existing.discountType;
  const discountValue =
    typeof patch.discountValue === 'number'
      ? patch.discountValue
      : existing.discountValue;
  const taxRate =
    typeof patch.taxRate === 'number' ? patch.taxRate : existing.taxRate;

  const totals = calculateOrderTotals(
    existing.items,
    discountType,
    discountValue,
    taxRate
  );

  const updated: Order = {
    ...existing,
    ...patch,
    discountType,
    discountValue,
    taxRate,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    taxAmount: totals.taxAmount,
    total: totals.total,
    updatedAt: new Date().toISOString(),
  };

  if (
    updated.kitchenStatus === 'completed' ||
    updated.paymentStatus === 'paid'
  ) {
    deductInventoryForOrder(db, updated);
  }

  db.orders[idx] = updated;
  saveUserDb(userId, db);
  return { order: updated, inventory: db.inventory };
}

export function addMenuItem(userId: string, item: Omit<MenuItem, 'id'>): MenuItem {
  const db = loadUserDb(userId);
  const created: MenuItem = {
    ...item,
    id: `menu-${Date.now().toString(36)}`,
  };
  db.menu.unshift(created);
  saveUserDb(userId, db);
  return created;
}

export function updateMenuItem(
  userId: string,
  id: string,
  patch: Partial<MenuItem>
): MenuItem | null {
  const db = loadUserDb(userId);
  const idx = db.menu.findIndex((m) => m.id === id);
  if (idx === -1) return null;
  db.menu[idx] = { ...db.menu[idx], ...patch, id };
  saveUserDb(userId, db);
  return db.menu[idx];
}

export function deleteMenuItem(userId: string, id: string): boolean {
  const db = loadUserDb(userId);
  const prevLen = db.menu.length;
  db.menu = db.menu.filter((m) => m.id !== id);
  if (db.menu.length === prevLen) return false;
  saveUserDb(userId, db);
  return true;
}

export function addInventoryItem(
  userId: string,
  item: Omit<InventoryItem, 'id' | 'lastUpdated'>
): InventoryItem {
  const db = loadUserDb(userId);
  const created: InventoryItem = {
    ...item,
    id: `inv-${Date.now().toString(36)}`,
    lastUpdated: new Date().toISOString(),
  };
  db.inventory.unshift(created);
  saveUserDb(userId, db);
  return created;
}

export function updateInventoryItem(
  userId: string,
  id: string,
  patch: Partial<InventoryItem>
): InventoryItem | null {
  const db = loadUserDb(userId);
  const idx = db.inventory.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  db.inventory[idx] = {
    ...db.inventory[idx],
    ...patch,
    id,
    lastUpdated: new Date().toISOString(),
  };
  saveUserDb(userId, db);
  return db.inventory[idx];
}

export function deleteInventoryItem(userId: string, id: string): boolean {
  const db = loadUserDb(userId);
  const prevLen = db.inventory.length;
  db.inventory = db.inventory.filter((i) => i.id !== id);
  if (db.inventory.length === prevLen) return false;
  saveUserDb(userId, db);
  return true;
}

export function addExpense(userId: string, expense: Omit<Expense, 'id'>): Expense {
  const db = loadUserDb(userId);
  const created: Expense = {
    ...expense,
    id: `exp-${Date.now().toString(36)}`,
  };
  db.expenses.unshift(created);
  saveUserDb(userId, db);
  return created;
}

export function deleteExpense(userId: string, id: string): boolean {
  const db = loadUserDb(userId);
  const prevLen = db.expenses.length;
  db.expenses = db.expenses.filter((e) => e.id !== id);
  if (db.expenses.length === prevLen) return false;
  saveUserDb(userId, db);
  return true;
}

export function addStaffMember(
  userId: string,
  staff: Omit<StaffMember, 'id'>
): StaffMember {
  const db = loadUserDb(userId);
  const created: StaffMember = {
    ...staff,
    id: `st-${Date.now().toString(36)}`,
  };
  db.staff.push(created);
  saveUserDb(userId, db);
  return created;
}

export function updateStaffMember(
  userId: string,
  id: string,
  patch: Partial<StaffMember>
): StaffMember | null {
  const db = loadUserDb(userId);
  const idx = db.staff.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  db.staff[idx] = { ...db.staff[idx], ...patch, id };
  saveUserDb(userId, db);
  return db.staff[idx];
}

export function deleteStaffMember(userId: string, id: string): boolean {
  const db = loadUserDb(userId);
  const prevLen = db.staff.length;
  db.staff = db.staff.filter((s) => s.id !== id);
  if (db.staff.length === prevLen) return false;
  saveUserDb(userId, db);
  return true;
}

export function updateSettings(
  userId: string,
  patch: Partial<RestaurantSettings>
): RestaurantSettings {
  const db = loadUserDb(userId);
  db.settings = { ...db.settings, ...patch };
  saveUserDb(userId, db);
  return db.settings;
}
