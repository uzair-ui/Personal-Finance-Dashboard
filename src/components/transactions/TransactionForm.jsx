import { useState } from 'react';
import { toast } from 'react-toastify';
import { CURRENCIES, PAYMENT_METHODS } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { useForm } from '../../hooks/useForm.js';
import { notifyBudgetChange } from '../../services/budgetNotices.js';
import { monthKey, todayISO } from '../../utils/dateHelpers.js';
import { createId } from '../../utils/ids.js';
import { validateTransaction } from '../../utils/validators.js';
import { AmountField, CategorySelect, Field, FormFooter, OptionSelect } from '../common/Field.jsx';
import { Modal } from '../common/Modal.jsx';
import { Segmented } from '../common/Segmented.jsx';

const TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];

export function TransactionForm({ transaction, defaultType = 'expense', onClose }) {
  const { state, actions } = useFinance();
  // The ID exists before saving, so the same submission can only be stored once.
  const [newId] = useState(() => createId('TXN'));
  const isEditing = Boolean(transaction);

  const { values, errors, formError, setValue, field, handleSubmit } = useForm({
    initial: transaction
      ? { ...transaction, amount: String(transaction.amount) }
      : {
          id: newId,
          title: '',
          amount: '',
          type: defaultType,
          categoryId: '',
          paymentMethod: 'Cash',
          date: todayISO(),
          description: '',
          notes: '',
        },
    validate: (current) => validateTransaction(current, { categories: state.categories }),
    onSubmit: (current) => {
      const next = isEditing ? actions.updateTransaction(current) : actions.addTransaction(current);
      onClose();
      toast.success(isEditing ? 'Transaction updated.' : `${current.type === 'income' ? 'Income' : 'Expense'} added.`);
      notifyBudgetChange(state, next, monthKey(current.date));
    },
  });

  return (
    <Modal
      title={isEditing ? 'Edit transaction' : 'Add transaction'}
      description={transaction?.billId ? 'This is a bill payment. Changes also update the bill’s payment history.' : undefined}
      onClose={onClose}
      closeOnBackdrop={false}
    >
      <form onSubmit={handleSubmit} noValidate>
        {!transaction?.billId && (
          <Segmented
            label="Transaction type"
            className="segmented-wide"
            options={TYPES}
            value={values.type}
            onChange={(type) => type !== values.type && setValue({ type, categoryId: '' })}
          />
        )}
        <div className="form-grid">
          <Field label="Title" className="span-2" maxLength={80} autoFocus placeholder={values.type === 'income' ? 'e.g. December salary' : 'e.g. Weekly groceries'} {...field('title')} />
          <AmountField label="Amount" currencyPrefix={CURRENCIES[state.settings.currency].prefix} {...field('amount')} />
          <Field label="Date" type="date" max={todayISO()} {...field('date')} />
          <CategorySelect categories={state.categories} type={values.type} {...field('categoryId')} />
          <OptionSelect label="Payment method" options={PAYMENT_METHODS} {...field('paymentMethod')} />
          <Field label="Description" optional className="span-2" maxLength={200} {...field('description')} />
          <Field label="Notes" optional as="textarea" rows={2} className="span-2" maxLength={500} {...field('notes')} />
        </div>
        <FormFooter error={errors.type ?? (Object.keys(errors).length ? '' : formError)} onCancel={onClose} submitLabel={isEditing ? 'Save changes' : 'Add transaction'} />
      </form>
    </Modal>
  );
}
