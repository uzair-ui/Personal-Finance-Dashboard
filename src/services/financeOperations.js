import { FALLBACK_CATEGORY, OVERALL_BUDGET } from '../data/constants.js';
import { formatDate, nextOccurrence, toISO } from '../utils/dateHelpers.js';
import { roundMoney } from '../utils/formatCurrency.js';
import { createId } from '../utils/ids.js';
import {
  parseAmount,
  validateBill,
  validateBillPayment,
  validateBudget,
  validateCategory,
  validateGoal,
  validateGoalEntry,
  validateProfile,
  validateTransaction,
} from '../utils/validators.js';
import { balanceOf, goalSaved } from './financeCalculations.js';

/*
 * Every change to the data is a pure function: (state, payload, now) => new state.
 * Rules that must always hold live here, not in the UI. To add a backend, keep these
 * as the optimistic update and send the same payloads to the API.
 */

export class FinanceError extends Error {
  constructor(message, fields = {}) {
    super(message);
    this.name = 'FinanceError';
    this.fields = fields;
  }
}

const ACTIVITY_LIMIT = 60;

function assertValid(errors) {
  const [first] = Object.values(errors);
  if (first) throw new FinanceError(first, errors);
}

function find(list, id, label) {
  const record = list.find((item) => item.id === id);
  if (!record) throw new FinanceError(`This ${label} no longer exists.`);
  return record;
}

function assertNewId(list, id) {
  if (list.some((item) => item.id === id)) throw new FinanceError('This record was already saved.');
}

const replace = (list, record) => list.map((item) => (item.id === record.id ? record : item));
const without = (list, id) => list.filter((item) => item.id !== id);
const clean = (text) => String(text ?? '').trim();
const money = (input) => roundMoney(parseAmount(input));

function log(state, now, entity, action, title, amount = null) {
  const entry = { id: createId('ACT'), at: now.toISOString(), entity, action, title, amount };
  return { ...state, activity: [entry, ...state.activity].slice(0, ACTIVITY_LIMIT) };
}

/* ---------- Transactions ---------- */

const pickTransaction = (values) => ({
  title: clean(values.title),
  amount: money(values.amount),
  type: values.type,
  categoryId: values.categoryId,
  paymentMethod: values.paymentMethod,
  date: values.date,
  description: clean(values.description),
  notes: clean(values.notes),
});

export function addTransaction(state, values, now = new Date()) {
  assertValid(validateTransaction(values, { categories: state.categories, today: toISO(now) }));
  const id = values.id ?? createId('TXN');
  assertNewId(state.transactions, id);
  const transaction = { id, ...pickTransaction(values), billId: null, createdAt: now.toISOString() };
  return log(
    { ...state, transactions: [transaction, ...state.transactions] },
    now,
    transaction.type,
    'added',
    transaction.title,
    transaction.amount,
  );
}

export function updateTransaction(state, values, now = new Date()) {
  const existing = find(state.transactions, values.id, 'transaction');
  assertValid(validateTransaction(values, { categories: state.categories, today: toISO(now) }));
  if (existing.billId && values.type !== 'expense') {
    throw new FinanceError('A bill payment must stay an expense.', { type: 'A bill payment must stay an expense.' });
  }
  const transaction = { ...existing, ...pickTransaction(values) };
  // Keep the bill's payment history in step with its expense.
  const bills = existing.billId
    ? state.bills.map((bill) => ({
        ...bill,
        payments: bill.payments.map((payment) =>
          payment.transactionId === transaction.id
            ? {
                ...payment,
                amount: transaction.amount,
                paidOn: transaction.date,
                paymentMethod: transaction.paymentMethod,
              }
            : payment,
        ),
      }))
    : state.bills;
  return log(
    { ...state, bills, transactions: replace(state.transactions, transaction) },
    now,
    transaction.type,
    'updated',
    transaction.title,
    transaction.amount,
  );
}

export function deleteTransaction(state, { id }, now = new Date()) {
  const transaction = find(state.transactions, id, 'transaction');
  const bill = state.bills.find((item) => item.payments.some((payment) => payment.transactionId === id));
  // Removing a bill's expense also reopens the period it paid for.
  const next = bill
    ? { ...state, bills: replace(state.bills, reopenPeriod(bill, (payment) => payment.transactionId === id)) }
    : state;
  return log(
    { ...next, transactions: without(next.transactions, id) },
    now,
    transaction.type,
    'deleted',
    transaction.title,
    transaction.amount,
  );
}

/* ---------- Budgets ---------- */

