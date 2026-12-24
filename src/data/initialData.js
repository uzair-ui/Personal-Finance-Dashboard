import { addMonthsAnchored, monthKey, shiftDays, shiftMonth, toISO } from '../utils/dateHelpers.js';
import {
  addBill,
  addBudget,
  addGoal,
  addTransaction,
  moveGoalMoney,
  payBill,
} from '../services/financeOperations.js';
import { DEFAULT_SETTINGS } from './constants.js';

export const DEFAULT_CATEGORIES = [
  { id: 'cat-salary', name: 'Salary', type: 'income', icon: 'briefcase', color: '#067a5b' },
  { id: 'cat-freelancing', name: 'Freelancing', type: 'income', icon: 'laptop', color: '#2f63c8' },
  { id: 'cat-business', name: 'Business', type: 'income', icon: 'store', color: '#8455c9' },
  { id: 'cat-investments', name: 'Investments', type: 'income', icon: 'trending', color: '#0b8f9c' },
  { id: 'cat-gifts', name: 'Gifts', type: 'income', icon: 'gift', color: '#cf4f8b' },
  { id: 'cat-other-income', name: 'Other Income', type: 'income', icon: 'coins', color: '#66758c' },
  { id: 'cat-food', name: 'Food and Groceries', type: 'expense', icon: 'basket', color: '#e06a2b' },
  { id: 'cat-transport', name: 'Transportation', type: 'expense', icon: 'car', color: '#0b8f9c' },
  { id: 'cat-shopping', name: 'Shopping', type: 'expense', icon: 'bag', color: '#cf4f8b' },
  { id: 'cat-rent', name: 'Rent', type: 'expense', icon: 'home', color: '#2f63c8' },
  { id: 'cat-utilities', name: 'Utilities', type: 'expense', icon: 'zap', color: '#c98a00' },
  { id: 'cat-healthcare', name: 'Healthcare', type: 'expense', icon: 'health', color: '#d64550' },
  { id: 'cat-education', name: 'Education', type: 'expense', icon: 'education', color: '#5b6bd6' },
  { id: 'cat-entertainment', name: 'Entertainment', type: 'expense', icon: 'film', color: '#8455c9' },
  { id: 'cat-subscriptions', name: 'Subscriptions', type: 'expense', icon: 'repeat', color: '#6b8e23' },
  { id: 'cat-internet', name: 'Internet and Mobile', type: 'expense', icon: 'wifi', color: '#067a5b' },
  { id: 'cat-other-expenses', name: 'Other Expenses', type: 'expense', icon: 'dots', color: '#66758c' },
];

export const createEmptyState = (settings = DEFAULT_SETTINGS) => ({
  transactions: [],
  categories: DEFAULT_CATEGORIES,
  budgets: [],
  goals: [],
  bills: [],
  activity: [],
  settings,
});

/*
 * Demo data covers the last six months, counted from the day it is created, so the
 * current month is never empty. Amount arrays run oldest month -> this month; 0 skips.
 * [day, title, category, payment method, description, amounts]
 */
const INCOME = [
  [1, 'Monthly Salary', 'cat-salary', 'Bank Transfer', 'Net salary credited to bank account', [85000, 85000, 85000, 85000, 85000, 85000]],
  [12, 'Freelance Web Project', 'cat-freelancing', 'Bank Transfer', 'Client website work', [12000, 15000, 0, 18000, 15000, 15000]],
  [16, 'Online Store Profit', 'cat-business', 'Easypaisa', 'Handmade crafts store', [0, 6500, 7200, 0, 8400, 0]],
  [9, 'Mutual Fund Dividend', 'cat-investments', 'Bank Transfer', 'Quarterly payout', [0, 0, 2400, 0, 0, 2650]],
  [19, 'Birthday Gift', 'cat-gifts', 'Cash', 'From family', [0, 0, 5000, 0, 0, 0]],
  [6, 'Sold Old Furniture', 'cat-other-income', 'Cash', 'Study table and chair', [0, 0, 0, 4500, 0, 0]],
];

