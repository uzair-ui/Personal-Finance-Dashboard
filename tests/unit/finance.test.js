import { describe, expect, it } from 'vitest';
import { createEmptyState, createInitialState } from '../../src/data/initialData.js';
import * as calc from '../../src/services/financeCalculations.js';
import { transactionsToCsv } from '../../src/services/exportService.js';
import * as ops from '../../src/services/financeOperations.js';
import { normalizeState } from '../../src/services/storageService.js';
import { nextOccurrence, toISO } from '../../src/utils/dateHelpers.js';
import { formatCurrency } from '../../src/utils/formatCurrency.js';
import { parseAmount } from '../../src/utils/validators.js';

const NOW = new Date('2026-12-24T10:00:00');
const TODAY = '2026-12-24';
const tx = (over = {}) => ({
  title: 'Item', amount: '1000', type: 'expense', categoryId: 'cat-food', paymentMethod: 'Cash', date: TODAY, ...over,
});
const income = (amount, over) => tx({ type: 'income', categoryId: 'cat-salary', amount, ...over });
const bill = (over = {}) => ({
  id: 'B1', name: 'Internet', kind: 'bill', categoryId: 'cat-internet', amount: '3000', dueDate: '2026-12-05',
  frequency: 'monthly', paymentMethod: 'Cash', ...over,
});

describe('demo data', () => {
  // First of month, month ends, leap day, year boundary, and an ordinary day.
  it.each(['2026-12-24', '2027-01-01', '2026-03-31', '2028-02-29', '2026-05-02', '2026-07-30'])(
    'is complete and consistent when created on %s',
    (day) => {
      const now = new Date(`${day}T10:00:00`);
      const state = createInitialState(now);
      expect(state.transactions.length).toBeGreaterThanOrEqual(30);
      expect(new Set(state.transactions.map((t) => t.id)).size).toBe(state.transactions.length);
      expect(new Set(state.transactions.map((t) => t.date.slice(0, 7))).size).toBeGreaterThanOrEqual(5);
      expect(state.categories.filter((c) => c.type === 'income').length).toBeGreaterThanOrEqual(5);
      expect(state.categories.filter((c) => c.type === 'expense').length).toBeGreaterThanOrEqual(10);
      expect(state.budgets.filter((b) => b.month === day.slice(0, 7)).length).toBeGreaterThanOrEqual(6);
      expect(state.goals.length).toBeGreaterThanOrEqual(5);
      expect(state.bills.length).toBeGreaterThanOrEqual(8);
      expect(state.transactions.every((t) => t.date <= day)).toBe(true);
      expect(calc.balanceOf(state).available).toBeGreaterThan(0);

      const linked = state.transactions.filter((t) => t.billId);
      const payments = state.bills.flatMap((b) => b.payments);
      expect(payments.length).toBe(linked.length);
      const statuses = state.bills.map((b) => calc.billStatus(b, day));
      expect(statuses).toContain('overdue');
      expect(statuses).toContain('paid');
      expect(statuses).toContain('pending');
      const round = normalizeState(JSON.parse(JSON.stringify(state)));
      expect(round.dropped).toBe(0);
      expect(round.state).toEqual(state);
    },
  );
});

