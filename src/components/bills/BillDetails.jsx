import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { BILL_KINDS, FREQUENCIES } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { sum } from '../../services/financeCalculations.js';
import { Button, IconButton } from '../common/Button.jsx';
import { ConfirmDialog } from '../common/ConfirmDialog.jsx';
import { StatusBadge } from '../common/Display.jsx';
import { Modal } from '../common/Modal.jsx';

export function BillDetails({ bill, onPay, onClose }) {
  const { actions, money, date, categoryOf } = useFinance();
  const [undoing, setUndoing] = useState(null);
  return (
    <Modal title={bill.name} onClose={onClose}>
      <dl className="details">
        <div><dt>Status</dt><dd><StatusBadge status={bill.status} /></dd></div>
        <div><dt>Type</dt><dd>{BILL_KINDS[bill.kind]}</dd></div>
        <div><dt>Category</dt><dd>{categoryOf(bill.categoryId)?.name}</dd></div>
        <div><dt>Amount</dt><dd>{money(bill.amount)}, {FREQUENCIES[bill.frequency].toLowerCase()}</dd></div>
        <div><dt>Next due</dt><dd>{date(bill.dueDate)}</dd></div>
        <div><dt>Payment method</dt><dd>{bill.paymentMethod}</dd></div>
        <div><dt>Bill ID</dt><dd>{bill.id}</dd></div>
      </dl>
      <h3 className="section-label">
        Payment history
        {bill.payments.length > 0 && <span>{money(sum(bill.payments))} paid in total</span>}
      </h3>
      {bill.payments.length === 0 ? (
        <p className="muted">No payments recorded yet.</p>
      ) : (
        <ul className="history" data-testid="payment-history">
          {bill.payments.map((payment) => (
            <li key={payment.id}>
              <span className="row-text">
                <span>Due {date(payment.periodDue)}</span>
                <small>Paid {date(payment.paidOn)} · {payment.paymentMethod}</small>
              </span>
              <span className="amount">{money(payment.amount)}</span>
              <IconButton icon={Undo2} size={16} label={`Undo payment for ${date(payment.periodDue)}`} onClick={() => setUndoing(payment)} />
            </li>
          ))}
        </ul>
      )}
      <footer className="modal-foot">
        <Button variant="secondary" onClick={onClose}>Close</Button>
        <Button onClick={onPay}>{bill.status === 'paid' ? 'Pay next one early' : 'Mark as paid'}</Button>
      </footer>
      {undoing && (
        <ConfirmDialog
          title="Undo this payment?"
          confirmLabel="Undo payment"
          onClose={() => setUndoing(null)}
          onConfirm={() => {
            actions.undoBillPayment({ billId: bill.id, paymentId: undoing.id });
            toast.success('Payment undone.');
          }}
        >
          <p>
            The {money(undoing.amount)} expense will be removed and the bill due {date(undoing.periodDue)} will be unpaid again.
          </p>
        </ConfirmDialog>
      )}
    </Modal>
  );
}
