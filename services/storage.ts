import {
  Product,
  User,
  Sale,
  Customer,
  UserRole,
  Settings,
  DebtPayment,
  StockMovement,
  Expense,
} from "../types";

const STORAGE_KEYS = {
  PRODUCTS: "glasspos_products",
  USERS: "glasspos_users",
  SALES: "glasspos_sales",
  CUSTOMERS: "glasspos_customers",
  SETTINGS: "glasspos_settings",
  DEBT_PAYMENTS: "glasspos_debt_payments",
  STOCK_MOVEMENTS: "glasspos_stock_movements",
  EXPENSES: "glasspos_expenses",
};

const INITIAL_PRODUCTS: Product[] = [];

const INITIAL_USERS: User[] = [];

const INITIAL_CUSTOMERS: Customer[] = [
  { id: "1", name: "عميل عام", phone: "" },
];

const INITIAL_SETTINGS: Settings = {
  storeName: "كاشير",
  currency: "EGP",
  taxRate: 0,
  language: "ar",
  theme: "light",
  printHeader: "أهلاً بكم في متجرنا",
  printFooter: "شكراً لزيارتكم!",
  storeLogo: "",
  receiptFormat: "thermal",
};

// Helper to check if running in Electron
const isElectron = () => {
  return (
    typeof window !== "undefined" &&
    (window as any).process &&
    (window as any).process.type
  );
};

class StorageService {
  private ipcRenderer: any;

  constructor() {
    if (isElectron()) {
      try {
        const electron = (window as any).require("electron");
        this.ipcRenderer = electron.ipcRenderer;
        this.loadFromDisk();
      } catch (e) {
        console.error("Could not load electron ipc", e);
      }
    }
    this.init();
  }

  private loadFromDisk() {
    if (!this.ipcRenderer) return;

    try {
      const persistedData = this.ipcRenderer.sendSync("get-data-sync");
      if (persistedData) {
        if (persistedData.products)
          localStorage.setItem(
            STORAGE_KEYS.PRODUCTS,
            JSON.stringify(persistedData.products),
          );
        if (persistedData.users)
          localStorage.setItem(
            STORAGE_KEYS.USERS,
            JSON.stringify(persistedData.users),
          );
        if (persistedData.sales)
          localStorage.setItem(
            STORAGE_KEYS.SALES,
            JSON.stringify(persistedData.sales),
          );
        if (persistedData.customers)
          localStorage.setItem(
            STORAGE_KEYS.CUSTOMERS,
            JSON.stringify(persistedData.customers),
          );
        if (persistedData.settings)
          localStorage.setItem(
            STORAGE_KEYS.SETTINGS,
            JSON.stringify(persistedData.settings),
          );
        if (persistedData.debtPayments)
          localStorage.setItem(
            STORAGE_KEYS.DEBT_PAYMENTS,
            JSON.stringify(persistedData.debtPayments),
          );
        if (persistedData.expenses)
          localStorage.setItem(
            STORAGE_KEYS.EXPENSES,
            JSON.stringify(persistedData.expenses),
          );
      }
    } catch (e) {
      console.error("Failed to sync from disk", e);
    }
  }

  private persistToDisk() {
    if (!this.ipcRenderer) return;

    const dataBundle = {
      products: this.getProducts(),
      users: this.getUsers(),
      sales: this.getSales(),
      customers: this.getCustomers(),
      settings: this.getSettings(),
      debtPayments: this.getDebtPayments(),
      expenses: this.getExpenses(),
    };

    this.ipcRenderer.send("save-data", dataBundle);
  }

