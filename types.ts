
export enum UserRole {
  ADMIN = 'admin',
  CASHIER = 'cashier'
}

export interface User {
  id: string;
  username: string;
  password?: string;
  role: UserRole;
  name: string;
  employeeCode?: string;
}

export interface ProductUnit {
  name: string;
  multiplier: number;
  barcode?: string;
  price?: number; // Custom price for selling this unit
}

export interface Product {
  id: string;
  name: string;
  barcode: string;
  price: number;
  cost: number;
  stock: number;
  productionDate?: string; // ISO date string (YYYY-MM-DD)
  expiryDate?: string;     // ISO date string (YYYY-MM-DD)
  image?: string;          // base64 or url
  units?: ProductUnit[];
}

export interface StockMovement {
  id: string;
  productId: string;
  type: 'in' | 'out' | 'adjust'; // in: import, out: sales/loss, adjust: manual
  quantity: number; // calculated pieces
  unitName?: string;
  unitQuantity?: number;
  unitMultiplier?: number;
  previousStock?: number;
  date: string;
  note?: string;
}

export interface CartItem extends Product {
  quantity: number;
  discount: number; // percentage
  isReturned?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
}

export interface Sale {
  id: string;
  date: string; // ISO string
  items: CartItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paymentMethod: 'cash' | 'card' | 'split' | 'credit';
  cashierId: string;
  customerId?: string;
  customerName?: string;
}

export interface DebtPayment {
  id: string;
  customerId: string;
  amount: number;
  date: string; // ISO string
  note?: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  date: string; // ISO string
}

export interface Settings {
  storeName: string;
  currency: string;
  taxRate: number;
  language: 'en' | 'ar';
  theme: 'light' | 'dark';
  printHeader?: string;
  printFooter?: string;
  storeLogo?: string;
  receiptFormat: 'thermal' | 'a4';
}
