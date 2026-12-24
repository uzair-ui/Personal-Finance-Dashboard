import { dialog, expect, test } from './fixtures.js';

// Animations are off here: this file checks where things settle.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const WIDTHS = [320, 375, 425, 768, 1024, 1280, 1440, 1920, 2560];
const PAGES = ['', 'transactions', 'budgets', 'savings', 'bills', 'analytics', 'categories', 'settings'];

/** Measure the real layout: overflow, clipped labels, escaping buttons and overlapping cards. */
function findLayoutProblems({ allowSplitWords = false } = {}) {
  const problems = [];
  const root = document.documentElement;
  if (root.scrollWidth > root.clientWidth) problems.push(`page scrolls sideways by ${root.scrollWidth - root.clientWidth}px`);
  const visible = (element) => element.checkVisibility({ visibilityProperty: true }) && element.getClientRects().length > 0;
  const name = (element) => `${element.tagName.toLowerCase()}.${String(element.className?.baseVal ?? element.className).split(' ')[0]} "${(element.innerText ?? '').trim().slice(0, 30)}"`;
  const scroller = (element) => element.closest('.table-scroll, .list-filter');
  const scope = document.querySelector('dialog[open]') ?? document.body;

  for (const element of scope.querySelectorAll('*')) {
    if (!visible(element) || element.closest('svg, .sr-only, .skip-link, .recharts-wrapper, .sidebar') || element.closest('.Toastify')) continue;
    const box = element.getBoundingClientRect();
    if (!scroller(element) && (box.right > root.clientWidth + 1 || box.left < -1)) problems.push(`outside the screen: ${name(element)}`);
    const style = getComputedStyle(element);
    const isText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
    if (isText && element.scrollWidth > element.clientWidth + 1 && style.display !== 'inline' && style.textOverflow !== 'ellipsis') {
      problems.push(`clipped text: ${name(element)}`);
    }
    // Supporting lines may shorten; names and amounts may not.
    if (isText && style.textOverflow === 'ellipsis' && element.scrollWidth > element.clientWidth + 1 && !element.matches('small, select')) {
      problems.push(`shortened text: ${name(element)}`);
    }
    if (!allowSplitWords && element.matches('.row-link > span, .row-text > span')) {
      const pen = document.createElement('canvas').getContext('2d');
      pen.font = style.font;
      const longest = Math.max(...element.innerText.split(/\s+/).map((word) => pen.measureText(word).width));
      if (longest > element.clientWidth + 2) problems.push(`word split across lines: ${name(element)}`);
    }
    if (element.matches('button, .btn')) {
      const parent = element.closest('.card, .metric, dialog, .topbar, .mobile-nav');
      const outer = parent?.getBoundingClientRect();
      if (outer && !scroller(element) && (box.right > outer.right + 1 || box.left < outer.left - 1)) problems.push(`button outside its container: ${name(element)}`);
    }
  }
  const cards = [...document.querySelectorAll('main .card, main .metric, main .balance-card')].map((element) => [element, element.getBoundingClientRect()]);
  cards.forEach(([a, boxA], index) => {
    for (const [b, boxB] of cards.slice(index + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const overlapX = Math.min(boxA.right, boxB.right) - Math.max(boxA.left, boxB.left);
      const overlapY = Math.min(boxA.bottom, boxB.bottom) - Math.max(boxA.top, boxB.top);
      if (overlapX > 1 && overlapY > 1) problems.push(`overlap: ${name(a)} and ${name(b)}`);
    }
  });
  for (const chart of document.querySelectorAll('.chart-box')) {
    if (chart.getBoundingClientRect().width < 120 || !chart.querySelector('svg')) problems.push('chart did not render');
  }
  return [...new Set(problems)];
}

async function check(page, label, options) {
  await expect.poll(() => page.evaluate(findLayoutProblems, options), { message: label, timeout: 4000 }).toEqual([]);
}

for (const width of WIDTHS) {
  const height = width < 768 ? 800 : width < 1100 ? 1024 : width > 2000 ? 1440 : 900;
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height } });

    test('every page fits', async ({ page }) => {
      for (const path of PAGES) {
        await page.goto(`/${path}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await check(page, path || 'dashboard');
        await page.waitForTimeout(150);
        await page.screenshot({ path: `screenshots/${width}/${path || 'dashboard'}.png`, fullPage: true });
      }
    });

    test('navigation, forms and dialogs fit', async ({ page }) => {
      const shot = (name) => page.screenshot({ path: `screenshots/${width}/${name}.png` });
      await page.goto('/');
      await page.getByRole('button', { name: /^Notifications/ }).click();
      await check(page, 'notifications');
      await shot('open-notifications');
      await page.keyboard.press('Escape');

      if (width < 768) {
        await page.getByRole('button', { name: 'More' }).click();
        await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Analytics' })).toBeInViewport();
        await page.waitForTimeout(50);
        await shot('open-menu');
        await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Analytics' }).click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Analytics');
        await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
      }

      await page.getByRole('button', { name: 'Add transaction' }).first().click();
      await dialog(page).getByRole('button', { name: 'Add transaction' }).click();
      await check(page, 'transaction form with errors');
      await page.waitForTimeout(50);
      await shot('open-transaction-form');
      await dialog(page).getByRole('button', { name: 'Cancel' }).click();

      await page.goto('/bills');
      await page.getByRole('button', { name: 'Mark Gas Bill as paid' }).click();
      await check(page, 'pay bill form');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /^Internet Bill/ }).click();
      await check(page, 'bill details');
      await page.waitForTimeout(50);
      await shot('open-bill-details');
      await page.keyboard.press('Escape');
      await page.goto('/categories');
      await page.getByRole('button', { name: 'Edit Shopping' }).click();
      await check(page, 'category form');
      await page.waitForTimeout(50);
      await shot('open-category-form');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Delete Shopping' }).click();
      await check(page, 'delete confirmation');
      await page.waitForTimeout(50);
      await shot('open-delete-category');
    });
  });
}

for (const width of [375, 1440]) {
  test(`dark theme at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Use dark theme' }).click();
    for (const path of ['', 'analytics', 'budgets', 'settings']) {
      await page.goto(`/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await check(page, path);
      await page.waitForTimeout(150);
      await page.screenshot({ path: `screenshots/dark-${width}/${path || 'dashboard'}.png`, fullPage: true });
    }
  });
}

for (const width of [320, 768, 1280]) {
  test(`long names and very large amounts at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('hisaab:data'));
      const long = 'Wordwithoutanyspaces'.repeat(4);
      for (const item of data.transactions.filter(({ date }) => date >= '2026-12-01')) {
        Object.assign(item, { title: long, amount: 999999999.99, description: long, notes: long });
      }
      for (const bill of data.bills) Object.assign(bill, { name: long.slice(0, 60), amount: 999999999.99 });
      for (const goal of data.goals) Object.assign(goal, { name: long.slice(0, 60), targetAmount: 999999999.99 });
      for (const category of data.categories) category.name = `${category.name.slice(0, 8)}${long}`.slice(0, 40);
      for (const budget of data.budgets) budget.amount = 999999999.99;
      data.settings.profile.name = long.slice(0, 60);
      localStorage.setItem('hisaab:data', JSON.stringify(data));
    });
    for (const path of PAGES) {
      await page.goto(`/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await check(page, `${path || 'dashboard'} with long content`, { allowSplitWords: true });
      await page.screenshot({ path: `screenshots/stress-${width}/${path || 'dashboard'}.png`, fullPage: true });
    }
  });
}