const EXPENSES = [
  [3, 'Monthly Groceries', 'cat-food', 'Debit Card', 'Flour, rice, oil and household items', [8200, 8650, 7900, 8800, 9100, 8500]],
  [15, 'Fruit and Vegetables', 'cat-food', 'Cash', 'Sunday bazaar', [3100, 2900, 3400, 3000, 3600, 3500]],
  [7, 'Petrol', 'cat-transport', 'Debit Card', 'Motorcycle and car fuel', [4300, 4500, 4100, 4700, 4400, 4500]],
  [18, 'Ride Hailing', 'cat-transport', 'JazzCash', 'Rides to the office', [900, 1250, 0, 1100, 1400, 850]],
  [10, 'University Course Fee', 'cat-education', 'Bank Transfer', 'Evening course instalment', [7000, 7000, 7000, 7000, 7000, 7000]],
  [14, 'Pharmacy', 'cat-healthcare', 'Cash', 'Medicines', [1250, 0, 1800, 950, 2200, 1650]],
  [20, 'Clothes Shopping', 'cat-shopping', 'Credit Card', 'Seasonal clothing', [4200, 3600, 0, 6900, 3200, 5400]],
  [22, 'Cinema and Dinner', 'cat-entertainment', 'Debit Card', 'Evening out with friends', [2400, 1900, 2800, 0, 3100, 2350]],
  [8, 'Charity Donation', 'cat-other-expenses', 'Easypaisa', 'Monthly donation', [1000, 1000, 1000, 1000, 1500, 1000]],
];

const BUDGETS = {
  'cat-food': 20000,
  'cat-transport': 6500,
  'cat-shopping': 5000,
  'cat-utilities': 10000,
  'cat-healthcare': 3000,
  'cat-education': 8000,
  'cat-entertainment': 3000,
  'cat-internet': 4500,
};

/* `due` receives today's date; `history` lists the amounts paid in earlier cycles, oldest first. */
const onDay = (day) => (today) => `${monthKey(today)}-${String(day).padStart(2, '0')}`;
const BILLS = [
  { key: 'rent', name: 'Rent Payment', kind: 'bill', categoryId: 'cat-rent', amount: 22000, frequency: 'monthly', paymentMethod: 'Bank Transfer', due: onDay(1), history: [22000, 22000, 22000, 22000, 22000] },
  { key: 'electricity', name: 'Electricity Bill', kind: 'bill', categoryId: 'cat-utilities', amount: 6000, frequency: 'monthly', paymentMethod: 'JazzCash', due: (today) => shiftDays(today, 4), history: [7800, 7400, 6900, 6200, 5700] },
  { key: 'gas', name: 'Gas Bill', kind: 'bill', categoryId: 'cat-utilities', amount: 1800, frequency: 'monthly', paymentMethod: 'Easypaisa', due: (today) => shiftDays(today, -3), history: [950, 900, 1050, 1300, 1600], overdue: true },
  { key: 'internet', name: 'Internet Bill', kind: 'bill', categoryId: 'cat-internet', amount: 3000, frequency: 'monthly', paymentMethod: 'Bank Transfer', due: onDay(5), history: [3000, 3000, 3000, 3000, 3000] },
  { key: 'mobile', name: 'Mobile Package', kind: 'bill', categoryId: 'cat-internet', amount: 1200, frequency: 'monthly', paymentMethod: 'JazzCash', due: onDay(11), history: [1100, 1100, 1200, 1200, 1200] },
  { key: 'netflix', name: 'Netflix Subscription', kind: 'subscription', categoryId: 'cat-subscriptions', amount: 1100, frequency: 'monthly', paymentMethod: 'Debit Card', due: onDay(13), history: [1100, 1100, 1100, 1100, 1100] },
  { key: 'spotify', name: 'Spotify Subscription', kind: 'subscription', categoryId: 'cat-subscriptions', amount: 349, frequency: 'monthly', paymentMethod: 'Debit Card', due: (today) => shiftDays(today, 6), history: [349, 349, 349, 349, 349] },
  { key: 'insurance', name: 'Health Insurance', kind: 'bill', categoryId: 'cat-healthcare', amount: 4500, frequency: 'quarterly', paymentMethod: 'Bank Transfer', due: (today) => addMonthsAnchored(onDay(21)(today), 1), history: [4500] },
  { key: 'hosting', name: 'Domain and Hosting', kind: 'subscription', categoryId: 'cat-subscriptions', amount: 8500, frequency: 'yearly', paymentMethod: 'Credit Card', due: (today) => addMonthsAnchored(onDay(17)(today), 1), history: [] },
];