describe('balance and transactions', () => {
  it('applies, edits and reverses a transaction', () => {
    let state = ops.addTransaction(createEmptyState(), income('5000', { id: 'I' }), NOW);
    state = ops.addTransaction(state, tx({ id: 'E', amount: '1,200.50' }), NOW);
    expect(calc.totalsOf(state.transactions)).toMatchObject({ income: 5000, expenses: 1200.5, net: 3799.5 });
    state = ops.updateTransaction(state, tx({ id: 'E', amount: '200' }), NOW);
    expect(calc.balanceOf(state).total).toBe(4800);
    state = ops.deleteTransaction(state, { id: 'E' }, NOW);
    expect(calc.balanceOf(state).total).toBe(5000);
  });

  it('adds decimals without floating point drift', () => {
    let state = createEmptyState();
    for (const amount of ['0.10', '0.20', '0.30']) state = ops.addTransaction(state, income(amount), NOW);
    expect(calc.balanceOf(state).total).toBe(0.6);
  });

  it('rejects invalid values and repeated submissions', () => {
    const state = ops.addTransaction(createEmptyState(), tx({ id: 'X' }), NOW);
    expect(() => ops.addTransaction(state, tx({ id: 'X' }), NOW)).toThrow('already saved');
    for (const bad of [{ amount: '0' }, { amount: '-5' }, { amount: 'abc' }, { amount: '1.234' }, { amount: '' }, { title: '  ' },
      { date: '2026-12-25' }, { date: '2026-02-31' }, { categoryId: 'cat-salary' }, { paymentMethod: 'Barter' }]) {
      expect(() => ops.addTransaction(state, tx(bad), NOW), JSON.stringify(bad)).toThrow(ops.FinanceError);
    }
    expect(parseAmount('1e5')).toBeNaN();
  });
});

describe('budgets', () => {
  const base = ops.addBudget(createEmptyState(), { id: 'F', month: '2026-12', categoryId: 'cat-food', amount: '20000' }, NOW);

  it('tracks spending for its own month and category only', () => {
    let state = ops.addTransaction(base, tx({ amount: '12000' }), NOW);
    state = ops.addTransaction(state, tx({ amount: '500', date: '2026-11-30' }), NOW);
    state = ops.addTransaction(state, tx({ amount: '700', categoryId: 'cat-rent' }), NOW);
    expect(calc.budgetsForMonth(state, '2026-12').categories[0]).toMatchObject({
      spent: 12000, remaining: 8000, utilization: 60, status: 'ok',
    });
    expect(calc.budgetSummary(state, ['2026-12'])).toMatchObject({ total: 20000, spent: 12000, remaining: 8000 });
  });

  it('flags the warning and exceeded thresholds', () => {
    expect([79.9, 80, 100, 100.1].map(calc.budgetStatus)).toEqual(['ok', 'warning', 'warning', 'exceeded']);
  });

  it('uses all expenses once an overall limit exists, blocks duplicates and copies months', () => {
    let state = ops.addBudget(base, { month: '2026-12', categoryId: 'overall', amount: '50000' }, NOW);
    state = ops.addTransaction(state, tx({ amount: '9000', categoryId: 'cat-rent' }), NOW);
    expect(calc.budgetSummary(state, ['2026-12'])).toMatchObject({ total: 50000, spent: 9000 });
    expect(() => ops.addBudget(state, { month: '2026-12', categoryId: 'cat-food', amount: '1' }, NOW)).toThrow('already exists');
    state = ops.copyBudgets(state, { from: '2026-12', to: '2027-01' }, NOW);
    expect(state.budgets.filter((b) => b.month === '2027-01')).toHaveLength(2);
    expect(() => ops.copyBudgets(state, { from: '2026-12', to: '2027-01' }, NOW)).toThrow();
  });
});

describe('savings goals', () => {
  const goal = { id: 'G', name: 'Laptop', targetAmount: '4000', targetDate: '2027-06-01' };

  it('moves money between available balance and goal without changing the total', () => {
    let state = ops.addTransaction(createEmptyState(), income('5000'), NOW);
    state = ops.addGoal(state, { ...goal, openingAmount: '1000' }, NOW);
    state = ops.moveGoalMoney(state, { goalId: 'G', type: 'deposit', amount: '2000', date: TODAY }, NOW);
    state = ops.moveGoalMoney(state, { goalId: 'G', type: 'withdrawal', amount: '500', date: TODAY }, NOW);
    expect(calc.balanceOf(state)).toEqual({ total: 5000, inGoals: 2500, available: 2500 });
    expect(calc.describeGoal(state.goals[0], TODAY)).toMatchObject({ saved: 2500, progress: 62.5, status: 'active' });
    expect(() => ops.moveGoalMoney(state, { goalId: 'G', type: 'deposit', amount: '2501', date: TODAY }, NOW)).toThrow('available');
    expect(() => ops.moveGoalMoney(state, { goalId: 'G', type: 'withdrawal', amount: '2501', date: TODAY }, NOW)).toThrow('goal holds');
    state = ops.moveGoalMoney(state, { goalId: 'G', type: 'deposit', amount: '1500', date: TODAY }, NOW);
    expect(calc.describeGoal(state.goals[0], TODAY).status).toBe('completed');
    expect(calc.balanceOf(ops.deleteGoal(state, { id: 'G' }, NOW)).available).toBe(5000);
  });
});

