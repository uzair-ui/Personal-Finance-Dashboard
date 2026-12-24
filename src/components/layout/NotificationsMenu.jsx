import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarClock, PiggyBank, Wallet } from 'lucide-react';
import { OVERALL_BUDGET } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { buildAlerts } from '../../services/financeCalculations.js';
import { relativeDue } from '../../utils/dateHelpers.js';
import { formatPercent } from '../../utils/formatCurrency.js';
import { IconButton } from '../common/Button.jsx';

const ICONS = { bill: CalendarClock, budget: Wallet, goal: PiggyBank };

export function NotificationsMenu() {
  const { state, money, categoryOf } = useFinance();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const alerts = useMemo(() => buildAlerts(state), [state]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => !ref.current.contains(event.target) && setOpen(false);
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      ref.current.querySelector('button').focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const describe = ({ kind, bill, budget, goal }) => {
    if (kind === 'bill') return [bill.name, `${relativeDue(bill.dueDate)} · ${money(bill.amount)}`];
    if (kind === 'budget') {
      const name = budget.categoryId === OVERALL_BUDGET ? 'Overall' : categoryOf(budget.categoryId)?.name;
      return [
        `${name} budget`,
        budget.status === 'exceeded'
          ? `Over by ${money(-budget.remaining)}`
          : `${formatPercent(budget.utilization)} used · ${money(budget.remaining)} left`,
      ];
    }
    return [
      goal.name,
      goal.status === 'late' ? `Target date passed · ${money(goal.remaining)} to go` : `${goal.daysLeft} days left · ${money(goal.remaining)} to go`,
    ];
  };

  return (
    <div className="notifications" ref={ref}>
      <IconButton
        icon={Bell}
        label={`Notifications, ${alerts.length} active`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      />
      {alerts.length > 0 && <span className="bell-count" aria-hidden="true">{alerts.length}</span>}
      {open && (
        <div className="popover" role="region" aria-label="Notifications">
          <h2>Needs attention</h2>
          {alerts.length === 0 ? (
            <p className="popover-empty">You are all caught up.</p>
          ) : (
            <ul>
              {alerts.map((alert) => {
                const Icon = ICONS[alert.kind];
                const [title, detail] = describe(alert);
                return (
                  <li key={alert.id}>
                    <Link to={alert.to} onClick={() => setOpen(false)}>
                      <span className={`metric-icon tone-${alert.tone === 'danger' ? 'bad' : 'warn'}`}>
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      <span className="row-text">
                        <span>{title}</span>
                        <small>{detail}</small>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
