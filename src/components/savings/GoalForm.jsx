import { useState } from 'react';
import { toast } from 'react-toastify';
import { CURRENCIES } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { useForm } from '../../hooks/useForm.js';
import { balanceOf } from '../../services/financeCalculations.js';
import { shiftDays, todayISO } from '../../utils/dateHelpers.js';
import { createId } from '../../utils/ids.js';
import { validateGoal } from '../../utils/validators.js';
import { AmountField, Field, FormFooter } from '../common/Field.jsx';
import { Modal } from '../common/Modal.jsx';

export function GoalForm({ goal, onClose }) {
  const { state, actions, money } = useFinance();
  const [newId] = useState(() => createId('GOL'));
  const { available } = balanceOf(state);
  const currencyPrefix = CURRENCIES[state.settings.currency].prefix;
  const { errors, formError, field, handleSubmit } = useForm({
    initial: goal
      ? { ...goal, targetAmount: String(goal.targetAmount) }
      : { id: newId, name: '', targetAmount: '', targetDate: '', description: '', openingAmount: '' },
    validate: (values) => validateGoal(values, { isNew: !goal, available }),
    onSubmit: (values) => {
      if (goal) actions.updateGoal(values);
      else actions.addGoal(values);
      onClose();
      toast.success(goal ? 'Goal updated.' : 'Savings goal created.');
    },
  });
  return (
    <Modal title={goal ? 'Edit savings goal' : 'Create savings goal'} onClose={onClose} closeOnBackdrop={false}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <Field label="Goal name" className="span-2" autoFocus maxLength={60} placeholder="e.g. Buy a laptop" {...field('name')} />
          <AmountField label="Target amount" currencyPrefix={currencyPrefix} {...field('targetAmount')} />
          <Field label="Target date" type="date" min={goal ? undefined : shiftDays(todayISO(), 1)} {...field('targetDate')} />
          {!goal && (
            <AmountField label="Amount to set aside now" optional className="span-2" currencyPrefix={currencyPrefix} hint={`${money(available)} is available.`} {...field('openingAmount')} />
          )}
          <Field label="Description" optional className="span-2" maxLength={200} {...field('description')} />
        </div>
        <FormFooter error={Object.keys(errors).length ? '' : formError} onCancel={onClose} submitLabel={goal ? 'Save changes' : 'Create goal'} />
      </form>
    </Modal>
  );
}
