import { Link } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';
import { useFinance } from '../../hooks/useFinance.js';
import { billsOverview } from '../../services/financeCalculations.js';
import { relativeDue } from '../../utils/dateHelpers.js';
import { Button } from '../common/Button.jsx';
import { Card } from '../common/Card.jsx';
import { CategoryIcon, EmptyState } from '../common/Display.jsx';

export function UpcomingBills({ onPay, className }) {
  const { state, money, categoryOf } = useFinance();
  const { unpaid } = billsOverview(state);
  return (
    <Card
      title="Upcoming bills"
      subtitle={unpaid.length ? `${unpaid.length} waiting for payment` : undefined}
      className={className}
      data-testid="upcoming-bills"
      actions={<Link to="/bills" className="text-link">All bills</Link>}
    >
      {unpaid.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="Nothing due">Every bill for this period is paid.</EmptyState>
      ) : (
        <ul className="rows">
          {unpaid.slice(0, 5).map((bill) => (
            <li key={bill.id} className="bill-row">
              <CategoryIcon category={categoryOf(bill.categoryId)} />
              <span className="row-text">
                <span>{bill.name}</span>
                <small className={bill.status === 'overdue' ? 'is-bad' : ''}>
                  {money(bill.amount)} · {relativeDue(bill.dueDate)}
                </small>
              </span>
              <Button variant="secondary" className="btn-s" aria-label={`Pay ${bill.name}`} onClick={() => onPay(bill.id)}>Pay</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
