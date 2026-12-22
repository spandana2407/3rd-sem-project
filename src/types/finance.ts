export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';
export type ThemeMode = 'light' | 'dark';
export type TransactionType = 'income' | 'expense';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Education',
  'Transport',
  'Entertainment',
  'Bills',
  'Healthcare',
  'Others',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Scholarship',
  'Investments',
  'Rental',
  'Gift',
  'Other Income',
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type TransactionCategory = ExpenseCategory | IncomeCategory;

export const PAYMENT_METHODS = [
  'Cash',
  'Bank Transfer',
  'UPI',
  'Debit Card',
  'Credit Card',
  'Wallet',
  'Other',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const GOAL_CATEGORIES = [
  'Emergency Fund',
  'Education',
  'Travel',
  'Home',
  'Vehicle',
  'Gadget',
  'Health',
  'Retirement',
  'Other',
] as const;

export type GoalCategory = (typeof GOAL_CATEGORIES)[number];

// Synced verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MIN: 3,
  EMAIL_MAX: 160,
  DESCRIPTION_MIN: 1,
  DESCRIPTION_MAX: 140,
  GOAL_TITLE_MIN: 1,
  GOAL_TITLE_MAX: 80,
  GOAL_NOTES_MAX: 200,
  AMOUNT_MAX: 100000000,
  ALERT_THRESHOLD_MIN: 50,
  ALERT_THRESHOLD_MAX: 100,
} as const;

export const PATTERNS = {
  ID: /^[a-zA-Z0-9_-]+$/,
  ISO_DATE: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  YEAR_MONTH: /^[0-9]{4}-[0-9]{2}$/,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  monthlySavingsTarget: number;
  theme: ThemeMode;
  demoSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  category: TransactionCategory;
  description: string;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BudgetRecord {
  id: string;
  ownerId: string;
  month: string; // YYYY-MM
  category: ExpenseCategory;
  limit: number;
  alertThreshold: number; // 50-100
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavingsGoalRecord {
  id: string;
  ownerId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  category: GoalCategory;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NavSection =
  | 'dashboard'
  | 'income'
  | 'expenses'
  | 'budgets'
  | 'goals'
  | 'literacy'
  | 'calculators'
  | 'reports'
  | 'profile';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

export interface AppNotification {
  id: string;
  severity: 'warning' | 'danger' | 'info';
  title: string;
  message: string;
  section: NavSection;
}

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#0f766e',
  Shopping: '#2563eb',
  Education: '#0a1f3d',
  Transport: '#0284c7',
  Entertainment: '#4f46e5',
  Bills: '#d97706',
  Healthcare: '#dc2626',
  Others: '#64748b',
  Salary: '#16a34a',
  Freelance: '#0d9488',
  Business: '#0f766e',
  Scholarship: '#2563eb',
  Investments: '#15803d',
  Rental: '#0369a1',
  Gift: '#6366f1',
  'Other Income': '#475569',
};

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; locale: string; label: string }> = {
  USD: { symbol: '$', locale: 'en-US', label: 'US Dollar ($)' },
  INR: { symbol: '₹', locale: 'en-IN', label: 'Indian Rupee (₹)' },
  EUR: { symbol: '€', locale: 'de-DE', label: 'Euro (€)' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'British Pound (£)' },
};
