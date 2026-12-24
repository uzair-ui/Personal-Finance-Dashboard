import { BILL_REMINDER_DAYS, BUDGET_WARNING_AT, OVERALL_BUDGET } from '../data/constants.js';
import {
  currentMonth,
  daysBetween,
  formatDate,
  monthEnd,
  monthKey,
  monthLabel,
  monthsInRange,
  monthStart,
  shiftDays,
  shiftMonth,
  todayISO,
} from '../utils/dateHelpers.js';

/*
 * The single calculation layer. Pages never add up money themselves, so two screens
 * can never disagree. All sums run in minor units (paisa/cents) to avoid float drift.
 */

const toMinor = (amount) => Math.round(amount * 100);

export const sum = (items, pick = (item) => item.amount) =>
  items.reduce((total, item) => total + toMinor(pick(item)), 0) / 100;

export const subtract = (a, b) => (toMinor(a) - toMinor(b)) / 100;

export const percentOf = (part, whole) => (whole > 0 ? (part / whole) * 100 : 0);

export const inRange = (transactions, start, end) =>
  transactions.filter(({ date }) => date >= start && date <= end);

/* ---------- Income, expenses and balance ---------- */

export function totalsOf(transactions) {
  const income = sum(transactions.filter(({ type }) => type === 'income'));
  const expenses = sum(transactions.filter(({ type }) => type === 'expense'));
  return { income, expenses, net: subtract(income, expenses), count: transactions.length };
}

export const goalSaved = (goal) =>
  sum(goal.entries, ({ type, amount }) => (type === 'deposit' ? amount : -amount));

/**
 * Total balance = all income − all expenses. Money moved into goals is still yours, so
 * it stays in the total and only leaves the *available* part.
 */
export function balanceOf(state) {
  const total = totalsOf(state.transactions).net;
  const inGoals = sum(state.goals, goalSaved);
  return { total, inGoals, available: subtract(total, inGoals) };
}

/* ---------- Reporting periods ---------- */

/** Turn a period selection into concrete dates. */
export function resolvePeriod(period, transactions = [], today = todayISO()) {
  let start;
  let end;
  let label;
  if (period.mode === 'year') {
    start = `${period.year}-01-01`;
    end = `${period.year}-12-31`;
    label = String(period.year);
  } else if (period.mode === 'range') {
    start = period.from;
    end = period.to;
    label = period.label ?? `${formatDate(start, 'd MMM yyyy')} – ${formatDate(end, 'd MMM yyyy')}`;
  } else if (period.mode === 'all') {
    start = transactions.reduce((first, { date }) => (date < first ? date : first), monthStart(monthKey(today)));
    end = today;
    label = 'All time';
  } else {
    start = monthStart(period.month);
    end = monthEnd(period.month);
    label = monthLabel(period.month);
  }
  return { mode: period.mode, start, end, label, months: monthsInRange(start, end) };
}

function previousRange(period, range) {
  if (period.mode === 'all') return null;
  if (period.mode === 'month') {
    const month = shiftMonth(period.month, -1);
    return { start: monthStart(month), end: monthEnd(month), label: monthLabel(month, 'MMM yyyy') };
  }
  if (period.mode === 'year') {
    const year = period.year - 1;
    return { start: `${year}-01-01`, end: `${year}-12-31`, label: String(year) };
  }
  const length = daysBetween(range.start, range.end) + 1;
  return { start: shiftDays(range.start, -length), end: shiftDays(range.start, -1), label: 'previous period' };
}

/** Percentage change, or null when there is no baseline to compare with. */
export const changeBetween = (current, previous) =>
  previous === 0 ? null : ((current - previous) / Math.abs(previous)) * 100;

/** Everything the headline cards need for a period. */
export function summarizePeriod(state, period, today = todayISO()) {
  const range = resolvePeriod(period, state.transactions, today);
  const transactions = inRange(state.transactions, range.start, range.end);
  const totals = totalsOf(transactions);
  const previous = previousRange(period, range);
  const previousTotals = previous && totalsOf(inRange(state.transactions, previous.start, previous.end));
  const lastDay = range.end < today ? range.end : today;
  const elapsedDays = lastDay >= range.start ? daysBetween(range.start, lastDay) + 1 : 0;
  return {
    range,
    transactions,
    ...totals,
    savingsRate: percentOf(totals.net, totals.income),
    averageDailyExpense: elapsedDays ? totals.expenses / elapsedDays : 0,
    elapsedDays,
    budget: budgetSummary(state, range.months),
    previous: previous && { ...previousTotals, label: previous.label },
    change: {
      income: previousTotals ? changeBetween(totals.income, previousTotals.income) : null,
      expenses: previousTotals ? changeBetween(totals.expenses, previousTotals.expenses) : null,
      net: previousTotals ? changeBetween(totals.net, previousTotals.net) : null,
    },
  };
}

/* ---------- Series for charts and reports ---------- */