const budgetName = (state, categoryId) =>
  categoryId === OVERALL_BUDGET
    ? 'Overall budget'
    : `${state.categories.find(({ id }) => id === categoryId)?.name ?? 'Category'} budget`;

export function addBudget(state, values, now = new Date()) {
  assertValid(validateBudget({ ...values, id: undefined }, state));
  const budget = {
    id: values.id ?? createId('BDG'),
    month: values.month,
    categoryId: values.categoryId,
    amount: money(values.amount),
  };
  assertNewId(state.budgets, budget.id);
  return log(
    { ...state, budgets: [...state.budgets, budget] },
    now,
    'budget',
    'added',
    budgetName(state, budget.categoryId),
    budget.amount,
  );
}

export function updateBudget(state, values, now = new Date()) {
  const existing = find(state.budgets, values.id, 'budget');
  assertValid(validateBudget(values, state));
  const budget = {
    ...existing,
    month: values.month,
    categoryId: values.categoryId,
    amount: money(values.amount),
  };
  return log(
    { ...state, budgets: replace(state.budgets, budget) },
    now,
    'budget',
    'updated',
    budgetName(state, budget.categoryId),
    budget.amount,
  );
}

export function deleteBudget(state, { id }, now = new Date()) {
  const budget = find(state.budgets, id, 'budget');
  return log(
    { ...state, budgets: without(state.budgets, id) },
    now,
    'budget',
    'deleted',
    budgetName(state, budget.categoryId),
    budget.amount,
  );
}

/** Copy a month's budgets, skipping any the target month already has. */
export function copyBudgets(state, { from, to }, now = new Date()) {
  const taken = new Set(state.budgets.filter(({ month }) => month === to).map(({ categoryId }) => categoryId));
  const copies = state.budgets
    .filter(({ month, categoryId }) => month === from && !taken.has(categoryId))
    .map((budget) => ({ ...budget, id: createId('BDG'), month: to }));
  if (!copies.length) throw new FinanceError('There are no budgets to copy from that month.');
  return log(
    { ...state, budgets: [...state.budgets, ...copies] },
    now,
    'budget',
    'added',
    `${copies.length} budgets copied`,
  );
}

/* ---------- Savings goals ---------- */

export function addGoal(state, values, now = new Date()) {
  const today = toISO(now);
  assertValid(validateGoal(values, { today, isNew: true, available: balanceOf(state).available }));
  const goal = {
    id: values.id ?? createId('GOL'),
    name: clean(values.name),
    targetAmount: money(values.targetAmount),
    targetDate: values.targetDate,
    createdDate: today,
    description: clean(values.description),
    entries: [],
  };
  assertNewId(state.goals, goal.id);
  const opening = values.openingAmount ? money(values.openingAmount) : 0;
  if (opening > 0) {
    goal.entries.push({ id: createId('SAV'), type: 'deposit', amount: opening, date: today, note: 'Opening amount' });
  }
  return log({ ...state, goals: [...state.goals, goal] }, now, 'goal', 'added', goal.name, goal.targetAmount);
}

export function updateGoal(state, values, now = new Date()) {
  const existing = find(state.goals, values.id, 'goal');
  assertValid(validateGoal(values));
  const goal = {
    ...existing,
    name: clean(values.name),
    targetAmount: money(values.targetAmount),
    targetDate: values.targetDate,
    description: clean(values.description),
  };
  return log({ ...state, goals: replace(state.goals, goal) }, now, 'goal', 'updated', goal.name, goal.targetAmount);
}

/** Deleting a goal releases its money: the available balance is derived from goals that exist. */
export function deleteGoal(state, { id }, now = new Date()) {
  const goal = find(state.goals, id, 'goal');
  return log({ ...state, goals: without(state.goals, id) }, now, 'goal', 'deleted', goal.name, goalSaved(goal));
}

export function moveGoalMoney(state, values, now = new Date()) {
  const goal = find(state.goals, values.goalId, 'goal');
  if (!['deposit', 'withdrawal'].includes(values.type)) throw new FinanceError('Choose to add or withdraw money.');
  const limit = values.type === 'deposit' ? balanceOf(state).available : goalSaved(goal);
  assertValid(validateGoalEntry(values, { today: toISO(now), limit }));
  const entry = {
    id: values.id ?? createId('SAV'),
    type: values.type,
    amount: money(values.amount),
    date: values.date,
    note: clean(values.note),
  };
  assertNewId(goal.entries, entry.id);
  return log(
    { ...state, goals: replace(state.goals, { ...goal, entries: [...goal.entries, entry] }) },
    now,
    'goal',
    entry.type === 'deposit' ? 'saved' : 'withdrew',
    goal.name,
    entry.amount,
  );
}