/* deposits: [months ago, day, amount]; a negative amount is a withdrawal. */
const GOALS = [
  { key: 'emergency', name: 'Emergency Fund', targetAmount: 150000, dueInMonths: 9, description: 'Three months of essential expenses', deposits: [[5, 2, 8000], [4, 2, 8000], [3, 2, 8000], [2, 2, 8000], [1, 2, 8000], [0, 2, 8000]] },
  { key: 'laptop', name: 'Buy a Laptop', targetAmount: 120000, dueInMonths: 7, description: 'Replacement for work and freelance projects', deposits: [[4, 13, 9000], [3, 13, 7000], [2, 13, 9000], [1, 13, 7000], [0, 13, 7000]] },
  { key: 'university', name: 'University Expenses', targetAmount: 80000, dueInMonths: 5, description: 'Next semester tuition and books', deposits: [[3, 4, 6000], [2, 4, 6000], [1, 4, 8000], [0, 4, 6000]] },
  { key: 'phone', name: 'Buy a Smartphone', targetAmount: 28000, dueInMonths: 1, description: 'Mid-range Android phone', deposits: [[5, 23, 10000], [4, 23, 10000], [2, 23, 8000]] },
  { key: 'travel', name: 'Travel Fund', targetAmount: 60000, dueInMonths: 11, description: 'Summer trip to Hunza and Skardu', deposits: [[3, 24, 6000], [1, 24, 5000], [1, 27, -2500]] },
];

/** Build the demo dataset by replaying dated events through the real operations. */
export function createInitialState(now = new Date(), settings = DEFAULT_SETTINGS) {
  const today = toISO(now);
  const months = [-5, -4, -3, -2, -1, 0].map((offset) => shiftMonth(monthKey(today), offset));
  const events = [];
  const schedule = (date, operation, payload) => {
    if (date <= today) events.push({ date, order: events.length, operation, payload });
  };

  for (const month of months) {
    for (const [categoryId, amount] of Object.entries(BUDGETS)) {
      schedule(`${month}-01`, addBudget, { id: `BDG-${month}-${categoryId.slice(4)}`, month, categoryId, amount });
    }
  }

  let number = 1000;
  const scheduleTransactions = (templates, type) => {
    months.forEach((month, index) => {
      for (const [day, title, categoryId, paymentMethod, description, amounts] of templates) {
        if (!amounts[index]) continue;
        number += 1;
        const date = `${month}-${String(day).padStart(2, '0')}`;
        const id = `TXN-${number}`;
        schedule(date, addTransaction, { id, title, type, categoryId, paymentMethod, description, notes: '', date, amount: amounts[index] });
      }
    });
  };
  scheduleTransactions(INCOME, 'income');
  scheduleTransactions(EXPENSES, 'expense');

  for (const { key, due, history, overdue, ...bill } of BILLS) {
    const billId = `BIL-${key}`;
    const current = due(today);
    const day = Number(current.slice(8));
    const step = bill.frequency === 'quarterly' ? 3 : 1;
    const cycles = history
      .map((amount, index) => ({ amount, date: addMonthsAnchored(current, (index - history.length) * step, day) }))
      .filter(({ date }) => date >= `${months[0]}-01`);
    if (!overdue && current <= today) cycles.push({ amount: bill.amount, date: current });
    schedule(`${months[0]}-01`, addBill, { ...bill, id: billId, dueDate: cycles[0]?.date ?? current, dueDay: day });
    cycles.forEach(({ amount, date }, index) =>
      schedule(date, payBill, { billId, periodDue: date, paidOn: date, amount, transactionId: `TXN-${key.toUpperCase()}-${index + 1}` }),
    );
  }

  for (const { key, deposits, dueInMonths, ...goal } of GOALS) {
    const goalId = `GOL-${key}`;
    schedule(`${months[0]}-01`, addGoal, { ...goal, id: goalId, targetDate: addMonthsAnchored(today, dueInMonths) });
    deposits.forEach(([monthsAgo, day, amount], index) => {
      const date = `${months[5 - monthsAgo]}-${String(day).padStart(2, '0')}`;
      schedule(date, moveGoalMoney, {
        id: `SAV-${key}-${index + 1}`,
        goalId,
        type: amount > 0 ? 'deposit' : 'withdrawal',
        amount: Math.abs(amount),
        date,
        note: amount > 0 ? 'Monthly saving' : 'Advance hotel booking',
      });
    });
  }

  return events
    .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
    .reduce((state, { date, operation, payload }) => {
      const at = new Date(`${date}T09:00:00`);
      return operation(state, payload, at > now ? now : at);
    }, createEmptyState(settings));
}
