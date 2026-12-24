import { readFile } from 'node:fs/promises';
import {
  addTransaction, amountIn, card, dialog, expect, goTo, readDashboard, readStorage, test, TODAY, toNumber,
} from './fixtures.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('total-balance')).toBeVisible();
});

test.describe('dashboard', () => {
  test('headline numbers follow the formulas and match the stored records', async ({ page }) => {
    const shown = await readDashboard(page);
    const data = await readStorage(page);
    const total = (type, prefix = '') =>
      data.transactions.filter((t) => t.type === type && t.date.startsWith(prefix)).reduce((sum, t) => sum + t.amount, 0);
    const inGoals = data.goals.flatMap((g) => g.entries).reduce((sum, e) => sum + (e.type === 'deposit' ? e.amount : -e.amount), 0);
    const budgets = data.budgets.filter((b) => b.month === '2026-12');
    const budgeted = data.transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith('2026-12') && budgets.some((b) => b.categoryId === t.categoryId))
      .reduce((sum, t) => sum + t.amount, 0);
    const budget = budgets.reduce((sum, b) => sum + b.amount, 0);
    const balance = total('income') - total('expense');
    expect(shown).toEqual({
      balance,
      available: balance - inGoals,
      income: total('income', '2026-12'),
      expenses: total('expense', '2026-12'),
      savings: total('income', '2026-12') - total('expense', '2026-12'),
      budget,
      remaining: budget - budgeted,
    });
    expect(data.transactions.length).toBeGreaterThanOrEqual(30);
  });

  test('month, year and custom periods recalculate and are remembered', async ({ page }) => {
    const december = await amountIn(card(page, 'card-income'));
    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(page.locator('.stepper')).toContainText('November 2026');
    const november = await amountIn(card(page, 'card-income'));
    expect(november).not.toBe(december);

    await page.getByRole('button', { name: 'Year', exact: true }).click();
    const data = await readStorage(page);
    const year = data.transactions.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    await expect.poll(() => amountIn(card(page, 'card-income'))).toBe(year);

    await page.getByRole('button', { name: 'Custom', exact: true }).click();
    await page.getByLabel('From date').fill('2026-12-01');
    await page.getByLabel('To date').fill('2026-12-02');
    await expect.poll(() => amountIn(card(page, 'card-income'))).toBe(85000);
    await page.reload();
    await expect(page.getByLabel('From date')).toHaveValue('2026-12-01');
  });

  test('charts draw, respond to hover and switch to a table', async ({ page }) => {
    const chart = page.getByTestId('chart-income-expense');
    await expect(chart.locator('.recharts-bar-rectangle')).toHaveCount(12);
    await chart.locator('.recharts-bar-rectangle').last().hover();
    await expect(chart.locator('.chart-tip')).toContainText('Income');
    await chart.getByRole('button', { name: /as a table/ }).click();
    await expect(chart.getByRole('row')).toHaveCount(7);
  });
});