/** One row per month with that month's totals and its closing balance. */
export function monthlySeries(state, months) {
  return months.map((month) => {
    const end = monthEnd(month);
    const totals = totalsOf(inRange(state.transactions, monthStart(month), end));
    const closing = totalsOf(state.transactions.filter(({ date }) => date <= end)).net;
    const opening = subtract(closing, totals.net);
    return {
      key: month,
      label: monthLabel(month, 'MMM yy'),
      ...totals,
      savingsRate: percentOf(totals.net, totals.income),
      closing,
      growth: changeBetween(closing, opening),
      goalSavings: sum(state.goals, (goal) => goalSaved({ entries: goal.entries.filter(({ date }) => date <= end) })),
    };
  });
}

/** Months for wider ranges; 7-day blocks when a range sits inside one month. */
export function periodSeries(state, range) {
  if (range.months.length > 1) {
    return range.months.map((month) => {
      const start = monthStart(month) < range.start ? range.start : monthStart(month);
      const end = monthEnd(month) > range.end ? range.end : monthEnd(month);
      return { key: month, label: monthLabel(month, 'MMM yy'), ...totalsOf(inRange(state.transactions, start, end)) };
    });
  }
  const blocks = [];
  for (let start = range.start; start <= range.end; start = shiftDays(start, 7)) {
    const last = shiftDays(start, 6);
    const end = last > range.end ? range.end : last;
    blocks.push({
      key: start,
      label: start === end ? formatDate(start, 'd MMM') : `${formatDate(start, 'd')}–${formatDate(end, 'd MMM')}`,
      ...totalsOf(inRange(state.transactions, start, end)),
    });
  }
  return blocks;
}

export function trailingMonths(endMonth, count) {
  return Array.from({ length: count }, (_, index) => shiftMonth(endMonth, index - count + 1));
}

/** Months to draw for a period: never the future, and at least six so a trend is visible. */
export function trendMonths(range, today = todayISO()) {
  const last = range.months.at(-1) > monthKey(today) ? monthKey(today) : range.months.at(-1);
  const months = range.months.filter((month) => month <= last);
  return months.length >= 6 ? months : trailingMonths(last, 6);
}

export function yearlySeries(state) {
  const years = [...new Set(state.transactions.map(({ date }) => date.slice(0, 4)))].sort();
  return years.map((year) => {
    const transactions = inRange(state.transactions, `${year}-01-01`, `${year}-12-31`);
    const totals = totalsOf(transactions);
    return {
      key: year,
      ...totals,
      savingsRate: percentOf(totals.net, totals.income),
      topCategory: categoryBreakdown(transactions, state.categories)[0]?.category ?? null,
    };
  });
}

