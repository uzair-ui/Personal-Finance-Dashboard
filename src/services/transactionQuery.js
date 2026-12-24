/** Filter and sort transactions. Empty filter values are ignored; dates are inclusive. */
export function queryTransactions(transactions, categories, { q = '', type, category, from, to, sort = 'date-desc' }) {
  const names = new Map(categories.map(({ id, name }) => [id, name]));
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = transactions.filter((item) => {
    if (type && item.type !== type) return false;
    if (category && item.categoryId !== category) return false;
    if (from && item.date < from) return false;
    if (to && item.date > to) return false;
    if (!words.length) return true;
    const text = [item.title, item.description, item.notes, item.id, item.paymentMethod, names.get(item.categoryId)]
      .join(' ')
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const [column, direction] = sort.split('-');
  const sign = direction === 'asc' ? 1 : -1;
  const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
  return matches.sort((a, b) => {
    if (column === 'amount') return sign * (a.amount - b.amount) || newestFirst(a, b);
    return -sign * newestFirst(a, b);
  });
}
