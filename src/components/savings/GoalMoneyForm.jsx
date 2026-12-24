import { useState } from 'react';
import { toast } from 'react-toastify';
import { CURRENCIES } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { useForm } from '../../hooks/useForm.js';
import { balanceOf, describeGoal } from '../../services/financeCalculations.js';
import { todayISO } from '../../utils/dateHelpers.js';
import { createId } from '../../utils/ids.js';
import { validateGoalEntry } from '../../utils/validators.js';
import { AmountField, Field, FormFooter } from '../common/Field.jsx';
import { Modal } from '../common/Modal.jsx';

export function GoalMoneyForm({ goal, type, onClose }) {
  const { state, actions, money } = useFinance();
  const [id] = useState(() => createId('SAV'));
  const isDeposit = type === 'deposit';
  const { available } = balanceOf(state);
  const limit = isDeposit ? available : goal.saved;

  const { errors, formError, field, handleSubmit } = useForm({
    initial: { id, goalId: goal.id, type, amount: '', date: todayISO(), note: '' },
    validate: (values) => validateGoalEntry(values, { limit }),
    onSubmit: (values) => {
      const next = actions.moveGoalMoney(values);
      onClose();
      const updated = describeGoal(next.goals.find((item) => item.id === goal.id));
      toast.success(isDeposit ? `Money added to ${goal.name}.` : `Money withdrawn from ${goal.name}.`);
      if (next.settings.notifications.goalUpdates && updated.status === 'completed' && goal.status !== 'completed') {
        toast.info(`${goal.name} has reached its target.`, { autoClose: 7000 });
      }
    },
  });
  const hint = isDeposit
    ? `${money(available)} available${goal.remaining > 0 ? `, ${money(goal.remaining)} to reach the target` : ''}.`
    : `${money(goal.saved)} saved in this goal.`;
  return (
    <Modal
      title={isDeposit ? `Add money to ${goal.name}` : `Withdraw from ${goal.name}`}
      description={isDeposit ? 'Moves money from your available balance into this goal.' : 'Moves money back to your available balance.'}
      onClose={onClose}
      closeOnBackdrop={false}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <AmountField label="Amount" autoFocus currencyPrefix={CURRENCIES[state.settings.currency].prefix} hint={hint} {...field('amount')} />
          <Field label="Date" type="date" max={todayISO()} {...field('date')} />
          <Field label="Note" optional className="span-2" maxLength={100} {...field('note')} />
        </div>
        <FormFooter error={Object.keys(errors).length ? '' : formError} onCancel={onClose} submitLabel={isDeposit ? 'Add money' : 'Withdraw money'} />
      </form>
    </Modal>
  );
}
