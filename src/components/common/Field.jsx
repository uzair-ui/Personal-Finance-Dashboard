import { useId } from 'react';

/** Label, control, hint and error wired together for assistive technology. */
export function Field({ label, error, hint, optional, as: Control = 'input', prefix, children, className = '', ...props }) {
  const id = useId();
  const messageId = `${id}-message`;
  const control = (
    <Control
      id={id}
      className="control"
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={error || hint ? messageId : undefined}
      {...props}
    >
      {children}
    </Control>
  );
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="optional"> (optional)</span>}
      </label>
      {prefix ? (
        <div className="control-group">
          <span aria-hidden="true">{prefix}</span>
          {control}
        </div>
      ) : (
        control
      )}
      {(error || hint) && (
        <p id={messageId} className={error ? 'field-error' : 'field-hint'}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function AmountField({ currencyPrefix, ...props }) {
  return <Field inputMode="decimal" autoComplete="off" placeholder="0" prefix={currencyPrefix.trim()} {...props} />;
}

export function CategorySelect({ categories, type, ...props }) {
  return (
    <Field as="select" label="Category" {...props}>
      <option value="">Choose a category</option>
      {categories
        .filter((category) => category.type === type)
        .map(({ id, name }) => (
          <option key={id} value={id}>{name}</option>
        ))}
    </Field>
  );
}

export function OptionSelect({ options, ...props }) {
  const entries = Array.isArray(options) ? options.map((option) => [option, option]) : Object.entries(options);
  return (
    <Field as="select" {...props}>
      {entries.map(([value, text]) => (
        <option key={value} value={value}>{text}</option>
      ))}
    </Field>
  );
}

export function FormFooter({ error, onCancel, submitLabel }) {
  return (
    <>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="modal-foot">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">{submitLabel}</button>
      </footer>
    </>
  );
}
