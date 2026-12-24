import { useRef, useState } from 'react';

/**
 * Controlled form state. `validate` returns { field: message }; `onSubmit` may throw a
 * FinanceError, whose field messages are shown inline. A successful submit locks the
 * form, so a double click can never save twice.
 */
export function useForm({ initial, validate, onSubmit }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const locked = useRef(false);

  const setValue = (name, value) => {
    setValues((current) => ({ ...current, ...(typeof name === 'object' ? name : { [name]: value }) }));
    setFormError('');
    setErrors((current) => {
      const changed = typeof name === 'object' ? Object.keys(name) : [name];
      return Object.fromEntries(Object.entries(current).filter(([field]) => !changed.includes(field)));
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (locked.current) return;
    const form = event.currentTarget;
    const showErrors = (found) => {
      setErrors(found);
      requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus());
    };
    const found = validate(values);
    if (Object.keys(found).length) {
      showErrors(found);
      return;
    }
    locked.current = true;
    try {
      onSubmit(values);
    } catch (error) {
      locked.current = false;
      if (error.name !== 'FinanceError') throw error;
      setFormError(error.message);
      showErrors(error.fields);
    }
  };

  const field = (name) => ({
    name,
    value: values[name] ?? '',
    error: errors[name],
    onChange: (event) => setValue(name, event.target.value),
  });

  return { values, errors, formError, setValue, field, handleSubmit };
}
