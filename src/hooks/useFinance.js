import { useContext, useMemo } from 'react';
import { FinanceContext } from '../context/FinanceContext.jsx';
import { formatDate } from '../utils/dateHelpers.js';
import { formatCurrency } from '../utils/formatCurrency.js';

/** App data, actions, and formatters bound to the user's currency and date settings. */
export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) throw new Error('useFinance must be used inside FinanceProvider');
  const { state, actions } = context;
  const { currency, dateFormat } = state.settings;

  return useMemo(
    () => ({
      state,
      actions,
      money: (amount, options) => formatCurrency(amount, currency, options),
      date: (iso) => formatDate(iso, dateFormat),
      categoryOf: (id) => state.categories.find((category) => category.id === id),
    }),
    [state, actions, currency, dateFormat],
  );
}
