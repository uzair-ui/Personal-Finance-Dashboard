import { History } from 'lucide-react';
import { formatDistanceToNowStrict } from 'date-fns';
import { useFinance } from '../../hooks/useFinance.js';
import { Card } from '../common/Card.jsx';
import { EmptyState } from '../common/Display.jsx';

const NOUNS = { income: 'Income', expense: 'Expense', budget: 'Budget', goal: 'Goal', bill: 'Bill', category: 'Category' };
const VERBS = {
  added: 'added', updated: 'updated', deleted: 'deleted', paid: 'paid', reopened: 'payment undone',
  saved: 'topped up', withdrew: 'withdrawn from',
};

export function ActivityFeed({ className }) {
  const { state, money } = useFinance();
  const items = state.activity.slice(0, 7);
  return (
    <Card title="Recent activity" subtitle="Latest changes to your records" className={className} data-testid="activity-feed">
      {items.length === 0 ? (
        <EmptyState icon={History} title="No activity yet">Changes you make will be listed here.</EmptyState>
      ) : (
        <ol className="activity">
          {items.map(({ id, at, entity, action, title, amount }) => (
            <li key={id} className={`activity-${action === 'deleted' ? 'removed' : entity}`}>
              <p>
                <strong>{title}</strong>
                {amount !== null && <span>{money(amount)}</span>}
              </p>
              <small>
                {NOUNS[entity]} {VERBS[action]} · {formatDistanceToNowStrict(new Date(at), { addSuffix: true })}
              </small>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
