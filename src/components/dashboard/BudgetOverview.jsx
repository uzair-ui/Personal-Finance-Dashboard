import { Link } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { useFinance } from '../../hooks/useFinance.js';
import { budgetsForMonth } from '../../services/financeCalculations.js';
import { monthLabel } from '../../utils/dateHelpers.js';
import { formatPercent } from '../../utils/formatCurrency.js';
import { Card } from '../common/Card.jsx';
import { EmptyState, ProgressBar } from '../common/Display.jsx';

export function BudgetOverview({ month, className }) {
  const { state, money, categoryOf } = useFinance();
  const { categories } = budgetsForMonth(state, month);
  return (
    <Card
      title="Budget utilization"
      subtitle={`Highest use in ${monthLabel(month)}`}
      className={className}
      actions={<Link to="/budgets" className="text-link">All budgets</Link>}
    >
      {categories.length === 0 ? (
        <EmptyState icon={Wallet} title="No budgets this month" action={<Link className="btn btn-secondary" to="/budgets">Create a budget</Link>} />
      ) : (
        <ul className="meter-list">
          {categories.slice(0, 5).map((budget) => {
            const name = categoryOf(budget.categoryId)?.name;
            return (
              <li key={budget.id}>
                <div>
                  <span>{name}</span>
                  <span>{formatPercent(budget.utilization)}</span>
                </div>
                <ProgressBar value={budget.utilization} status={budget.status} label={`${name} budget used`} />
                <small>
                  {budget.remaining >= 0 ? `${money(budget.remaining)} left` : `${money(-budget.remaining)} over`} of{' '}
                  {money(budget.amount)}
                </small>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
