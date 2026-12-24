import { useState } from 'react';
import { toast } from 'react-toastify';
import { BILL_KINDS, CURRENCIES, FREQUENCIES, PAYMENT_METHODS } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { useForm } from '../../hooks/useForm.js';
import { todayISO } from '../../utils/dateHelpers.js';
import { createId } from '../../utils/ids.js';
import { validateBill } from '../../utils/validators.js';
import { AmountField, CategorySelect, Field, FormFooter, OptionSelect } from '../common/Field.jsx';
import { Modal } from '../common/Modal.jsx';

export function BillForm({ bill, onClose }) {
  const { state, actions } = useFinance();
  const [newId] = useState(() => createId('BIL'));
  const { errors, formError, field, handleSubmit } = useForm({
    initial: bill
      ? { ...bill, amount: String(bill.amount) }
      : {
          id: newId, name: '', kind: 'bill', categoryId: '', amount: '', dueDate: todayISO(),
          frequency: 'monthly', paymentMethod: 'Bank Transfer',
        },
    validate: (values) => validateBill(values, state),
    onSubmit: (values) => {
      if (bill) actions.updateBill(values);
      else actions.addBill(values);
      onClose();
      toast.success(bill ? 'Bill updated.' : 'Bill added.');
    },
  });
  return (
    <Modal
      title={bill ? 'Edit bill' : 'Add bill or subscription'}
      description={bill ? 'Changes apply to future payments. Past payments keep their amounts.' : undefined}
      onClose={onClose}
      closeOnBackdrop={false}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <Field label="Name" className="span-2" autoFocus maxLength={60} placeholder="e.g. Electricity bill" {...field('name')} />
          <OptionSelect label="Type" options={BILL_KINDS} {...field('kind')} />
          <CategorySelect categories={state.categories} type="expense" {...field('categoryId')} />
          <AmountField label="Amount" currencyPrefix={CURRENCIES[state.settings.currency].prefix} {...field('amount')} />
          <OptionSelect label="Billing frequency" options={FREQUENCIES} {...field('frequency')} />
          <Field label="Next due date" type="date" {...field('dueDate')} />
          <OptionSelect label="Payment method" options={PAYMENT_METHODS} {...field('paymentMethod')} />
        </div>
        <FormFooter error={Object.keys(errors).length ? '' : formError} onCancel={onClose} submitLabel={bill ? 'Save changes' : 'Add bill'} />
      </form>
    </Modal>
  );
}
