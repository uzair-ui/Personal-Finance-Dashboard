import {
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getDaysInMonth,
  isValid,
  parseISO,
  setDate,
  startOfMonth,
} from 'date-fns';

/*
 * Dates are stored as local calendar days ("yyyy-MM-dd") and months as "yyyy-MM".
 * Both sort and compare correctly as plain strings and never shift with time zones.
 */
export const toISO = (date) => format(date, 'yyyy-MM-dd');
export const todayISO = () => toISO(new Date());
export const monthKey = (iso) => iso.slice(0, 7);
export const currentMonth = () => monthKey(todayISO());

export function isValidISODate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value));
}

export const isValidMonth = (value) => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

const monthToDate = (key) => parseISO(`${key}-01`);

export const shiftMonth = (key, amount) => format(addMonths(monthToDate(key), amount), 'yyyy-MM');
export const monthLabel = (key, pattern = 'MMMM yyyy') => format(monthToDate(key), pattern);
export const monthStart = (key) => toISO(startOfMonth(monthToDate(key)));
export const monthEnd = (key) => toISO(endOfMonth(monthToDate(key)));
export const daysBetween = (from, to) => differenceInCalendarDays(parseISO(to), parseISO(from));

export function shiftDays(iso, days) {
  const date = parseISO(iso);
  date.setDate(date.getDate() + days);
  return toISO(date);
}

/** Inclusive list of month keys touched by a date range. */
export function monthsInRange(start, end) {
  const months = [];
  for (let key = monthKey(start); key <= monthKey(end); key = shiftMonth(key, 1)) months.push(key);
  return months;
}

export function formatDate(iso, pattern = 'dd MMM yyyy') {
  if (!isValidISODate(iso)) return '—';
  return format(parseISO(iso), pattern);
}

/** Add months while keeping the bill's original day: 31 Jan -> 28 Feb -> 31 Mar. */
export function addMonthsAnchored(iso, months, anchorDay = Number(iso.slice(8))) {
  const target = addMonths(startOfMonth(parseISO(iso)), months);
  return toISO(setDate(target, Math.min(anchorDay, getDaysInMonth(target))));
}

const MONTHS_PER_CYCLE = { monthly: 1, quarterly: 3, yearly: 12 };

export function nextOccurrence(iso, frequency, anchorDay) {
  if (frequency === 'weekly') return toISO(addWeeks(parseISO(iso), 1));
  return addMonthsAnchored(iso, MONTHS_PER_CYCLE[frequency] ?? 1, anchorDay);
}

export function relativeDue(iso, today = todayISO()) {
  const days = daysBetween(today, iso);
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days === -1) return '1 day overdue';
  return days < 0 ? `${-days} days overdue` : `Due in ${days} days`;
}