/** Totals per category, largest first. */
export function categoryBreakdown(transactions, categories, type = 'expense') {
  const groups = new Map();
  for (const transaction of transactions) {
    if (transaction.type !== type) continue;
    if (!groups.has(transaction.categoryId)) groups.set(transaction.categoryId, []);
    groups.get(transaction.categoryId).push(transaction);
  }
  const total = sum([...groups.values()].flat());
  return [...groups]
    .map(([categoryId, items]) => {
      const amount = sum(items);
      return {
        category: categories.find(({ id }) => id === categoryId),
        amount,
        count: items.length,
        average: amount / items.length,
        share: percentOf(amount, total),
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

/* ---------- Budgets ---------- */

export function budgetStatus(utilization) {
  if (utilization > 100) return 'exceeded';
  return utilization >= BUDGET_WARNING_AT ? 'warning' : 'ok';
}

export function withUsage(budget, monthExpenses) {
  const relevant =
    budget.categoryId === OVERALL_BUDGET
      ? monthExpenses
      : monthExpenses.filter(({ categoryId }) => categoryId === budget.categoryId);
  const spent = sum(relevant);
  const utilization = percentOf(spent, budget.amount);
  return { ...budget, spent, remaining: subtract(budget.amount, spent), utilization, status: budgetStatus(utilization) };
}

export function budgetsForMonth(state, month) {
  const expenses = inRange(state.transactions, monthStart(month), monthEnd(month)).filter(
    ({ type }) => type === 'expense',
  );
  const rows = state.budgets.filter((budget) => budget.month === month).map((budget) => withUsage(budget, expenses));
  return {
    overall: rows.find(({ categoryId }) => categoryId === OVERALL_BUDGET) ?? null,
    categories: rows
      .filter(({ categoryId }) => categoryId !== OVERALL_BUDGET)
      .sort((a, b) => b.utilization - a.utilization),
  };
}

/**
 * Budget totals across whole months. A month with an overall limit is measured against
 * all of its expenses; otherwise only expenses in budgeted categories count.
 */
export function budgetSummary(state, months) {
  const perMonth = months.map((month) => {
    const { overall, categories } = budgetsForMonth(state, month);
    return overall ?? { amount: sum(categories), spent: sum(categories, (row) => row.spent) };
  });
  const total = sum(perMonth);
  const spent = sum(perMonth, (row) => row.spent);
  const utilization = percentOf(spent, total);
  return { total, spent, remaining: subtract(total, spent), utilization, status: budgetStatus(utilization) };
}

/** Budgets for a month that a change has just pushed into a worse status. */
export function newBudgetAlerts(before, after, month) {
  const severity = { ok: 0, warning: 1, exceeded: 2 };
  const rows = (state) => {
    const { overall, categories } = budgetsForMonth(state, month);
    return overall ? [overall, ...categories] : categories;
  };
  const previous = new Map(rows(before).map(({ id, status }) => [id, status]));
  return rows(after).filter(({ id, status }) => severity[status] > severity[previous.get(id) ?? 'ok']);
}

/* ---------- Goals ---------- */

export function describeGoal(goal, today = todayISO()) {
  const saved = goalSaved(goal);
  const remaining = Math.max(0, subtract(goal.targetAmount, saved));
  const completed = saved >= goal.targetAmount;
  const daysLeft = daysBetween(today, goal.targetDate);
  const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30.44));
  return {
    ...goal,
    saved,
    remaining,
    progress: percentOf(saved, goal.targetAmount),
    status: completed ? 'completed' : daysLeft < 0 ? 'late' : 'active',
    daysLeft,
    monthlyNeeded: completed ? 0 : daysLeft < 0 ? remaining : remaining / monthsLeft,
  };
}

/* ---------- Bills ---------- */

const PAYMENTS_PER_YEAR = { weekly: 52, monthly: 12, quarterly: 4, yearly: 1 };

export const yearlyCost = (bill) => bill.amount * PAYMENTS_PER_YEAR[bill.frequency];
export const monthlyCost = (bill) => yearlyCost(bill) / 12;

/**
 * `dueDate` is always the earliest unpaid due date. A bill reads as "paid" while that
 * date is in a later cycle and the previous cycle has a recorded payment.
 */
export function billStatus(bill, today = todayISO()) {
  if (bill.dueDate < today) return 'overdue';
  const notYetInWindow =
    bill.frequency === 'weekly' ? daysBetween(today, bill.dueDate) > 6 : monthKey(bill.dueDate) > monthKey(today);
  return notYetInWindow && bill.payments.length > 0 ? 'paid' : 'pending';
}

export function describeBill(bill, today = todayISO()) {
  const payments = [...bill.payments].sort((a, b) => b.periodDue.localeCompare(a.periodDue));
  return {
    ...bill,
    payments,
    status: billStatus(bill, today),
    daysUntilDue: daysBetween(today, bill.dueDate),
    lastPayment: payments[0] ?? null,
  };
}

const byDueDate = (a, b) => a.dueDate.localeCompare(b.dueDate);

export function billsOverview(state, today = todayISO()) {
  const bills = state.bills.map((bill) => describeBill(bill, today)).sort(byDueDate);
  const unpaid = bills.filter(({ status }) => status !== 'paid');
  const month = monthKey(today);
  return {
    bills,
    unpaid,
    overdue: bills.filter(({ status }) => status === 'overdue'),
    dueThisMonth: sum(unpaid.filter(({ dueDate }) => monthKey(dueDate) <= month)),
    paidThisMonth: sum(bills.flatMap(({ payments }) => payments.filter(({ paidOn }) => monthKey(paidOn) === month))),
    monthlyCommitment: sum(bills, monthlyCost),
    yearlyCommitment: sum(bills, yearlyCost),
  };
}

/* ---------- Alerts ---------- */

/** Live reminders for the notification menu, honoring the user's preferences. */
export function buildAlerts(state, today = todayISO()) {
  const { notifications } = state.settings;
  const alerts = [];
  if (notifications.billReminders) {
    for (const bill of billsOverview(state, today).unpaid) {
      if (bill.daysUntilDue > BILL_REMINDER_DAYS) continue;
      alerts.push({
        id: `bill-${bill.id}`,
        kind: 'bill',
        tone: bill.status === 'overdue' ? 'danger' : 'warning',
        bill,
        to: '/bills',
      });
    }
  }
  if (notifications.budgetAlerts) {
    const { overall, categories } = budgetsForMonth(state, currentMonth());
    for (const budget of [overall, ...categories]) {
      if (!budget || budget.status === 'ok') continue;
      alerts.push({
        id: `budget-${budget.id}`,
        kind: 'budget',
        tone: budget.status === 'exceeded' ? 'danger' : 'warning',
        budget,
        to: '/budgets',
      });
    }
  }
  if (notifications.goalUpdates) {
    for (const goal of state.goals.map((item) => describeGoal(item, today))) {
      if (goal.status === 'completed' || goal.daysLeft > 30) continue;
      alerts.push({
        id: `goal-${goal.id}`,
        kind: 'goal',
        tone: goal.status === 'late' ? 'danger' : 'warning',
        goal,
        to: '/savings',
      });
    }
  }
  return alerts.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'danger' ? -1 : 1));
}
