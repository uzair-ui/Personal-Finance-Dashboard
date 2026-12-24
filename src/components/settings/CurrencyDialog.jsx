import { useState } from 'react';
import { toast } from 'react-toastify';
import { CURRENCIES } from '../../data/constants.js';
import { useFinance } from '../../hooks/useFinance.js';
import { useForm } from '../../hooks/useForm.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { balanceOf } from '../../services/financeCalculations.js';
import { Field, FormFooter } from '../common/Field.jsx';
import { Modal } from '../common/Modal.jsx';

/** Changing currency is ambiguous, so ask: convert the amounts, or only change the symbol? */
export function CurrencyDialog({ currency, onClose }) {
  const { state, actions, money } = useFinance();
  const [mode, setMode] = useState('convert');
  const from = state.settings.currency;
  const parseRate = (text) => (/^\d+(\.\d+)?$/.test(text.trim()) ? Number(text) : NaN);

  const { values, formError, errors, field, handleSubmit } = useForm({
    initial: { rate: '' },
    validate: ({ rate }) =>
      mode === 'convert' && !(parseRate(rate) > 0) ? { rate: 'Enter a rate greater than zero.' } : {},
    onSubmit: ({ rate }) => {
      actions.changeCurrency({ currency, rate: mode === 'convert' ? parseRate(rate) : null });
      onClose();
      toast.success(`Currency changed to ${currency}.`);
    },
  });
  const { total } = balanceOf(state);
  const rate = parseRate(values.rate);
  const preview = mode === 'keep' ? total : rate > 0 ? total / rate : null;

  return (
    <Modal title={`Switch to ${CURRENCIES[currency].name}`} onClose={onClose} closeOnBackdrop={false}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="choices">
          <legend className="sr-only">What should happen to existing amounts?</legend>
          <label>
            <input type="radio" name="mode" checked={mode === 'convert'} onChange={() => setMode('convert')} />
            <span><strong>Convert existing amounts</strong><small>Use this if your records are in {from}. Converted values are rounded to 2 decimals.</small></span>
          </label>
          <label>
            <input type="radio" name="mode" checked={mode === 'keep'} onChange={() => setMode('keep')} />
            <span><strong>Keep the numbers, change the symbol</strong><small>Use this if the amounts were already in {currency}.</small></span>
          </label>
        </fieldset>
        {mode === 'convert' && (
          <Field label={`Exchange rate: 1 ${currency} in ${from}`} inputMode="decimal" autoComplete="off" hint="Enter today’s rate from your bank or a converter." {...field('rate')} />
        )}
        {preview !== null && (
          <p className="preview-line">Total balance: {money(total)} becomes <strong>{formatCurrency(preview, currency)}</strong></p>
        )}
        <FormFooter error={Object.keys(errors).length ? '' : formError} onCancel={onClose} submitLabel="Switch currency" />
      </form>
    </Modal>
  );
}