describe('bills', () => {
  it('creates exactly one expense per due date', () => {
    let state = ops.addBill(createEmptyState(), bill(), NOW);
    expect(calc.billStatus(state.bills[0], TODAY)).toBe('overdue');
    state = ops.payBill(state, { billId: 'B1', periodDue: '2026-12-05' }, NOW);
    expect(state.transactions).toHaveLength(1);
    expect(state.bills[0].dueDate).toBe('2027-01-05');
    expect(calc.billStatus(state.bills[0], TODAY)).toBe('paid');
    expect(calc.billStatus(state.bills[0], '2027-01-02')).toBe('pending');
    expect(() => ops.payBill(state, { billId: 'B1', periodDue: '2026-12-05' }, NOW)).toThrow('already paid');
    expect(state.transactions).toHaveLength(1);
  });

  it('keeps bill and expense in step on edit, delete and undo', () => {
    let state = ops.payBill(ops.addBill(createEmptyState(), bill(), NOW), { billId: 'B1', periodDue: '2026-12-05' }, NOW);
    const [expense] = state.transactions;
    state = ops.updateTransaction(state, { ...expense, amount: '3100' }, NOW);
    expect(state.bills[0].payments[0].amount).toBe(3100);
    expect(() => ops.updateTransaction(state, { ...expense, type: 'income', categoryId: 'cat-salary' }, NOW)).toThrow('stay an expense');

    const deleted = ops.deleteTransaction(state, { id: expense.id }, NOW);
    const undone = ops.undoBillPayment(state, { billId: 'B1', paymentId: state.bills[0].payments[0].id }, NOW);
    for (const result of [deleted, undone]) {
      expect(result.transactions).toHaveLength(0);
      expect(result.bills[0]).toMatchObject({ dueDate: '2026-12-05', payments: [] });
    }
    const billGone = ops.deleteBill(state, { id: 'B1' }, NOW);
    expect(billGone.transactions).toMatchObject([{ billId: null, amount: 3100 }]);
  });

  it('skips paid periods after an older payment is reopened', () => {
    let state = ops.addBill(createEmptyState(), bill({ dueDate: '2026-10-05' }), NOW);
    for (const periodDue of ['2026-10-05', '2026-11-05', '2026-12-05']) state = ops.payBill(state, { billId: 'B1', periodDue }, NOW);
    const older = state.bills[0].payments.find((p) => p.periodDue === '2026-10-05');
    state = ops.undoBillPayment(state, { billId: 'B1', paymentId: older.id }, NOW);
    expect(state.bills[0].dueDate).toBe('2026-10-05');
    state = ops.payBill(state, { billId: 'B1', periodDue: '2026-10-05' }, NOW);
    expect(state.bills[0].dueDate).toBe('2027-01-05');
  });

  it('keeps the original due day through short months', () => {
    expect(nextOccurrence('2027-01-31', 'monthly', 31)).toBe('2027-02-28');
    expect(nextOccurrence('2027-02-28', 'monthly', 31)).toBe('2027-03-31');
    expect(nextOccurrence('2026-12-30', 'weekly')).toBe('2027-01-06');
    expect(nextOccurrence('2028-02-29', 'yearly', 29)).toBe('2029-02-28');
  });
});

