import { test as base, expect } from '@playwright/test';

/** A fixed "today" keeps the demo data, and so every expected number, the same on any day. */
export const TODAY = '2026-12-24';

export const test = base.extend({
  page: async ({ page }, use) => {
    const problems = [];
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) problems.push(`${message.type()}: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
    await page.clock.setFixedTime(new Date(`${TODAY}T10:00:00`));
    await use(page);
    expect(problems, 'browser console should stay clean').toEqual([]);
  },
});

export { expect };

/** "−Rs. 1,234.50" -> -1234.5 */
export const toNumber = (text) => Number(text.replace('Rs.', '').replace('−', '-').replace(/[^\d.-]/g, ''));

export const amountIn = async (locator) => toNumber(await locator.innerText());

export const card = (page, id) => page.getByTestId(id).locator('.metric-value');

export const dialog = (page) => page.getByRole('dialog').last();

const HEADINGS = { Dashboard: /^Welcome back/, Bills: /^Bills and/ };

/** Move between pages the way a user does, and wait until the new page has replaced the old. */
export async function goTo(page, name) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(HEADINGS[name] ?? name);
}

export async function readDashboard(page) {
  await goTo(page, 'Dashboard');
  const [balance, available, income, expenses, savings, budget, remaining] = await Promise.all([
    amountIn(page.getByTestId('total-balance')),
    amountIn(page.getByTestId('available-balance')),
    ...['income', 'expenses', 'savings', 'budget', 'remaining'].map((name) => amountIn(card(page, `card-${name}`))),
  ]);
  return { balance, available, income, expenses, savings, budget, remaining };
}

export async function addTransaction(page, { type = 'Expense', title, amount, category, date }) {
  await page.getByRole('banner').getByRole('button', { name: 'Add transaction' }).click();
  const form = dialog(page);
  await form.getByRole('button', { name: type, exact: true }).click();
  await form.getByLabel('Title').fill(title);
  await form.getByLabel('Amount').fill(String(amount));
  await form.getByLabel('Category').selectOption({ label: category });
  if (date) await form.getByLabel('Date').fill(date);
  await form.getByRole('button', { name: 'Add transaction' }).click();
  await expect(form).toBeHidden();
}

export const readStorage = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('hisaab:data')));
