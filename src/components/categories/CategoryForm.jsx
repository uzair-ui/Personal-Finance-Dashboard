import { useState } from 'react';
import { Check } from 'lucide-react';
import { toast } from 'react-toastify';
import { CATEGORY_COLORS } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { useForm } from '../../hooks/useForm.js';
import { CATEGORY_ICONS } from '../../utils/icons.js';
import { createId } from '../../utils/ids.js';
import { validateCategory } from '../../utils/validators.js';
import { CategoryIcon } from '../common/Display.jsx';
import { Field, FormFooter } from '../common/Field.jsx';
import { Modal } from '../common/Modal.jsx';
import { Segmented } from '../common/Segmented.jsx';

const COLOR_NAMES = ['Blue', 'Teal', 'Emerald', 'Olive', 'Amber', 'Orange', 'Red', 'Pink', 'Purple', 'Indigo', 'Brown', 'Slate'];

export function CategoryForm({ category, defaultType = 'expense', onClose }) {
  const { state, actions } = useFinance();
  const [newId] = useState(() => createId('CAT'));
  const { values, errors, formError, setValue, field, handleSubmit } = useForm({
    initial: category ?? { id: newId, name: '', type: defaultType, icon: 'bag', color: CATEGORY_COLORS[0] },
    validate: (current) => validateCategory(current, state),
    onSubmit: (current) => {
      if (category) actions.updateCategory(current);
      else actions.addCategory(current);
      onClose();
      toast.success(category ? 'Category updated.' : 'Category created.');
    },
  });
  return (
    <Modal title={category ? 'Edit category' : 'Create category'} description={category ? 'Changes show on every record that uses this category.' : undefined} onClose={onClose} closeOnBackdrop={false}>
      <form onSubmit={handleSubmit} noValidate>
        {!category && (
          <Segmented
            label="Category type"
            className="segmented-wide"
            value={values.type}
            onChange={(type) => setValue({ type, name: values.name })}
            options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]}
          />
        )}
        <div className="category-preview">
          <CategoryIcon category={values} size={22} />
          <Field label="Name" autoFocus maxLength={40} placeholder="e.g. Pet care" {...field('name')} />
        </div>
        <fieldset className="picker">
          <legend>Color</legend>
          <div>
            {CATEGORY_COLORS.map((color, index) => (
              <button key={color} type="button" className="swatch" style={{ background: color }} aria-label={COLOR_NAMES[index]} aria-pressed={values.color === color} onClick={() => setValue('color', color)}>
                {values.color === color && <Check size={16} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="picker">
          <legend>Icon</legend>
          <div>
            {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
              <button key={key} type="button" className="icon-choice" aria-label={`${key} icon`} aria-pressed={values.icon === key} onClick={() => setValue('icon', key)}>
                <Icon size={18} aria-hidden="true" />
              </button>
            ))}
          </div>
        </fieldset>
        <FormFooter error={Object.keys(errors).length ? '' : formError} onCancel={onClose} submitLabel={category ? 'Save changes' : 'Create category'} />
      </form>
    </Modal>
  );
}
