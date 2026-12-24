import { CURRENCIES, DATE_FORMATS, DEFAULT_SETTINGS, FALLBACK_CATEGORY, OVERALL_BUDGET } from '../data/constants.js';
import { createEmptyState, createInitialState, DEFAULT_CATEGORIES } from '../data/initialData.js';
import {
  validateBill,
  validateBudget,
  validateCategory,
  validateGoal,
  validateProfile,
  validateTransaction,
} from '../utils/validators.js';
import { isValidISODate } from '../utils/dateHelpers.js';

/*
 * The persistence boundary. Swap loadState/saveState for API calls to add a backend;
 * nothing else in the app touches LocalStorage.
 */
export const STORAGE_KEY = 'hisaab:data';
export const BACKUP_KEY = 'hisaab:unreadable-backup';
const VERSION = 1;

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isEmpty = (errors) => Object.keys(errors).length === 0;
const FAR_FUTURE = '9999-12-31';

function normalizeSettings(raw) {
  const source = isObject(raw) ? raw : {};
  const profile = { ...DEFAULT_SETTINGS.profile, ...(isObject(source.profile) ? source.profile : {}) };
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(profile.avatar ?? '')) profile.avatar = '';
  return {
    profile: isEmpty(validateProfile(profile)) ? profile : DEFAULT_SETTINGS.profile,
    currency: CURRENCIES[source.currency] ? source.currency : DEFAULT_SETTINGS.currency,
    dateFormat: DATE_FORMATS.includes(source.dateFormat) ? source.dateFormat : DEFAULT_SETTINGS.dateFormat,
    theme: ['light', 'dark', 'system'].includes(source.theme) ? source.theme : DEFAULT_SETTINGS.theme,
    notifications: Object.fromEntries(
      Object.entries(DEFAULT_SETTINGS.notifications).map(([key, fallback]) => [
        key,
        typeof source.notifications?.[key] === 'boolean' ? source.notifications[key] : fallback,
      ]),
    ),
  };
}

/**
 * Repair data from storage or a backup file: records that cannot be trusted are dropped
 * and counted, references to missing categories fall back to "Other".
 * Returns null when the input is not app data at all.
 */
export function normalizeState(raw) {
  if (!isObject(raw) || !Array.isArray(raw.transactions) || !Array.isArray(raw.categories)) return null;
  let dropped = 0;

  const keep = (list, isValid) => {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter((item) => {
      const valid = isObject(item) && typeof item.id === 'string' && !seen.has(item.id) && isValid(item);
      if (valid) seen.add(item.id);
      else dropped += 1;
      return valid;
    });
  };

  const categories = keep(raw.categories, (item) => isEmpty(validateCategory(item, { categories: [] })));
  for (const id of Object.values(FALLBACK_CATEGORY)) {
    if (!categories.some((category) => category.id === id)) {
      categories.push(DEFAULT_CATEGORIES.find((category) => category.id === id));
    }
  }
  const categoryFor = (id, type) =>
    id === OVERALL_BUDGET || categories.some((item) => item.id === id && item.type === type) ? id : FALLBACK_CATEGORY[type];
  const relink = (list, typeOf) =>
    (Array.isArray(list) ? list : []).map((item) =>
      isObject(item) ? { ...item, categoryId: categoryFor(item.categoryId, typeOf(item)) } : item,
    );
  const isMoney = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;

  const transactions = keep(
    relink(raw.transactions, ({ type }) => (type === 'income' ? 'income' : 'expense')),
    (item) => isMoney(item.amount) && isEmpty(validateTransaction(item, { categories, today: FAR_FUTURE })),
  );
  const transactionIds = new Set(transactions.map(({ id }) => id));

  const budgetSlots = new Set();
  const budgets = keep(relink(raw.budgets, () => 'expense'), (item) => {
    const slot = `${item.month}|${item.categoryId}`;
    if (budgetSlots.has(slot) || !isMoney(item.amount) || !isEmpty(validateBudget(item, { categories, budgets: [] }))) {
      return false;
    }
    budgetSlots.add(slot);
    return true;
  });

  const goals = keep(raw.goals, (item) => isMoney(item.targetAmount) && isEmpty(validateGoal(item))).map((goal) => ({
    ...goal,
    createdDate: isValidISODate(goal.createdDate) ? goal.createdDate : goal.targetDate,
    entries: keep(
      goal.entries,
      (entry) => isMoney(entry.amount) && isValidISODate(entry.date) && ['deposit', 'withdrawal'].includes(entry.type),
    ),
  }));

  const bills = keep(
    relink(raw.bills, () => 'expense'),
    (item) => isMoney(item.amount) && isEmpty(validateBill(item, { categories })),
  ).map((bill) => ({
    ...bill,
    dueDay: Number.isInteger(bill.dueDay) && bill.dueDay >= 1 && bill.dueDay <= 31 ? bill.dueDay : Number(bill.dueDate.slice(8)),
    payments: keep(
      bill.payments,
      (item) =>
        isMoney(item.amount) &&
        isValidISODate(item.periodDue) &&
        isValidISODate(item.paidOn) &&
        transactionIds.has(item.transactionId),
    ),
  }));
  const billIds = new Set(bills.map(({ id }) => id));

  const activity = (Array.isArray(raw.activity) ? raw.activity : []).filter(
    (item) =>
      isObject(item) &&
      typeof item.title === 'string' &&
      !Number.isNaN(Date.parse(item.at)) &&
      (item.amount === null || Number.isFinite(item.amount)),
  );

  return {
    dropped,
    state: {
      ...createEmptyState(normalizeSettings(raw.settings)),
      categories,
      transactions: transactions.map((item) => ({
        ...item,
        billId: billIds.has(item.billId) ? item.billId : null,
        createdAt: Number.isNaN(Date.parse(item.createdAt)) ? `${item.date}T00:00:00.000Z` : item.createdAt,
      })),
      budgets,
      goals,
      bills,
      activity,
    },
  };
}

/** Returns { state, notice }; `notice` explains any recovery that happened. */
export function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { state: createInitialState(), notice: 'unavailable' };
  }
  if (raw === null) return { state: createInitialState(), notice: null };

  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Handled below: anything that does not normalize is treated as unreadable.
  }
  const result = normalizeState(parsed);
  if (result && result.dropped === 0) return { state: result.state, notice: null };

  // Keep the original bytes before anything overwrites them.
  try {
    localStorage.setItem(BACKUP_KEY, raw);
  } catch {
    // Storage is full; recovery still continues in memory.
  }
  if (!result) return { state: createInitialState(), notice: 'reset' };
  return { state: result.state, notice: 'repaired' };
}

/** Returns false when the browser refuses the write (storage full or blocked). */
export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, ...state }));
    return true;
  } catch {
    return false;
  }
}

/** Notify when another tab changes the data. Returns an unsubscribe function. */
export function subscribeToExternalChanges(onChange) {
  const listener = (event) => {
    if (event.key !== STORAGE_KEY || event.newValue === null) return;
    try {
      const result = normalizeState(JSON.parse(event.newValue));
      if (result) onChange(result.state);
    } catch {
      // Ignore a partial or foreign write.
    }
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}