describe('categories', () => {
  it('moves every record and merges budgets when a category is deleted', () => {
    const state = createInitialState(NOW);
    const before = calc.balanceOf(state);
    const budgetBefore = calc.budgetSummary(state, ['2026-12']).total;
    const next = ops.deleteCategory(state, { id: 'cat-shopping', replacementId: 'cat-food' }, NOW);
    expect(ops.categoryUsage(next, 'cat-shopping').total).toBe(0);
    expect(calc.balanceOf(next)).toEqual(before);
    expect(calc.budgetSummary(next, ['2026-12']).total).toBe(budgetBefore);
    expect(next.budgets.filter((b) => b.month === '2026-12' && b.categoryId === 'cat-food')).toMatchObject([{ amount: 25000 }]);
    expect(() => ops.deleteCategory(state, { id: 'cat-other-expenses' }, NOW)).toThrow('built in');
    expect(() => ops.deleteCategory(state, { id: 'cat-food', replacementId: 'cat-salary' }, NOW)).toThrow('same type');
  });
});

describe('periods and series', () => {
  const state = createInitialState(NOW);
  it('agrees between months, year, and all time', () => {
    const year = calc.summarizePeriod(state, { mode: 'year', year: 2026 }, TODAY);
    const all = calc.summarizePeriod(state, { mode: 'all' }, TODAY);
    const months = calc.monthlySeries(state, year.range.months);
    expect(calc.sum(months, (m) => m.income)).toBe(year.income);
    expect(calc.sum(months, (m) => m.expenses)).toBe(year.expenses);
    expect(all.net).toBe(calc.balanceOf(state).total);
    expect(months.at(-1).closing).toBe(all.net);
    const december = calc.summarizePeriod(state, { mode: 'month', month: '2026-12' }, TODAY);
    expect(calc.sum(calc.periodSeries(state, december.range), (b) => b.expenses)).toBe(december.expenses);
    expect(calc.sum(calc.categoryBreakdown(december.transactions, state.categories))).toBe(december.expenses);
    expect(december.elapsedDays).toBe(24);
  });
});

describe('storage, currency and export', () => {
  it('rejects foreign data and repairs damaged records', () => {
    expect(normalizeState(null)).toBeNull();
    expect(normalizeState({ hello: 1 })).toBeNull();
    const state = createInitialState(NOW);
    const damaged = structuredClone(state);
    damaged.transactions[0].amount = 'lots';
    damaged.transactions[1].categoryId = 'gone';
    damaged.goals = 'nope';
    const result = normalizeState(damaged);
    expect(result.dropped).toBeGreaterThan(0);
    expect(result.state.transactions).toHaveLength(state.transactions.length - 1);
    expect(result.state.goals).toEqual([]);
  });

  it('formats and converts money', () => {
    expect(formatCurrency(20000)).toBe('Rs. 20,000');
    expect(formatCurrency(-1234.5, 'USD')).toBe('−$1,234.50');
    expect(formatCurrency(125000, 'PKR', { compact: true })).toBe('Rs. 125K');
    const state = ops.addTransaction(createEmptyState(), income('2800'), NOW);
    expect(ops.changeCurrency(state, { currency: 'USD' }).transactions[0].amount).toBe(2800);
    expect(ops.changeCurrency(state, { currency: 'USD', rate: 280 }).transactions[0].amount).toBe(10);
  });

  it('escapes CSV and neutralises formulas', () => {
    const state = ops.addTransaction(createEmptyState(), tx({ id: 'T', title: '=SUM(A1)', notes: 'a "b", c' }), NOW);
    const [, row] = transactionsToCsv(state.transactions, state.categories, 'PKR').split('\r\n');
    expect(row).toBe(`T,${toISO(NOW)},'=SUM(A1),Expense,Food and Groceries,Cash,1000,,"a ""b"", c"`);
  });
});
