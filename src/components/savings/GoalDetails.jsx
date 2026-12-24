import { useFinance } from '../../hooks/useFinance.js';
import { formatPercent } from '../../utils/formatCurrency.js';
import { ProgressBar, StatusBadge } from '../common/Display.jsx';
import { Modal } from '../common/Modal.jsx';

export function GoalDetails({ goal, onClose }) {
  const { money, date } = useFinance();
  const entries = [...goal.entries].reverse().sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Modal title={goal.name} description={goal.description || undefined} onClose={onClose}>
      <p className="record-figure"><strong>{money(goal.saved)}</strong> of {money(goal.targetAmount)}</p>
      <ProgressBar value={goal.progress} status={goal.status} label={`${goal.name} progress`} />
      <dl className="details">
        <div><dt>Status</dt><dd><StatusBadge status={goal.status} /></dd></div>
        <div><dt>Progress</dt><dd>{formatPercent(goal.progress, 1)}</dd></div>
        <div><dt>Target date</dt><dd>{date(goal.targetDate)}</dd></div>
        <div><dt>Created</dt><dd>{date(goal.createdDate)}</dd></div>
        <div><dt>Goal ID</dt><dd>{goal.id}</dd></div>
      </dl>
      <h3 className="section-label">History</h3>
      {entries.length === 0 ? (
        <p className="muted">No money has been added yet.</p>
      ) : (
        <ul className="history">
          {entries.map(({ id, type, amount, date: day, note }) => (
            <li key={id}>
              <span className="row-text">
                <span>{type === 'deposit' ? 'Added' : 'Withdrawn'}</span>
                <small>{date(day)}{note && ` · ${note}`}</small>
              </span>
              <span className={`amount ${type === 'deposit' ? 'amount-in' : 'amount-out'}`}>
                {money(type === 'deposit' ? amount : -amount, { signed: true })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
