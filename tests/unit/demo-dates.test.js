import { expect, it } from 'vitest';
import { createInitialState } from '../../src/data/initialData.js';
import { balanceOf } from '../../src/services/financeCalculations.js';
import { toISO } from '../../src/utils/dateHelpers.js';

// A leap year, so every calendar day is covered. Two halves keep each test short.
it.each([[0, 183], [183, 366]])('demo data can be created on days %i to %i of the year', (from, to) => {
  for (let day = from; day < to; day += 1) {
    const now = new Date(2028, 0, 1 + day, 10);
    const state = createInitialState(now);
    expect(balanceOf(state).available, toISO(now)).toBeGreaterThan(0);
    expect(state.transactions.length, toISO(now)).toBeGreaterThanOrEqual(30);
  }
}, 30_000);
