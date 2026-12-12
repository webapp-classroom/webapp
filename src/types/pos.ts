export type UserRole = 'admin' | 'cashier' | 'waiter' | 'kitchen';

export type MenuCategory =
  | 'Burgers'
  | 'Pizza'
  | 'Biryani'
  | 'Karahi'
  | 'BBQ'
  | 'Drinks'
  | 'Sides';

export type OrderType = 'dine-in' | 'takeaway';

export type KitchenStatus = 'new' | 'preparing' | 'ready' | 'completed';

export type PaymentStatus = 'unpaid' | 'paid';

export type PaymentMethod =
  | 'cash'
  | 'card'
  | 'easypaisa'
  | 'jazzcash'
  | 'bank_transfer';

export type DiscountType = 'fixed' | 'percent';

export interface Branch {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  taxRate: number;
  srbNumber: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: UserRole;
  pin: string;
  branchId: string;
  active: boolean;
  shiftLabel: string;
  phone: string;
}

export interface RecipeIngredient {
  ingredientId: string;
  quantity: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: MenuCategory;
  imageUrl?: string;
  available: boolean;
  prepTimeMins: number;
  recipe: RecipeIngredient[];
}

export interface InventoryItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  costPerUnit: number;
  category: string;
  lastUpdated: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  branchId: string;
  orderType: OrderType;
  tableNumber?: string;
  customerName?: string;
  waiterName?: string;
  items: OrderItem[];
  notes?: string;
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  kitchenStatus: KitchenStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  inventoryDeducted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  branchId: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  notes?: string;
}

export interface RestaurantSettings {
  restaurantName: string;
  activeBranchId: string;
  currencySymbol: string;
  defaultTaxRate: number;
  receiptFooter: string;
}

export interface PosDatabase {
  settings: RestaurantSettings;
  branches: Branch[];
  staff: StaffMember[];
  menu: MenuItem[];
  inventory: InventoryItem[];
  orders: Order[];
  expenses: Expense[];
  nextOrderSeq: number;
}
