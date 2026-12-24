import { CURRENCIES } from '../data/constants.js';

/** Round to 2 decimals without binary drift (1.005 -> 1.01). */
export const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const withDecimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactNumber = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/**
 * The only place money becomes text. Decimals appear only when they carry information.
 * `signed` adds a leading + to positive values.
 */
export function formatCurrency(amount, currency = 'PKR', { compact = false, signed = false } = {}) {
  const value = roundMoney(Number.isFinite(amount) ? amount : 0);
  const absolute = Math.abs(value);
  const { prefix } = CURRENCIES[currency] ?? CURRENCIES.PKR;
  const formatter = compact && absolute >= 10_000 ? compactNumber : Number.isInteger(absolute) ? wholeNumber : withDecimals;
  const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
  return `${sign}${prefix}${formatter.format(absolute)}`;
}

export function formatPercent(value, digits = 0) {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(digits));
  return `${rounded < 0 ? '−' : ''}${Math.abs(rounded)}%`;
}