test.describe('transactions', () => {
  test('income raises the balance and expenses lower it', async ({ page }) => {
    const before = await readDashboard(page);
    await addTransaction(page, { type: 'Income', title: 'Bonus', amount: '10,000', category: 'Salary' });
    const afterIncome = await readDashboard(page);
    expect(afterIncome).toMatchObject({ income: before.income + 10000, balance: before.balance + 10000, savings: before.savings + 10000 });

    await addTransaction(page, { title: 'Bus fare', amount: '250.50', category: 'Transportation' });
    const afterExpense = await readDashboard(page);
    expect(afterExpense).toMatchObject({
      expenses: before.expenses + 250.5,
      balance: before.balance + 9749.5,
      remaining: before.remaining - 250.5,
    });
    await expect(page.getByTestId('recent-transactions')).toContainText('Bus fare');
    await expect(page.getByTestId('activity-feed')).toContainText('Bus fare');
  });

  test('view, edit and delete recalculate everything', async ({ page }) => {
    const before = await readDashboard(page);
    await addTransaction(page, { title: 'Test lamp', amount: 1000, category: 'Shopping' });
    await goTo(page, 'Transactions');
    await page.getByRole('button', { name: /^Test lamp/ }).click();
    await expect(dialog(page)).toContainText('TXN-');
    await dialog(page).getByRole('button', { name: 'Edit' }).click();
    await dialog(page).getByLabel('Amount').fill('1600');
    await dialog(page).getByLabel('Title').fill('Desk lamp');
    await dialog(page).getByRole('button', { name: 'Save changes' }).click();
    const edited = await readDashboard(page);
    expect(edited).toMatchObject({ balance: before.balance - 1600, expenses: before.expenses + 1600 });

    await goTo(page, 'Transactions');
    await page.getByRole('button', { name: 'Delete Desk lamp' }).click();
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: /^Desk lamp/ })).toBeVisible();
    await page.getByRole('button', { name: 'Delete Desk lamp' }).click();
    await dialog(page).getByRole('button', { name: 'Delete transaction' }).click();
    await expect(page.getByRole('button', { name: /^Desk lamp/ })).toHaveCount(0);
    expect(await readDashboard(page)).toEqual(before);
  });

  test('moving a transaction to another month moves its effect', async ({ page }) => {
    const before = await readDashboard(page);
    await addTransaction(page, { title: 'Old receipt', amount: 900, category: 'Shopping', date: '2026-11-10' });
    const after = await readDashboard(page);
    expect(after.expenses).toBe(before.expenses);
    expect(after.balance).toBe(before.balance - 900);
  });

  test('search, filters and sorting', async ({ page }) => {
    await goTo(page, 'Transactions');
    const rows = page.getByTestId('transaction-row');
    await page.getByLabel('Search transactions').fill('petrol');
    await expect(rows).toHaveCount(6);
    await page.getByLabel('From date').fill('2026-11-01');
    await expect(rows).toHaveCount(2);
    await page.reload();
    await expect(rows).toHaveCount(2);
    await page.getByRole('button', { name: 'Clear filters' }).click();

    await page.getByLabel('Type', { exact: true }).selectOption('income');
    await expect(page.locator('.amount-out')).toHaveCount(0);
    await page.getByLabel('Category', { exact: true }).selectOption({ label: 'Salary' });
    await expect(rows).toHaveCount(6);
    await page.getByRole('button', { name: 'Clear filters' }).click();

    const amounts = async () => (await rows.locator('.amount').allInnerTexts()).map((text) => Math.abs(toNumber(text)));
    await page.getByLabel('Sort by').selectOption('amount-desc');
    let list = await amounts();
    expect(list).toEqual([...list].sort((a, b) => b - a));
    await page.getByRole('button', { name: 'Amount' }).click();
    await expect(page.getByLabel('Sort by')).toHaveValue('amount-asc');
    list = await amounts();
    expect(list).toEqual([...list].sort((a, b) => a - b));
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByText('Page 2 of')).toBeVisible();

    await page.getByLabel('Search transactions').fill('zzzz');
    await expect(page.getByText('No matching transactions')).toBeVisible();
  });

  test('rapid filter changes all count, and links to filtered lists work', async ({ page }) => {
    await goTo(page, 'Transactions');
    // Fire the changes back to back, with no time to render in between.
    await page.evaluate(() => {
      const set = (label, value) => {
        const control = document.querySelector(`[aria-label="${label}"]`);
        const prototype = control.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, 'value').set.call(control, value);
        control.dispatchEvent(new Event(control.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      };
      set('Type', 'expense');
      set('From date', '2026-11-01');
      set('Search transactions', 'petrol');
    });
    await expect(page.getByTestId('transaction-row')).toHaveCount(2);
    await expect(page).toHaveURL(/type=expense/);
    await expect(page).toHaveURL(/from=2026-11-01/);
    await goTo(page, 'Transactions');
    await expect(page.getByTestId('transaction-row')).toHaveCount(12);

    await goTo(page, 'Categories');
    await page.getByTestId('category-item').filter({ hasText: 'Salary' }).getByRole('link').click();
    await expect(page.getByTestId('transaction-row')).toHaveCount(6);
    await page.getByLabel('Search transactions').fill('nothing');
    await page.goBack();
    await page.goForward();
    await expect(page.getByLabel('Category', { exact: true })).toHaveValue('cat-salary');
  });

  test('validation blocks bad input and a double click saves once', async ({ page }) => {
    await page.getByRole('banner').getByRole('button', { name: 'Add transaction' }).click();
    const form = dialog(page);
    const submit = form.getByRole('button', { name: 'Add transaction' });
    await submit.click();
    await expect(form.getByText('Title is required.')).toBeVisible();
    await expect(form.getByText('Amount is required.')).toBeVisible();
    await expect(form.getByText('Choose a category.')).toBeVisible();
    await expect(form.getByLabel('Title')).toBeFocused();

    await form.getByLabel('Title').fill('Double click');
    await form.getByLabel('Category').selectOption({ label: 'Shopping' });
    for (const [value, message] of [
      ['-50', 'Enter a positive number'],
      ['abc', 'Enter a positive number'],
      ['0', 'greater than zero'],
      ['99999999999', 'too large'],
    ]) {
      await form.getByLabel('Amount').fill(value);
      await submit.click();
      await expect(form.getByText(message)).toBeVisible();
    }
    await form.getByLabel('Amount').fill('75');
    await form.getByLabel('Date').fill('2026-12-25');
    await submit.click();
    await expect(form.getByText('cannot be in the future')).toBeVisible();
    await form.getByLabel('Date').fill(TODAY);
    await submit.evaluate((button) => {
      button.click();
      button.click();
    });
    await expect(form).toBeHidden();
    const data = await readStorage(page);
    expect(data.transactions.filter((t) => t.title === 'Double click')).toHaveLength(1);
  });
});