/* ---------- Bills ---------- */

const pickBill = (values) => ({
  name: clean(values.name),
  kind: values.kind,
  categoryId: values.categoryId,
  amount: money(values.amount),
  dueDate: values.dueDate,
  frequency: values.frequency,
  paymentMethod: values.paymentMethod,
});

function assertPeriodUnpaid(bill, dueDate) {
  if (bill.payments.some(({ periodDue }) => periodDue === dueDate)) {
    throw new FinanceError('The bill for that due date is already paid.', {
      dueDate: 'The bill for that due date is already paid.',
    });
  }
}

/** First due date after `from` that has no payment yet. */
function nextUnpaidDue(bill, from) {
  const paid = new Set(bill.payments.map(({ periodDue }) => periodDue));
  let due = nextOccurrence(from, bill.frequency, bill.dueDay);
  while (paid.has(due)) due = nextOccurrence(due, bill.frequency, bill.dueDay);
  return due;
}

function reopenPeriod(bill, matches) {
  const payment = bill.payments.find(matches);
  return {
    ...bill,
    payments: bill.payments.filter((item) => item !== payment),
    dueDate: payment.periodDue < bill.dueDate ? payment.periodDue : bill.dueDate,
  };
}

export function addBill(state, values, now = new Date()) {
  assertValid(validateBill(values, state));
  const bill = {
    id: values.id ?? createId('BIL'),
    ...pickBill(values),
    dueDay: values.dueDay ?? Number(values.dueDate.slice(8)),
    payments: [],
    createdAt: now.toISOString(),
  };
  assertNewId(state.bills, bill.id);
  return log({ ...state, bills: [...state.bills, bill] }, now, 'bill', 'added', bill.name, bill.amount);
}

export function updateBill(state, values, now = new Date()) {
  const existing = find(state.bills, values.id, 'bill');
  assertValid(validateBill(values, state));
  assertPeriodUnpaid(existing, values.dueDate);
  const bill = {
    ...existing,
    ...pickBill(values),
    dueDay: values.dueDate === existing.dueDate ? existing.dueDay : Number(values.dueDate.slice(8)),
  };
  return log({ ...state, bills: replace(state.bills, bill) }, now, 'bill', 'updated', bill.name, bill.amount);
}

/** Past payments are real spending, so their expenses stay when the bill goes. */
export function deleteBill(state, { id }, now = new Date()) {
  const bill = find(state.bills, id, 'bill');
  const transactions = state.transactions.map((item) => (item.billId === id ? { ...item, billId: null } : item));
  return log({ ...state, transactions, bills: without(state.bills, id) }, now, 'bill', 'deleted', bill.name, bill.amount);
}

/**
 * Record a payment once per due date. The caller names the period it means to pay, so a
 * repeated or stale click can never pay twice or roll into the next cycle.
 */
export function payBill(state, values, now = new Date()) {
  const bill = find(state.bills, values.billId, 'bill');
  assertPeriodUnpaid(bill, values.periodDue);
  if (values.periodDue !== bill.dueDate) throw new FinanceError('This bill changed. Reopen it and try again.');
  const details = {
    amount: values.amount ?? bill.amount,
    paidOn: values.paidOn ?? toISO(now),
    paymentMethod: values.paymentMethod ?? bill.paymentMethod,
  };
  assertValid(validateBillPayment(details, { today: toISO(now) }));
  const transaction = {
    id: values.transactionId ?? createId('TXN'),
    title: bill.name,
    amount: money(details.amount),
    type: 'expense',
    categoryId: bill.categoryId,
    paymentMethod: details.paymentMethod,
    date: details.paidOn,
    description: `Bill due ${formatDate(bill.dueDate)}`,
    notes: '',
    billId: bill.id,
    createdAt: now.toISOString(),
  };
  assertNewId(state.transactions, transaction.id);
  const paid = {
    ...bill,
    payments: [
      ...bill.payments,
      {
        id: createId('PAY'),
        periodDue: bill.dueDate,
        paidOn: transaction.date,
        amount: transaction.amount,
        paymentMethod: transaction.paymentMethod,
        transactionId: transaction.id,
      },
    ],
  };
  paid.dueDate = nextUnpaidDue(paid, bill.dueDate);
  return log(
    { ...state, bills: replace(state.bills, paid), transactions: [transaction, ...state.transactions] },
    now,
    'bill',
    'paid',
    bill.name,
    transaction.amount,
  );
}

