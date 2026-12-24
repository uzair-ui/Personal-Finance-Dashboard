import { useState } from 'react';
import { toast } from 'react-toastify';
import { CURRENCIES, OVERALL_BUDGET } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { useForm } from '../../hooks/useForm.js';
import { createId } from '../../utils/ids.js';
import { validateBudget } from '../../utils/validators.js';
import { AmountField, Field, FormFooter } from '../common/Field.jsx';
import { Modal } from '../common/Modal.jsx';

export function BudgetForm({ budget, month, defaultCategory = '', onClose }) {
  const { state, actions } = useFinance();
  const [newId] = useState(() => createId('BDG'));
  const { values, errors, formError, field, handleSubmit } = useForm({
    initial: budget
      ? { ...budget, amount: String(budget.amount) }
      : { id: newId, month, categoryId: defaultCategory, amount: '' },
    validate: (current) => validateBudget(current, state),
    onSubmit: (current) => {
      if (budget) actions.updateBudget(current);
      else actions.addBudget(current);
      onClose();
      toast.success(budget ? 'Budget updated.' : 'Budget created.');
    },
  });
  const taken = new Set(
    state.budgets.filter((item) => item.month === values.month && item.id !== values.id).map(({ categoryId }) => categoryId),
  );
  const option = (id, name) => (
    <option key={id} value={id} disabled={taken.has(id)}>
      {name}{taken.has(id) ? ' (already set)' : ''}
    </option>
  );

  return (
    <Modal title={budget ? 'Edit budget' : 'Create budget'} onClose={onClose} closeOnBackdrop={false}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <Field as="select" label="Budget for" className="span-2" hint="An overall limit covers every expense in the month." {...field('categoryId')}>
            <option value="">Choose a category</option>
            {option(OVERALL_BUDGET, 'Overall monthly limit')}
            <optgroup label="Categories">
              {state.categories.filter(({ type }) => type === 'expense').map(({ id, name }) => option(id, name))}
            </optgroup>
          </Field>
          <AmountField label="Budget amount" currencyPrefix={CURRENCIES[state.settings.currency].prefix} {...field('amount')} />
          <Field label="Month" type="month" placeholder="yyyy-mm" {...field('month')} />
        </div>
        <FormFooter error={Object.keys(errors).length ? '' : formError} onCancel={onClose} submitLabel={budget ? 'Save changes' : 'Create budget'} />
      </form>
    </Modal>
  );
}