test.describe('budgets', () => {
  const budgetCard = (page, name) => page.getByTestId('budget-card').filter({ has: page.getByRole('heading', { name }) });

  test('create, track, warn, exceed, edit and delete', async ({ page }) => {
    await goTo(page, 'Categories');
    await page.getByRole('button', { name: 'Create category' }).click();
    await dialog(page).getByLabel('Name').fill('Pet care');
    await dialog(page).getByRole('button', { name: 'Create category' }).click();

    await goTo(page, 'Budgets');
    const totalBefore = await amountIn(card(page, 'budget-total'));
    await page.getByRole('button', { name: 'Create budget' }).click();
    await dialog(page).getByLabel('Budget for').selectOption({ label: 'Pet care' });
    await dialog(page).getByLabel('Budget amount').fill('20000');
    await dialog(page).getByRole('button', { name: 'Create budget' }).click();
    await expect.poll(() => amountIn(card(page, 'budget-total'))).toBe(totalBefore + 20000);
    await expect(budgetCard(page, 'Pet care')).toContainText('0% used');

    await addTransaction(page, { title: 'Vet visit', amount: 12000, category: 'Pet care' });
    await expect(budgetCard(page, 'Pet care')).toContainText('Rs. 8,000 remaining');
    await expect(budgetCard(page, 'Pet care')).toContainText('60% used');
    await expect(budgetCard(page, 'Pet care')).toContainText('On track');

    await addTransaction(page, { title: 'Pet food', amount: 5000, category: 'Pet care' });
    await expect(budgetCard(page, 'Pet care')).toContainText('Near limit');
    await expect(page.getByText('Pet care is close to its budget: 85% used.')).toBeVisible();

    await addTransaction(page, { title: 'Pet bed', amount: 4000, category: 'Pet care' });
    await expect(budgetCard(page, 'Pet care')).toContainText('Over budget');
    await expect(budgetCard(page, 'Pet care')).toContainText('Rs. 1,000 over budget');

    await page.getByRole('button', { name: 'Edit Pet care budget' }).click();
    await dialog(page).getByLabel('Budget amount').fill('42000');
    await dialog(page).getByRole('button', { name: 'Save changes' }).click();
    await expect(budgetCard(page, 'Pet care')).toContainText('50% used');

    await page.getByRole('button', { name: 'Delete Pet care budget' }).click();
    await dialog(page).getByRole('button', { name: 'Delete budget' }).click();
    await expect(budgetCard(page, 'Pet care')).toHaveCount(0);
    await expect.poll(() => amountIn(card(page, 'budget-total'))).toBe(totalBefore);
  });

  test('copies budgets into a new month', async ({ page }) => {
    await goTo(page, 'Budgets');
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page.getByText('No budgets for January 2027')).toBeVisible();
    await page.getByRole('button', { name: 'Copy from December' }).click();
    await expect(page.getByTestId('budget-card')).toHaveCount(8);
  });
});

