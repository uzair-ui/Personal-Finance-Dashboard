import { useState } from 'react';
import { toast } from 'react-toastify';
import { FALLBACK_CATEGORY } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { categoryUsage } from '../../services/financeOperations.js';
import { ConfirmDialog } from '../common/ConfirmDialog.jsx';
import { Field } from '../common/Field.jsx';

const plural = (count, noun) => count > 0 && `${count} ${noun}${count === 1 ? '' : 's'}`;

export function DeleteCategoryDialog({ category, onClose }) {
  const { state, actions } = useFinance();
  const [replacementId, setReplacementId] = useState(FALLBACK_CATEGORY[category.type]);
  const usage = categoryUsage(state, category.id);
  const used = [plural(usage.transactions, 'transaction'), plural(usage.budgets, 'budget'), plural(usage.bills, 'bill')].filter(Boolean);
  return (
    <ConfirmDialog
      title={`Delete ${category.name}?`}
      confirmLabel={usage.total ? 'Move and delete' : 'Delete category'}
      onClose={onClose}
      onConfirm={() => {
        actions.deleteCategory({ id: category.id, replacementId });
        toast.success(usage.total ? 'Records moved and category deleted.' : 'Category deleted.');
      }}
    >
      {usage.total ? (
        <>
          <p>It is used by {used.join(', ')}. Choose where they should go; no records are lost.</p>
          <Field as="select" label="Move records to" value={replacementId} onChange={(event) => setReplacementId(event.target.value)}>
            {state.categories
              .filter(({ id, type }) => type === category.type && id !== category.id)
              .map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Field>
          {usage.budgets > 0 && <p className="muted">If both have a budget for the same month, the amounts are added together.</p>}
        </>
      ) : (
        <p>Nothing uses this category, so it can be removed safely.</p>
      )}
    </ConfirmDialog>
  );
}
