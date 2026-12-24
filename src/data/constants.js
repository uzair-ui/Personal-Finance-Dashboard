export const PAYMENT_METHODS = [
  'Cash',
  'Bank Transfer',
  'Debit Card',
  'Credit Card',
  'JazzCash',
  'Easypaisa',
  'Other',
];

export const CURRENCIES = {
  PKR: { name: 'Pakistani Rupee', prefix: 'Rs. ' },
  USD: { name: 'US Dollar', prefix: '$' },
  EUR: { name: 'Euro', prefix: '€' },
  GBP: { name: 'British Pound', prefix: '£' },
  AED: { name: 'UAE Dirham', prefix: 'AED ' },
  SAR: { name: 'Saudi Riyal', prefix: 'SAR ' },
  INR: { name: 'Indian Rupee', prefix: '₹' },
  CAD: { name: 'Canadian Dollar', prefix: 'CA$' },
  AUD: { name: 'Australian Dollar', prefix: 'A$' },
};

export const DATE_FORMATS = ['dd MMM yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'];

export const FREQUENCIES = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

export const BILL_KINDS = { bill: 'Bill', subscription: 'Subscription' };

export const BUDGET_WARNING_AT = 80;
export const BILL_REMINDER_DAYS = 7;
export const MAX_AMOUNT = 999_999_999.99;

/** Pseudo-category for a month-wide spending limit. */
export const OVERALL_BUDGET = 'overall';

/** Built-in categories that catch records whose own category disappears. */
export const FALLBACK_CATEGORY = { income: 'cat-other-income', expense: 'cat-other-expenses' };

export const CATEGORY_COLORS = [
  '#2f63c8',
  '#0b8f9c',
  '#067a5b',
  '#6b8e23',
  '#c98a00',
  '#e06a2b',
  '#d64550',
  '#cf4f8b',
  '#8455c9',
  '#5b6bd6',
  '#8a6248',
  '#66758c',
];

export const DEFAULT_SETTINGS = {
  profile: { name: 'Ahmed Raza', email: 'ahmed.raza@example.com', avatar: '' },
  currency: 'PKR',
  dateFormat: 'dd MMM yyyy',
  theme: 'light',
  notifications: { budgetAlerts: true, billReminders: true, goalUpdates: true },
};
