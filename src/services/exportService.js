import { CURRENCIES } from '../data/constants.js';
import { todayISO } from '../utils/dateHelpers.js';

/** Quote when needed, and stop spreadsheets from running text that looks like a formula. */
function csvCell(value) {
  let text = String(value ?? '');
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function transactionsToCsv(transactions, categories, currency) {
  const names = new Map(categories.map(({ id, name }) => [id, name]));
  const header = [
    'Transaction ID',
    'Date',
    'Title',
    'Type',
    'Category',
    'Payment Method',
    `Amount (${CURRENCIES[currency] ? currency : 'PKR'})`,
    'Description',
    'Notes',
  ];
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((item) => [
      item.id,
      item.date,
      item.title,
      item.type === 'income' ? 'Income' : 'Expense',
      names.get(item.categoryId),
      item.paymentMethod,
      item.amount,
      item.description,
      item.notes,
    ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

function download(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTransactionsCsv(transactions, categories, currency) {
  // The byte-order mark makes Excel read the file as UTF-8.
  const csv = `\uFEFF${transactionsToCsv(transactions, categories, currency)}`;
  download(csv, `hisaab-transactions-${todayISO()}.csv`, 'text/csv;charset=utf-8');
}

export function downloadBackup(state) {
  download(JSON.stringify(state, null, 2), `hisaab-backup-${todayISO()}.json`, 'application/json');
}