test('savings goals: create, add, withdraw, complete, edit and delete', async ({ page }) => {
  const before = await readDashboard(page);
  await goTo(page, 'Savings goals');
  await page.getByRole('button', { name: 'Create goal' }).click();
  await dialog(page).getByLabel('Goal name').fill('New Bicycle');
  await dialog(page).getByLabel('Target amount').fill('5000');
  await dialog(page).getByLabel('Target date').fill('2027-06-30');
  await dialog(page).getByRole('button', { name: 'Create goal' }).click();
  const goal = page.getByTestId('goal-card').filter({ hasText: 'New Bicycle' });
  await expect(goal).toContainText('0% complete');

  const move = async (button, amount, submit) => {
    await goal.getByRole('button', { name: button }).click();
    await dialog(page).getByLabel('Amount').fill(String(amount));
    await dialog(page).getByRole('button', { name: submit }).click();
  };
  await move('Add money to New Bicycle', 99999999, 'Add money');
  await expect(dialog(page).getByText('more than your available balance')).toBeVisible();
  await dialog(page).getByLabel('Amount').fill('2000');
  await dialog(page).getByRole('button', { name: 'Add money' }).click();
  await expect(goal).toContainText('40% complete');
  let now = await readDashboard(page);
  expect(now.available).toBe(before.available - 2000);
  expect(now.balance).toBe(before.balance);
  expect(now.expenses).toBe(before.expenses);

  await goTo(page, 'Savings goals');
  await move('Withdraw from New Bicycle', 500, 'Withdraw money');
  await expect(goal).toContainText('30% complete');
  await move('Add money to New Bicycle', 3500, 'Add money');
  await expect(goal).toContainText('Completed');
  await page.getByRole('button', { name: /^Completed \(2\)/ }).click();
  await expect(goal).toBeVisible();

  await goal.getByRole('button', { name: 'Edit New Bicycle' }).click();
  await dialog(page).getByLabel('Target amount').fill('10000');
  await dialog(page).getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('button', { name: /^All/ }).click();
  await expect(goal).toContainText('50% complete');

  await goal.getByRole('button', { name: 'Delete New Bicycle' }).click();
  await dialog(page).getByRole('button', { name: 'Delete goal' }).click();
  await expect(goal).toHaveCount(0);
  now = await readDashboard(page);
  expect(now).toEqual(before);
});

