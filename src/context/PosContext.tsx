import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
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
  UserRole,
} from '../types/pos';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  restaurantName: string;
  createdAt: string;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface PosContextValue {
  authUser: AuthUser | null;
  authChecked: boolean;
  authBusy: boolean;
  db: PosDatabase | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  activeStaff: StaffMember | null;
  activeRole: UserRole;
  receiptOrder: Order | null;
  setReceiptOrder: (order: Order | null) => void;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    restaurantName: string;
    recoveryPin: string;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  login: (payload: {
    email: string;
    password: string;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  forgotPassword: (payload: {
    email: string;
    recoveryPin: string;
    newPassword: string;
  }) => Promise<{ ok: true; message: string } | { ok: false; error: string }>;
  logout: () => Promise<void>;
  switchStaff: (staffId: string) => void;
  switchRoleQuick: (role: UserRole) => void;
  createOrder: (payload: {
    orderType: 'dine-in' | 'takeaway';
    tableNumber?: string;
    customerName?: string;
    items: OrderItem[];
    notes?: string;
    discountType: 'fixed' | 'percent';
    discountValue: number;
    taxRate: number;
    paymentStatus: PaymentStatus;
    paymentMethod?: PaymentMethod;
  }) => Promise<Order | null>;
  updateOrder: (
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
  ) => Promise<Order | null>;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => Promise<boolean>;
  updateMenuItem: (id: string, patch: Partial<MenuItem>) => Promise<boolean>;
  deleteMenuItem: (id: string) => Promise<boolean>;
  addInventoryItem: (
    item: Omit<InventoryItem, 'id' | 'lastUpdated'>
  ) => Promise<boolean>;
  updateInventoryItem: (
    id: string,
    patch: Partial<InventoryItem>
  ) => Promise<boolean>;
  deleteInventoryItem: (id: string) => Promise<boolean>;
  addExpense: (expense: Omit<Expense, 'id'>) => Promise<boolean>;
  deleteExpense: (id: string) => Promise<boolean>;
  addStaffMember: (staff: Omit<StaffMember, 'id'>) => Promise<boolean>;
  updateStaffMember: (
    id: string,
    patch: Partial<StaffMember>
  ) => Promise<boolean>;
  deleteStaffMember: (id: string) => Promise<boolean>;
  updateSettings: (patch: Partial<RestaurantSettings>) => Promise<boolean>;
  resetDemoData: () => Promise<boolean>;
  reloadWorkspace: () => Promise<void>;
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({ children }: { children: React.ReactNode }) {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const authTokenRef = useRef<string | null>(null);

  const [db, setDb] = useState<PosDatabase | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeStaffId, setActiveStaffId] = useState<string>('st-admin');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const apiFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const headers = new Headers(options.headers);
      headers.set('X-Requested-With', 'XMLHttpRequest');
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (authTokenRef.current) {
        headers.set('Authorization', `Bearer ${authTokenRef.current}`);
      }
      const res = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
      });
      if (res.status === 401 && url !== '/api/auth/me' && !url.startsWith('/api/auth/')) {
        authTokenRef.current = null;
        setAuthUser(null);
        setDb(null);
      }
      return res;
    },
    []
  );

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/state');
      if (!res.ok) {
        throw new Error('Unable to load your restaurant workspace.');
      }
      const data = (await res.json()) as PosDatabase;
      setDb(data);
      setActiveStaffId(data.staff[0]?.id || 'st-admin');
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to connect to server'
      );
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const res = await apiFetch('/api/auth/me');
        if (res.ok && active) {
          const data = (await res.json()) as { user: AuthUser };
          setAuthUser(data.user);
          await loadWorkspace();
        }
      } catch {
        // Not authenticated
      } finally {
        if (active) setAuthChecked(true);
      }
    }
    checkSession();
    return () => {
      active = false;
    };
  }, [apiFetch, loadWorkspace]);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      restaurantName: string;
      recoveryPin: string;
    }) => {
      setAuthBusy(true);
      try {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false as const,
            error: data.error || 'Registration failed. Please try again.',
          };
        }
        authTokenRef.current = data.token || null;
        setAuthUser(data.user);
        await loadWorkspace();
        notify(`Welcome, ${data.user.name}. Your POS workspace is ready.`);
        return { ok: true as const };
      } catch {
        return {
          ok: false as const,
          error: 'Network error while creating your account.',
        };
      } finally {
        setAuthBusy(false);
      }
    },
    [apiFetch, loadWorkspace, notify]
  );

  const login = useCallback(
    async (payload: { email: string; password: string }) => {
      setAuthBusy(true);
      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false as const,
            error: data.error || 'Invalid email or password.',
          };
        }
        authTokenRef.current = data.token || null;
        setAuthUser(data.user);
        await loadWorkspace();
        notify(`Signed in to ${data.user.restaurantName}`);
        return { ok: true as const };
      } catch {
        return {
          ok: false as const,
          error: 'Network error while signing in.',
        };
      } finally {
        setAuthBusy(false);
      }
    },
    [apiFetch, loadWorkspace, notify]
  );

  const forgotPassword = useCallback(
    async (payload: {
      email: string;
      recoveryPin: string;
      newPassword: string;
    }) => {
      setAuthBusy(true);
      try {
        const res = await apiFetch('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false as const,
            error: data.error || 'Unable to reset password.',
          };
        }
        return {
          ok: true as const,
          message:
            data.message || 'Password updated. Please sign in with your new password.',
        };
      } catch {
        return {
          ok: false as const,
          error: 'Network error while resetting password.',
        };
      } finally {
        setAuthBusy(false);
      }
    },
    [apiFetch]
  );

  const logout = useCallback(async () => {
    setAuthBusy(true);
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session state regardless
    } finally {
      authTokenRef.current = null;
      setAuthUser(null);
      setDb(null);
      setReceiptOrder(null);
      setError(null);
      setAuthBusy(false);
      notify('Signed out safely.', 'info');
    }
  }, [apiFetch, notify]);

  const activeStaff =
    db?.staff.find((s) => s.id === activeStaffId && s.active) ||
    db?.staff.find((s) => s.active) ||
    db?.staff[0] ||
    null;

  const activeRole: UserRole = activeStaff?.role ?? 'admin';

  const switchStaff = useCallback((staffId: string) => {
    setActiveStaffId(staffId);
  }, []);

  const switchRoleQuick = useCallback(
    (role: UserRole) => {
      if (!db) return;
      const match =
        db.staff.find((s) => s.role === role && s.active) ||
        db.staff.find((s) => s.role === role);
      if (match) {
        switchStaff(match.id);
        notify(`Switched to ${match.name} (${role.toUpperCase()})`, 'info');
      }
    },
    [db, switchStaff, notify]
  );

  const createOrder = useCallback(
    async (payload: {
      orderType: 'dine-in' | 'takeaway';
      tableNumber?: string;
      customerName?: string;
      items: OrderItem[];
      notes?: string;
      discountType: 'fixed' | 'percent';
      discountValue: number;
      taxRate: number;
      paymentStatus: PaymentStatus;
      paymentMethod?: PaymentMethod;
    }) => {
      if (!db) return null;
      setBusy(true);
      try {
        const res = await apiFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            branchId: db.settings.activeBranchId,
            waiterName:
              activeStaff?.role === 'waiter' || activeStaff?.role === 'admin'
                ? activeStaff.name
                : undefined,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to place order');
        }
        const data = (await res.json()) as {
          order: Order;
          inventory: InventoryItem[];
        };
        setDb((prev) =>
          prev
            ? {
                ...prev,
                orders: [data.order, ...prev.orders],
                inventory: data.inventory,
                nextOrderSeq: prev.nextOrderSeq + 1,
              }
            : prev
        );
        notify(
          `${data.order.orderNumber} sent to kitchen${
            data.order.paymentStatus === 'paid' ? ' & marked paid' : ''
          }`
        );
        return data.order;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Order creation failed',
          'error'
        );
        return null;
      } finally {
        setBusy(false);
      }
    },
    [db, activeStaff, apiFetch, notify]
  );

  const updateOrder = useCallback(
    async (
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
    ) => {
      if (!db) return null;
      setBusy(true);
      try {
        const res = await apiFetch(`/api/orders/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error('Failed to update order');
        const data = (await res.json()) as {
          order: Order;
          inventory: InventoryItem[];
        };
        setDb((prev) =>
          prev
            ? {
                ...prev,
                orders: prev.orders.map((o) => (o.id === id ? data.order : o)),
                inventory: data.inventory,
              }
            : prev
        );
        return data.order;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Could not update order',
          'error'
        );
        return null;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const addMenuItem = useCallback(
    async (item: Omit<MenuItem, 'id'>) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch('/api/menu', {
          method: 'POST',
          body: JSON.stringify(item),
        });
        if (!res.ok) throw new Error('Failed to add menu item');
        const created = (await res.json()) as MenuItem;
        setDb((prev) => (prev ? { ...prev, menu: [created, ...prev.menu] } : prev));
        notify(`Added "${created.name}" to menu`);
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Add failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const updateMenuItem = useCallback(
    async (id: string, patch: Partial<MenuItem>) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch(`/api/menu/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error('Failed to update menu item');
        const updated = (await res.json()) as MenuItem;
        setDb((prev) =>
          prev
            ? { ...prev, menu: prev.menu.map((m) => (m.id === id ? updated : m)) }
            : prev
        );
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Update failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const deleteMenuItem = useCallback(
    async (id: string) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch(`/api/menu/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete menu item');
        setDb((prev) =>
          prev ? { ...prev, menu: prev.menu.filter((m) => m.id !== id) } : prev
        );
        notify('Menu item removed');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Delete failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const addInventoryItem = useCallback(
    async (item: Omit<InventoryItem, 'id' | 'lastUpdated'>) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch('/api/inventory', {
          method: 'POST',
          body: JSON.stringify(item),
        });
        if (!res.ok) throw new Error('Failed to add ingredient');
        const created = (await res.json()) as InventoryItem;
        setDb((prev) =>
          prev ? { ...prev, inventory: [created, ...prev.inventory] } : prev
        );
        notify(`Added "${created.name}" to inventory`);
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Add failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const updateInventoryItem = useCallback(
    async (id: string, patch: Partial<InventoryItem>) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch(`/api/inventory/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error('Failed to update stock');
        const updated = (await res.json()) as InventoryItem;
        setDb((prev) =>
          prev
            ? {
                ...prev,
                inventory: prev.inventory.map((i) => (i.id === id ? updated : i)),
              }
            : prev
        );
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Update failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const deleteInventoryItem = useCallback(
    async (id: string) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch(`/api/inventory/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete ingredient');
        setDb((prev) =>
          prev
            ? { ...prev, inventory: prev.inventory.filter((i) => i.id !== id) }
            : prev
        );
        notify('Ingredient deleted');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Delete failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const addExpense = useCallback(
    async (expense: Omit<Expense, 'id'>) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch('/api/expenses', {
          method: 'POST',
          body: JSON.stringify(expense),
        });
        if (!res.ok) throw new Error('Failed to record expense');
        const created = (await res.json()) as Expense;
        setDb((prev) =>
          prev ? { ...prev, expenses: [created, ...prev.expenses] } : prev
        );
        notify(`Recorded expense: ${created.title}`);
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch(`/api/expenses/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to remove expense');
        setDb((prev) =>
          prev
            ? { ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }
            : prev
        );
        notify('Expense removed');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Delete failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const addStaffMember = useCallback(
    async (staff: Omit<StaffMember, 'id'>) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch('/api/staff', {
          method: 'POST',
          body: JSON.stringify(staff),
        });
        if (!res.ok) throw new Error('Failed to add staff member');
        const created = (await res.json()) as StaffMember;
        setDb((prev) =>
          prev ? { ...prev, staff: [...prev.staff, created] } : prev
        );
        notify(`Added staff member: ${created.name}`);
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const updateStaffMember = useCallback(
    async (id: string, patch: Partial<StaffMember>) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch(`/api/staff/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error('Failed to update staff');
        const updated = (await res.json()) as StaffMember;
        setDb((prev) =>
          prev
            ? { ...prev, staff: prev.staff.map((s) => (s.id === id ? updated : s)) }
            : prev
        );
        notify('Staff member updated');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Update failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const deleteStaffMember = useCallback(
    async (id: string) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch(`/api/staff/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete staff');
        setDb((prev) =>
          prev ? { ...prev, staff: prev.staff.filter((s) => s.id !== id) } : prev
        );
        notify('Staff member removed');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Delete failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const updateSettings = useCallback(
    async (patch: Partial<RestaurantSettings>) => {
      if (!db) return false;
      setBusy(true);
      try {
        const res = await apiFetch('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error('Failed to update settings');
        const updated = (await res.json()) as RestaurantSettings;
        setDb((prev) => (prev ? { ...prev, settings: updated } : prev));
        notify('Restaurant settings saved');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Save failed', 'error');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [db, apiFetch, notify]
  );

  const resetDemoData = useCallback(async () => {
    setBusy(true);
    try {
      const res = await apiFetch('/api/demo/reset', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to reset demo data');
      const fresh = (await res.json()) as PosDatabase;
      setDb(fresh);
      notify('Workspace reset to initial starter dataset');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reset failed', 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }, [apiFetch, notify]);

  return (
    <PosContext.Provider
      value={{
        authUser,
        authChecked,
        authBusy,
        db,
        loading,
        busy,
        error,
        activeStaff,
        activeRole,
        receiptOrder,
        setReceiptOrder,
        register,
        login,
        forgotPassword,
        logout,
        switchStaff,
        switchRoleQuick,
        createOrder,
        updateOrder,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        addInventoryItem,
        updateInventoryItem,
        deleteInventoryItem,
        addExpense,
        deleteExpense,
        addStaffMember,
        updateStaffMember,
        deleteStaffMember,
        updateSettings,
        resetDemoData,
        reloadWorkspace: loadWorkspace,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </PosContext.Provider>
  );
}

export function usePos() {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos must be used inside PosProvider');
  return ctx;
}
