import { useState } from 'react';
import { useFinance } from '../../hooks/useFinance.js';
import { categoryBreakdown, inRange, sum } from '../../services/financeCalculations.js';
import { monthEnd, monthLabel, monthStart } from '../../utils/dateHelpers.js';
import { formatPercent } from '../../utils/formatCurrency.js';
import { Card } from '../common/Card.jsx';
import { DataTable } from '../common/ChartCard.jsx';
import { CategoryIcon } from '../common/Display.jsx';
import { Segmented } from '../common/Segmented.jsx';

const signedPercent = (value) => (value === null ? '—' : `${value > 0 ? '+' : ''}${formatPercent(value, 1)}`);

export function MonthlyReport({ rows }) {
  const { money } = useFinance();
  return (
    <Card title="Monthly summary" subtitle="Whole calendar months, newest first" className="col-12" data-testid="monthly-report">
      <DataTable
        caption="Monthly summary"
        rows={[...rows].reverse()}
        columns={[
          { key: 'key', label: 'Month', format: (month) => monthLabel(month, 'MMM yyyy') },
          { key: 'income', label: 'Income', format: (value) => money(value) },
          { key: 'expenses', label: 'Expenses', format: (value) => money(value) },
          { key: 'net', label: 'Savings', format: (value) => money(value) },
          { key: 'savingsRate', label: 'Savings rate', format: (value) => formatPercent(value) },
          { key: 'closing', label: 'Closing balance', format: (value) => money(value) },
          { key: 'growth', label: 'Growth', format: signedPercent },
        ]}
      />
    </Card>
  );
}

export function YearlyReport({ rows }) {
  const { money } = useFinance();
  return (
    <Card title="Yearly summary" subtitle="All recorded years" className="col-6" data-testid="yearly-report">
      <DataTable
        caption="Yearly summary"
        rows={[...rows].reverse()}
        columns={[
          { key: 'key', label: 'Year' },
          { key: 'income', label: 'Income', format: (value) => money(value) },
          { key: 'expenses', label: 'Expenses', format: (value) => money(value) },
          { key: 'net', label: 'Savings', format: (value) => money(value) },
          { key: 'topCategory', label: 'Top expense', format: (category) => category?.name ?? '—' },
        ]}
      />
    </Card>
  );
}

export function TopCategories({ breakdown }) {
  const { money } = useFinance();
  return (
    <Card title="Highest spending categories" subtitle="Top five in this period" className="col-6">
      {breakdown.length === 0 ? (
        <p className="muted">There are no expenses in this period.</p>
      ) : (
        <ol className="rows">
          {breakdown.slice(0, 5).map(({ category, amount, count, average, share }) => (
            <li key={category.id} className="bill-row">
              <CategoryIcon category={category} />
              <span className="row-text">
                <span>{category.name}</span>
                <small>{count} {count === 1 ? 'payment' : 'payments'}, {money(Math.round(average))} on average</small>
              </span>
              <span className="row-end">
                <span className="amount">{money(amount)}</span>
                <small>{formatPercent(share)}</small>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/** Income or expenses by category for each month. */
export function CategoryReport({ months }) {
  const { state, money } = useFinance();
  const [type, setType] = useState('expense');
  const shown = months.slice(-6);
  const perMonth = shown.map((month) =>
    categoryBreakdown(inRange(state.transactions, monthStart(month), monthEnd(month)), state.categories, type),
  );
  const rows = state.categories
    .filter((category) => category.type === type)
    .map((category) => {
      const amounts = perMonth.map((breakdown) => breakdown.find((row) => row.category.id === category.id)?.amount ?? 0);
      return { key: category.id, name: category.name, ...Object.fromEntries(shown.map((month, index) => [month, amounts[index]])), total: sum(amounts, (value) => value) };
    })
    .filter(({ total }) => total > 0)
    .sort((a, b) => b.total - a.total);
  const totals = { key: 'total', name: 'Total', total: sum(rows, (row) => row.total) };
  for (const month of shown) totals[month] = sum(rows, (row) => row[month]);
  const blankZero = (value) => (value ? money(value) : '—');

  return (
    <Card
      title={type === 'expense' ? 'Monthly expense report' : 'Monthly income report'}
      subtitle={months.length > 6 ? 'Latest six months of the period' : 'By category'}
      className="col-12 card-has-total"
      data-testid="category-report"
      actions={
        <Segmented label="Report type" value={type} onChange={setType} options={[{ value: 'expense', label: 'Expenses' }, { value: 'income', label: 'Income' }]} />
      }
    >
      {rows.length === 0 ? (
        <p className="muted">Nothing recorded in these months.</p>
      ) : (
        <DataTable
          caption={type === 'expense' ? 'Monthly expense report' : 'Monthly income report'}
          rows={[...rows, totals]}
          columns={[
            { key: 'name', label: 'Category' },
            ...shown.map((month) => ({ key: month, label: monthLabel(month, 'MMM yy'), format: blankZero })),
            { key: 'total', label: 'Total', format: blankZero },
          ]}
        />
      )}
    </Card>
  );
}