test.describe('bills', () => {
  test('add, pay once, survive refresh, undo, edit and delete', async ({ page }) => {
    const before = await readDashboard(page);
    await goTo(page, 'Bills');
    await page.getByRole('button', { name: 'Add bill' }).click();
    await dialog(page).getByLabel('Name').fill('Gym Membership');
    await dialog(page).getByLabel('Category').selectOption({ label: 'Healthcare' });
    await dialog(page).getByLabel('Amount').fill('2500');
    await dialog(page).getByLabel('Next due date').fill('2026-12-20');
    await dialog(page).getByRole('button', { name: 'Add bill' }).click();
    const row = page.getByTestId('bill-row').filter({ hasText: 'Gym Membership' });
    await expect(row).toContainText('Overdue');

    await row.getByRole('button', { name: 'Mark Gym Membership as paid' }).click();
    await dialog(page).getByRole('button', { name: 'Mark as paid' }).evaluate((button) => {
      button.click();
      button.click();
    });
    await expect(row).toContainText('Paid');
    await expect(row).toContainText('20 Jan 2027');
    await page.reload();
    await page.reload();
    let data = await readStorage(page);
    expect(data.transactions.filter((t) => t.title === 'Gym Membership')).toHaveLength(1);
    expect(await readDashboard(page)).toMatchObject({ balance: before.balance - 2500, expenses: before.expenses + 2500 });

    await goTo(page, 'Bills');
    await row.getByRole('button', { name: /^Gym Membership/ }).click();
    await expect(page.getByTestId('payment-history')).toContainText('Rs. 2,500');
    await page.getByRole('button', { name: /^Undo payment/ }).click();
    await dialog(page).getByRole('button', { name: 'Undo payment' }).click();
    await expect(page.getByText('No payments recorded yet.')).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Close' }).first().click();
    await expect(row).toContainText('Overdue');
    expect(await readDashboard(page)).toEqual(before);

    await goTo(page, 'Bills');
    await row.getByRole('button', { name: 'Edit Gym Membership' }).click();
    await dialog(page).getByLabel('Amount').fill('3000');
    await dialog(page).getByLabel('Billing frequency').selectOption('yearly');
    await dialog(page).getByRole('button', { name: 'Save changes' }).click();
    await expect(row).toContainText('Rs. 3,000');
    await row.getByRole('button', { name: 'Delete Gym Membership' }).click();
    await dialog(page).getByRole('button', { name: 'Delete bill' }).click();
    await expect(row).toHaveCount(0);
  });

  test('deleting the expense of a paid bill reopens the bill', async ({ page }) => {
    await page.getByRole('button', { name: 'Pay Gas Bill' }).click();
    await dialog(page).getByRole('button', { name: 'Mark as paid' }).click();
    await expect(page.getByTestId('upcoming-bills')).not.toContainText('Gas Bill');
    await goTo(page, 'Transactions');
    await page.getByRole('button', { name: 'Delete Gas Bill' }).first().click();
    await expect(dialog(page)).toContainText('go back to unpaid');
    await dialog(page).getByRole('button', { name: 'Delete transaction' }).click();
    await goTo(page, 'Dashboard');
    await expect(page.getByTestId('upcoming-bills')).toContainText('Gas Bill');
  });
});

test('categories: create, edit and delete with records moved safely', async ({ page }) => {
  const before = await readDashboard(page);
  await goTo(page, 'Categories');
  await page.getByRole('button', { name: 'Create category' }).click();
  await dialog(page).getByLabel('Name').fill('shopping');
  await dialog(page).getByRole('button', { name: 'Create category' }).click();
  await expect(dialog(page).getByText('already exists')).toBeVisible();
  await dialog(page).getByLabel('Name').fill('Hobbies');
  await dialog(page).getByRole('button', { name: 'Purple' }).click();
  await dialog(page).getByRole('button', { name: 'book icon' }).click();
  await dialog(page).getByRole('button', { name: 'Create category' }).click();
  await expect(page.getByTestId('categories-expense')).toContainText('Hobbies');

  await addTransaction(page, { title: 'Paint set', amount: 700, category: 'Hobbies' });
  await page.getByRole('button', { name: 'Edit Hobbies' }).click();
  await dialog(page).getByLabel('Name').fill('Art and Hobbies');
  await dialog(page).getByRole('button', { name: 'Save changes' }).click();
  await goTo(page, 'Transactions');
  await expect(page.getByTestId('transaction-row').filter({ hasText: 'Paint set' })).toContainText('Art and Hobbies');

  await goTo(page, 'Categories');
  await page.getByRole('button', { name: 'Delete Art and Hobbies' }).click();
  await expect(dialog(page)).toContainText('1 transaction');
  await dialog(page).getByLabel('Move records to').selectOption({ label: 'Entertainment' });
  await dialog(page).getByRole('button', { name: 'Move and delete' }).click();
  await goTo(page, 'Transactions');
  await expect(page.getByTestId('transaction-row').filter({ hasText: 'Paint set' })).toContainText('Entertainment');
  expect((await readDashboard(page)).balance).toBe(before.balance - 700);
});

