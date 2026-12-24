import { useState } from 'react';
import { toast } from 'react-toastify';
import { CURRENCIES, PAYMENT_METHODS } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { useForm } from '../../hooks/useForm.js';
import { notifyBudgetChange } from '../../services/budgetNotices.js';
import { monthKey, todayISO } from '../../utils/dateHelpers.js';
import { validateBillPayment } from '../../utils/validators.js';
import { AmountField, Field, FormFooter, OptionSelect } from '../common/Field.jsx';
import { Modal } from '../common/Modal.jsx';

export function PayBillForm({ billId, onClose }) {
  const { state, actions, date } = useFinance();
  // Freeze the bill as opened: the payment is for this due date and no other.
  const [bill] = useState(() => state.bills.find(({ id }) => id === billId));
  const { formError, errors, field, handleSubmit } = useForm({
    initial: { amount: String(bill.amount), paidOn: todayISO(), paymentMethod: bill.paymentMethod },
    validate: (values) => validateBillPayment(values, {}),
    onSubmit: (values) => {
      const next = actions.payBill({ ...values, billId, periodDue: bill.dueDate });
      onClose();
      toast.success(`${bill.name} marked as paid.`);
      notifyBudgetChange(state, next, monthKey(values.paidOn));
    },
  });
  return (
    <Modal
      title={`Pay ${bill.name}`}
      description={`For the payment due ${date(bill.dueDate)}. An expense is added to your transactions.`}
      onClose={onClose}
      closeOnBackdrop={false}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <AmountField label="Amount paid" autoFocus currencyPrefix={CURRENCIES[state.settings.currency].prefix} {...field('amount')} />
          <Field label="Payment date" type="date" max={todayISO()} {...field('paidOn')} />
          <OptionSelect label="Payment method" className="span-2" options={PAYMENT_METHODS} {...field('paymentMethod')} />
        </div>
        <FormFooter error={Object.keys(errors).length ? '' : formError} onCancel={onClose} submitLabel="Mark as paid" />
      </form>
    </Modal>
  );
}
