import { BILL_KINDS, FREQUENCIES, MAX_AMOUNT, OVERALL_BUDGET, PAYMENT_METHODS } from '../data/constants.js';
import { isValidISODate, isValidMonth, todayISO } from './dateHelpers.js';

/*
 * Each validator returns { field: message }; an empty object means valid. Forms use
 * them for inline errors and the operations layer uses the same rules as a guard.
 */

/** Parse user input such as "12,500.50". Returns NaN for anything that is not a plain amount. */
export function parseAmount(input) {
  if (typeof input === 'number') return input;
  const cleaned = String(input ?? '').replace(/[,\s]/g, '');
  return /^\d+(\.\d{1,2})?$/.test(cleaned) ? Number(cleaned) : NaN;
}

function amountError(input, label = 'Amount') {
  if (input === '' || input === null || input === undefined) return `${label} is required.`;
  const value = parseAmount(input);
  if (!Number.isFinite(value)) return 'Enter a positive number with up to 2 decimals.';
  if (value <= 0) return `${label} must be greater than zero.`;
  if (value > MAX_AMOUNT) return `${label} is too large.`;
  return null;
}

function textError(value, label, max = 80) {
  const text = String(value ?? '').trim();
  if (!text) return `${label} is required.`;
  if (text.length > max) return `Keep it under ${max} characters.`;
  return null;
}

const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, message]) => message));

const categoryError = (categories, id, type) =>
  categories.some((category) => category.id === id && category.type === type) ? null : 'Choose a category.';

export function validatePastDate(value, today = todayISO()) {
  if (!isValidISODate(value)) return 'Choose a valid date.';
  if (value > today) return 'The date cannot be in the future.';
  if (value < '1970-01-01') return 'Choose a more recent date.';
  return null;
}

export function validateTransaction(values, { categories, today }) {
  return compact({
    title: textError(values.title, 'Title'),
    amount: amountError(values.amount),
    type: ['income', 'expense'].includes(values.type) ? null : 'Choose income or expense.',
    categoryId: categoryError(categories, values.categoryId, values.type),
    paymentMethod: PAYMENT_METHODS.includes(values.paymentMethod) ? null : 'Choose a payment method.',
    date: validatePastDate(values.date, today),
    description: String(values.description ?? '').length > 200 ? 'Keep it under 200 characters.' : null,
    notes: String(values.notes ?? '').length > 500 ? 'Keep it under 500 characters.' : null,
  });
}

export function validateBudget(values, { categories, budgets }) {
  const isOverall = values.categoryId === OVERALL_BUDGET;
  const duplicate = budgets.some(
    (budget) => budget.id !== values.id && budget.month === values.month && budget.categoryId === values.categoryId,
  );
  return compact({
    month: isValidMonth(values.month) ? null : 'Choose a month.',
    categoryId:
      (isOverall ? null : categoryError(categories, values.categoryId, 'expense')) ??
      (duplicate ? 'This budget already exists for the month. Edit it instead.' : null),
    amount: amountError(values.amount, 'Budget'),
  });
}

export function validateGoal(values, { today = todayISO(), isNew = false, available = Infinity } = {}) {
  const openingRaw = values.openingAmount;
  let openingError = null;
  if (isNew && openingRaw !== '' && openingRaw !== undefined && parseAmount(openingRaw) !== 0) {
    openingError = amountError(openingRaw);
    if (!openingError && parseAmount(openingRaw) > available) openingError = 'This is more than your available balance.';
  }
  return compact({
    name: textError(values.name, 'Goal name', 60),
    targetAmount: amountError(values.targetAmount, 'Target'),
    targetDate: !isValidISODate(values.targetDate)
      ? 'Choose a target date.'
      : isNew && values.targetDate <= today
        ? 'Choose a date in the future.'
        : null,
    description: String(values.description ?? '').length > 200 ? 'Keep it under 200 characters.' : null,
    openingAmount: openingError,
  });
}

export function validateGoalEntry(values, { today, limit }) {
  const isDeposit = values.type === 'deposit';
  let amount = amountError(values.amount);
  if (!amount && parseAmount(values.amount) > limit) {
    amount = isDeposit ? 'This is more than your available balance.' : 'This is more than the goal holds.';
  }
  return compact({ amount, date: validatePastDate(values.date, today) });
}

export function validateBill(values, { categories }) {
  return compact({
    name: textError(values.name, 'Bill name', 60),
    kind: BILL_KINDS[values.kind] ? null : 'Choose a type.',
    categoryId: categoryError(categories, values.categoryId, 'expense'),
    amount: amountError(values.amount),
    dueDate: isValidISODate(values.dueDate) ? null : 'Choose the next due date.',
    frequency: FREQUENCIES[values.frequency] ? null : 'Choose a billing frequency.',
    paymentMethod: PAYMENT_METHODS.includes(values.paymentMethod) ? null : 'Choose a payment method.',
  });
}

export function validateBillPayment(values, { today }) {
  return compact({
    amount: amountError(values.amount),
    paidOn: validatePastDate(values.paidOn, today),
    paymentMethod: PAYMENT_METHODS.includes(values.paymentMethod) ? null : 'Choose a payment method.',
  });
}

export function validateCategory(values, { categories }) {
  const name = String(values.name ?? '').trim().toLowerCase();
  const duplicate = categories.some(
    (category) => category.id !== values.id && category.type === values.type && category.name.toLowerCase() === name,
  );
  return compact({
    name: textError(values.name, 'Name', 40) ?? (duplicate ? 'A category with this name already exists.' : null),
    type: ['income', 'expense'].includes(values.type) ? null : 'Choose income or expense.',
    color: /^#[0-9a-f]{6}$/i.test(values.color ?? '') ? null : 'Choose a color.',
    icon: values.icon ? null : 'Choose an icon.',
  });
}

export function validateProfile(values) {
  return compact({
    name: textError(values.name, 'Full name', 60),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values.email ?? '').trim()) ? null : 'Enter a valid email address.',
  });
}