test.describe('analytics', () => {
  test('matches the dashboard and follows the selected period', async ({ page }) => {
    const dashboard = await readDashboard(page);
    await goTo(page, 'Analytics');
    await page.getByRole('button', { name: 'Month', exact: true }).click();
    await expect.poll(() => amountIn(card(page, 'report-income'))).toBe(dashboard.income);
    expect(await amountIn(card(page, 'report-expenses'))).toBe(dashboard.expenses);
    expect(await amountIn(card(page, 'report-net'))).toBe(dashboard.savings);
    expect(await amountIn(card(page, 'report-daily'))).toBe(Math.round(dashboard.expenses / 24));
    await expect(page.getByTestId('monthly-report').getByRole('row')).toHaveCount(2);

    await page.getByRole('button', { name: 'All time' }).click();
    await expect.poll(() => amountIn(card(page, 'report-net'))).toBe(dashboard.balance);
    await expect(page.getByTestId('monthly-report').getByRole('row')).toHaveCount(7);
    await expect(page.getByTestId('yearly-report')).toContainText('2026');
    await page.getByTestId('category-report').getByRole('button', { name: 'Income' }).click();
    await expect(page.getByTestId('category-report')).toContainText('Monthly income report');

    await page.getByRole('button', { name: 'Year', exact: true }).click();
    await page.getByRole('button', { name: 'Previous year' }).click();
    await expect.poll(() => amountIn(card(page, 'report-income'))).toBe(0);
  });
});

