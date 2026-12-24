import { Pencil, Trash2 } from 'lucide-react';
import { useFinance } from '../../hooks/useFinance.js';
import { Button } from '../common/Button.jsx';
import { CategoryIcon } from '../common/Display.jsx';
import { Modal } from '../common/Modal.jsx';
import { SignedAmount } from './TransactionList.jsx';

export function TransactionDetails({ transaction, onEdit, onDelete, onClose }) {
  const { state, date, categoryOf } = useFinance();
  const category = categoryOf(transaction.categoryId);
  const bill = state.bills.find(({ id }) => id === transaction.billId);
  const rows = [
    ['Type', transaction.type === 'income' ? 'Income' : 'Expense'],
    ['Category', category?.name],
    ['Date', date(transaction.date)],
    ['Payment method', transaction.paymentMethod],
    ['Description', transaction.description],
    ['Notes', transaction.notes],
    ['Pays bill', bill?.name],
    ['Transaction ID', transaction.id],
  ].filter(([, value]) => value);

  return (
    <Modal title="Transaction details" onClose={onClose}>
      <div className="detail-hero">
        <CategoryIcon category={category} size={22} />
        <div>
          <h3>{transaction.title}</h3>
          <SignedAmount transaction={transaction} />
        </div>
      </div>
      <dl className="details">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <footer className="modal-foot">
        <Button variant="danger-quiet" icon={Trash2} onClick={onDelete}>Delete</Button>
        <Button icon={Pencil} onClick={onEdit}>Edit</Button>
      </footer>
    </Modal>
  );
}