export function undoBillPayment(state, { billId, paymentId }, now = new Date()) {
  const bill = find(state.bills, billId, 'bill');
  const payment = find(bill.payments, paymentId, 'payment');
  return log(
    {
      ...state,
      bills: replace(state.bills, reopenPeriod(bill, ({ id }) => id === paymentId)),
      transactions: without(state.transactions, payment.transactionId),
    },
    now,
    'bill',
    'reopened',
    bill.name,
    payment.amount,
  );
}

/* ---------- Categories ---------- */

export const isFallbackCategory = (id) => Object.values(FALLBACK_CATEGORY).includes(id);

export function categoryUsage(state, id) {
  const count = (list) => list.filter(({ categoryId }) => categoryId === id).length;
  const usage = {
    transactions: count(state.transactions),
    budgets: count(state.budgets),
    bills: count(state.bills),
  };
  return { ...usage, total: usage.transactions + usage.budgets + usage.bills };
}

export function addCategory(state, values, now = new Date()) {
  assertValid(validateCategory({ ...values, id: undefined }, state));
  const category = {
    id: values.id ?? createId('CAT'),
    name: clean(values.name),
    type: values.type,
    icon: values.icon,
    color: values.color,
  };
  assertNewId(state.categories, category.id);
  return log({ ...state, categories: [...state.categories, category] }, now, 'category', 'added', category.name);
}

/** Records point at the category ID, so a rename shows everywhere. The type is fixed. */
export function updateCategory(state, values, now = new Date()) {
  const existing = find(state.categories, values.id, 'category');
  assertValid(validateCategory({ ...values, type: existing.type }, state));
  const category = { ...existing, name: clean(values.name), icon: values.icon, color: values.color };
  return log(
    { ...state, categories: replace(state.categories, category) },
    now,
    'category',
    'updated',
    category.name,
  );
}

/** Everything that used the category moves to a replacement first; nothing is orphaned. */
export function deleteCategory(state, { id, replacementId }, now = new Date()) {
  const category = find(state.categories, id, 'category');
  if (isFallbackCategory(id)) throw new FinanceError(`${category.name} is built in and cannot be deleted.`);
  const target = find(state.categories, replacementId ?? FALLBACK_CATEGORY[category.type], 'replacement category');
  if (target.id === id || target.type !== category.type) {
    throw new FinanceError('Choose another category of the same type.');
  }
  const move = (list) => list.map((item) => (item.categoryId === id ? { ...item, categoryId: target.id } : item));

  // If the replacement already has a budget that month, the two amounts are combined.
  const budgets = [];
  for (const budget of move(state.budgets)) {
    const index = budgets.findIndex(
      (item) => item.month === budget.month && item.categoryId === budget.categoryId,
    );
    if (index === -1) budgets.push(budget);
    else budgets[index] = { ...budgets[index], amount: roundMoney(budgets[index].amount + budget.amount) };
  }
  return log(
    {
      ...state,
      categories: without(state.categories, id),
      transactions: move(state.transactions),
      bills: move(state.bills),
      budgets,
    },
    now,
    'category',
    'deleted',
    category.name,
  );
}

/* ---------- Settings ---------- */

export function updateSettings(state, changes) {
  if (changes.profile) assertValid(validateProfile(changes.profile));
  return { ...state, settings: { ...state.settings, ...changes } };
}

/**
 * Switch currency. With a rate, every stored amount is converted
 * (1 unit of the new currency = `rate` units of the old one); without one, only the label changes.
 */
export function changeCurrency(state, { currency, rate = null }) {
  const settings = { ...state.settings, currency };
  if (rate === null) return { ...state, settings };
  if (!(Number.isFinite(rate) && rate > 0)) throw new FinanceError('Enter an exchange rate greater than zero.');
  const convert = (item) => ({ ...item, amount: Math.max(0.01, roundMoney(item.amount / rate)) });
  return {
    ...state,
    settings,
    transactions: state.transactions.map(convert),
    budgets: state.budgets.map(convert),
    bills: state.bills.map((bill) => ({ ...convert(bill), payments: bill.payments.map(convert) })),
    goals: state.goals.map((goal) => ({
      ...goal,
      targetAmount: Math.max(0.01, roundMoney(goal.targetAmount / rate)),
      entries: goal.entries.map(convert),
    })),
    activity: state.activity.map((entry) => (entry.amount === null ? entry : convert(entry))),
  };
}

export const replaceState = (_state, next) => next;