  private init() {
    if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
      localStorage.setItem(
        STORAGE_KEYS.PRODUCTS,
        JSON.stringify(INITIAL_PRODUCTS),
      );
    }
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      localStorage.setItem(
        STORAGE_KEYS.SETTINGS,
        JSON.stringify(INITIAL_SETTINGS),
      );
    }
    if (!localStorage.getItem(STORAGE_KEYS.SALES)) {
      localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CUSTOMERS)) {
      localStorage.setItem(
        STORAGE_KEYS.CUSTOMERS,
        JSON.stringify(INITIAL_CUSTOMERS),
      );
    }
    if (!localStorage.getItem(STORAGE_KEYS.DEBT_PAYMENTS)) {
      localStorage.setItem(STORAGE_KEYS.DEBT_PAYMENTS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.STOCK_MOVEMENTS)) {
      localStorage.setItem(STORAGE_KEYS.STOCK_MOVEMENTS, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.EXPENSES)) {
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify([]));
    }
  }

  getExpenses(): Expense[] {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.EXPENSES) || "[]");
  }

  addExpense(expense: Expense) {
    const expenses = this.getExpenses();
    const newExpense = { ...expense, id: Date.now().toString() };
    expenses.push(newExpense);
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
    this.persistToDisk();
    return newExpense;
  }

  deleteExpense(id: string) {
    const expenses = this.getExpenses().filter((e) => e.id !== id);
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
    this.persistToDisk();
  }

  updateExpense(updatedExpense: Expense) {
    const expenses = this.getExpenses();
    const index = expenses.findIndex((e) => e.id === updatedExpense.id);
    if (index >= 0) {
      expenses[index] = updatedExpense;
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
      this.persistToDisk();
      return true;
    }
    return false;
  }

  getProducts(): Product[] {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || "[]");
  }

  saveProduct(product: Product) {
    const products = this.getProducts();
    const index = products.findIndex((p) => p.id === product.id);
    if (index >= 0) {
      products[index] = product;
    } else {
      products.push({ ...product, id: Date.now().toString() });
    }
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.persistToDisk();
  }

  saveProducts(products: Product[]) {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.persistToDisk();
  }

  deleteProduct(id: string) {
    const products = this.getProducts().filter((p) => p.id !== id);
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.persistToDisk();
  }

  getSales(): Sale[] {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.SALES) || "[]");
  }

  addSale(sale: Sale) {
    const sales = this.getSales();
    sales.push(sale);
    localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(sales));

    const products = this.getProducts();
    sale.items.forEach((item) => {
      const pIndex = products.findIndex((p) => p.id === item.id);
      if (pIndex >= 0) {
        products[pIndex].stock -= item.quantity;
      }
    });
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.persistToDisk();
  }

  updateSale(updatedSale: Sale) {
    const sales = this.getSales();
    const index = sales.findIndex((s) => s.id === updatedSale.id);
    if (index >= 0) {
      sales[index] = updatedSale;
      localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(sales));
      this.persistToDisk();
    }
  }

  getUsers(): User[] {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || "[]");
  }

  saveUser(user: User) {
    const users = this.getUsers();
    const index = users.findIndex((u) => u.id === user.id);
    if (index >= 0) {
      users[index] = user;
    } else {
      users.push({ ...user, id: Date.now().toString() });
    }
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    this.persistToDisk();
  }

  deleteUser(id: string) {
    const users = this.getUsers().filter((u) => u.id !== id);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    this.persistToDisk();
  }

  getUser(username: string): User | undefined {
    const users = this.getUsers();
    return users.find((u) => u.username === username);
  }

  getSettings(): Settings {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEYS.SETTINGS) ||
        JSON.stringify(INITIAL_SETTINGS),
    );
  }

  saveSettings(settings: Settings) {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    this.persistToDisk();
  }

  getCustomers(): Customer[] {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.CUSTOMERS) || "[]");
  }

  saveCustomer(customer: Customer) {
    const customers = this.getCustomers();
    const index = customers.findIndex((c) => c.id === customer.id);
    if (index >= 0) {
      customers[index] = customer;
    } else {
      customers.push({ ...customer, id: Date.now().toString() });
    }
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    this.persistToDisk();
  }

  deleteCustomer(id: string) {
    const customers = this.getCustomers().filter((c) => c.id !== id);
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    this.persistToDisk();
  }

  getDebtPayments(): DebtPayment[] {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.DEBT_PAYMENTS) || "[]");
  }

  addDebtPayment(payment: DebtPayment) {
    const payments = this.getDebtPayments();
    payments.push(payment);
    localStorage.setItem(STORAGE_KEYS.DEBT_PAYMENTS, JSON.stringify(payments));
    this.persistToDisk();
  }

  getStockMovements(): StockMovement[] {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.STOCK_MOVEMENTS) || "[]");
  }

  addStockMovement(movement: StockMovement) {
    const movements = this.getStockMovements();
    movements.push(movement);
    localStorage.setItem(STORAGE_KEYS.STOCK_MOVEMENTS, JSON.stringify(movements));
    this.persistToDisk();
  }

  exportBackup(): string {
    const dataBundle = {
      products: this.getProducts(),
      users: this.getUsers(),
      sales: this.getSales(),
      customers: this.getCustomers(),
      settings: this.getSettings(),
      debtPayments: this.getDebtPayments(),
      stockMovements: this.getStockMovements(),
      expenses: this.getExpenses(),
    };
    return JSON.stringify(dataBundle);
  }

  importBackup(backupString: string): boolean {
    try {
      const parsedData = JSON.parse(backupString);
      if (parsedData && typeof parsedData === "object") {
        if (parsedData.products)
          localStorage.setItem(
            STORAGE_KEYS.PRODUCTS,
            JSON.stringify(parsedData.products),
          );
        if (parsedData.users)
          localStorage.setItem(
            STORAGE_KEYS.USERS,
            JSON.stringify(parsedData.users),
          );
        if (parsedData.sales)
          localStorage.setItem(
            STORAGE_KEYS.SALES,
            JSON.stringify(parsedData.sales),
          );
        if (parsedData.customers)
          localStorage.setItem(
            STORAGE_KEYS.CUSTOMERS,
            JSON.stringify(parsedData.customers),
          );
        if (parsedData.settings)
          localStorage.setItem(
            STORAGE_KEYS.SETTINGS,
            JSON.stringify(parsedData.settings),
          );
        if (parsedData.debtPayments)
          localStorage.setItem(
            STORAGE_KEYS.DEBT_PAYMENTS,
            JSON.stringify(parsedData.debtPayments),
          );
        if (parsedData.stockMovements)
          localStorage.setItem(
            STORAGE_KEYS.STOCK_MOVEMENTS,
            JSON.stringify(parsedData.stockMovements),
          );
        if (parsedData.expenses)
          localStorage.setItem(
            STORAGE_KEYS.EXPENSES,
            JSON.stringify(parsedData.expenses),
          );
        this.persistToDisk();
        return true;
      }
      return false;
    } catch (e) {
      console.error("Failed to import backup", e);
      return false;
    }
  }
}

export const storage = new StorageService();