test.describe('settings and data', () => {
  test('currency: convert, then change symbol only', async ({ page }) => {
    const before = await readDashboard(page);
    await goTo(page, 'Settings');
    await page.getByLabel('Currency').selectOption('USD');
    await dialog(page).getByRole('button', { name: 'Switch currency' }).click();
    await expect(dialog(page).getByText('Enter a rate greater than zero.')).toBeVisible();
    await dialog(page).getByLabel(/Exchange rate/).fill('250');
    await dialog(page).getByRole('button', { name: 'Switch currency' }).click();
    await goTo(page, 'Dashboard');
    await expect(page.getByTestId('total-balance')).toContainText('$');
    expect(await amountIn(page.getByTestId('total-balance'))).toBeCloseTo(before.balance / 250, 1);
    await expect(page.locator('main')).not.toContainText('Rs.');

    const usd = await amountIn(page.getByTestId('total-balance'));
    await goTo(page, 'Settings');
    await page.getByLabel('Currency').selectOption('EUR');
    await dialog(page).getByLabel(/Keep the numbers/).check();
    await dialog(page).getByRole('button', { name: 'Switch currency' }).click();
    await goTo(page, 'Dashboard');
    await expect(page.getByTestId('total-balance')).toContainText('€');
    expect(await amountIn(page.getByTestId('total-balance'))).toBe(usd);
  });

  test('profile, date format, theme and notification settings persist', async ({ page }) => {
    await goTo(page, 'Settings');
    await page.getByLabel('Email').fill('not-an-email');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    await page.getByLabel('Full name').fill('Sana Malik');
    await page.getByLabel('Email').fill('sana@example.com');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await page.getByLabel('Date format').selectOption('yyyy-MM-dd');
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    for (const name of [/Bill reminders/, /Budget alerts/, /Goal updates/]) await page.getByRole('switch', { name }).uncheck();
    await expect(page.getByRole('button', { name: 'Notifications, 0 active' })).toBeVisible();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByLabel('Full name')).toHaveValue('Sana Malik');
    await goTo(page, 'Dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back, Sana');
    await goTo(page, 'Transactions');
    await expect(page.getByTestId('transaction-row').first()).toContainText(/2026-12-\d\d/);
  });

  test('profile photo is resized and saved', async ({ page }) => {
    await goTo(page, 'Settings');
    const buffer = await page.locator('.balance-card, .card').first().screenshot();
    await page.getByLabel('Profile photo').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer });
    await expect(page.locator('.profile-photo img')).toBeVisible();
    await page.reload();
    await expect(page.locator('.profile-photo img')).toBeVisible();
    expect((await readStorage(page)).settings.profile.avatar.length).toBeLessThan(40_000);
  });

  test('records survive a refresh', async ({ page }) => {
    await addTransaction(page, { title: 'Persistent item', amount: 321, category: 'Shopping' });
    const before = await readDashboard(page);
    await page.reload();
    expect(await readDashboard(page)).toEqual(before);
    await goTo(page, 'Transactions');
    await expect(page.getByText('Persistent item')).toBeVisible();
  });

  test('CSV export contains the filtered transactions', async ({ page }) => {
    await goTo(page, 'Transactions');
    await page.getByLabel('Category', { exact: true }).selectOption({ label: 'Salary' });
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()]);
    expect(download.suggestedFilename()).toBe(`hisaab-transactions-${TODAY}.csv`);
    const lines = (await readFile(await download.path(), 'utf8')).trim().split('\r\n');
    expect(lines).toHaveLength(7);
    expect(lines[0]).toContain('Transaction ID,Date,Title,Type,Category,Payment Method,Amount (PKR)');
    expect(lines[1]).toContain('2026-12-01,Monthly Salary,Income,Salary,Bank Transfer,85000');
  });

  test('backup, start fresh, restore, and reset demo data', async ({ page }) => {
    const original = await readDashboard(page);
    await addTransaction(page, { title: 'Marker', amount: 111, category: 'Shopping' });
    const changed = await readDashboard(page);
    await goTo(page, 'Settings');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download' }).click()]);
    const backup = await readFile(await download.path());

    await page.getByRole('button', { name: 'Clear all' }).click();
    await dialog(page).getByRole('button', { name: 'Clear all records' }).click();
    expect((await readDashboard(page)).balance).toBe(0);
    await expect(page.getByText('No transactions in this period')).toBeVisible();
    for (const [link, text] of [['Transactions', 'No transactions yet'], ['Budgets', 'No budgets for'], ['Savings goals', 'No savings goals yet'], ['Bills', 'No bills yet']]) {
      await goTo(page, link);
      await expect(page.getByText(text)).toBeVisible();
    }
    await goTo(page, 'Analytics');
    await expect(page.getByText('Nothing to show yet').first()).toBeVisible();
    await page.reload();
    expect((await readStorage(page)).transactions).toHaveLength(0);

    await goTo(page, 'Settings');
    await page.getByLabel('Backup file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
    await expect(page.getByText('This file is not a Hisaab backup.')).toBeVisible();
    await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: backup });
    await dialog(page).getByRole('button', { name: 'Restore backup' }).click();
    expect(await readDashboard(page)).toEqual(changed);

    await goTo(page, 'Settings');
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Reset demo data' }).click();
    expect(await readDashboard(page)).toEqual(original);
  });

  test('damaged storage is recovered and the original kept', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('hisaab:data', '{broken'));
    await page.reload();
    await expect(page.getByText('Your saved data could not be read')).toBeVisible();
    expect(await amountIn(page.getByTestId('total-balance'))).toBeGreaterThan(0);
    expect(await page.evaluate(() => localStorage.getItem('hisaab:unreadable-backup'))).toBe('{broken');
  });

  test('a change in one tab appears in another', async ({ page, context }) => {
    const other = await context.newPage();
    await other.clock.setFixedTime(new Date(`${TODAY}T10:00:00`));
    await other.goto('/transactions');
    await addTransaction(page, { title: 'From first tab', amount: 50, category: 'Shopping' });
    await expect(other.getByText('From first tab')).toBeVisible();
  });
});
