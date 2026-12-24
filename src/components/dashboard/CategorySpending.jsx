import { ChartPie } from 'lucide-react';
import { useFinance } from '../../hooks/useFinance.js';
import { sum } from '../../services/financeCalculations.js';
import { formatPercent } from '../../utils/formatCurrency.js';
import { Card } from '../common/Card.jsx';
import { EmptyState } from '../common/Display.jsx';

const VISIBLE = 6;

export function CategorySpending({ breakdown, subtitle, className }) {
  const { money } = useFinance();
  const rest = breakdown.slice(VISIBLE);
  const rows = breakdown.slice(0, VISIBLE).map(({ category, amount, share }) => ({
    id: category.id, name: category.name, color: category.color, amount, share,
  }));
  if (rest.length) {
    rows.push({
      id: 'rest',
      name: `${rest.length} smaller ${rest.length === 1 ? 'category' : 'categories'}`,
      color: 'var(--chart-reference)',
      amount: sum(rest),
      share: rest.reduce((total, { share }) => total + share, 0),
    });
  }
  return (
    <Card title="Spending by category" subtitle={subtitle} className={className} data-testid="category-spending">
      {rows.length === 0 ? (
        <EmptyState icon={ChartPie} title="No expenses yet">Expenses in this period will be grouped here.</EmptyState>
      ) : (
        <>
          <div className="share-bar" aria-hidden="true">
            {rows.map(({ id, color, amount }) => <span key={id} style={{ flexGrow: amount, background: color }} />)}
          </div>
          <ul className="share-list">
            {rows.map(({ id, name, color, amount, share }) => (
              <li key={id}>
                <span className="key-box" style={{ background: color }} aria-hidden="true" />
                <span className="share-name">{name}</span>
                <span className="share-amount">{money(amount)}</span>
                <span className="share-percent">{formatPercent(share)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
