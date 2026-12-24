import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import * as operations from '../services/financeOperations.js';
import { loadState, saveState, subscribeToExternalChanges } from '../services/storageService.js';

export const FinanceContext = createContext(null);

const RECOVERY_MESSAGES = {
  reset: 'Your saved data could not be read, so demo data was loaded. A copy of the original was kept in this browser.',
  repaired: 'Some saved records were damaged and have been left out. A copy of the original was kept in this browser.',
  unavailable: 'This browser is blocking storage. Changes will be lost when you close the page.',
};

export function FinanceProvider({ children }) {
  const [initial] = useState(loadState);
  const [state, setState] = useState(initial.state);
  // Operations always run against the latest state, even twice within one render.
  const latest = useRef(initial.state);

  useEffect(() => {
    saveState(latest.current);
    if (initial.notice) toast.warning(RECOVERY_MESSAGES[initial.notice], { toastId: 'recovery', autoClose: 12000 });
    return subscribeToExternalChanges((next) => {
      latest.current = next;
      setState(next);
    });
  }, [initial]);

  const run = useCallback((operation, payload) => {
    const next = operation(latest.current, payload);
    latest.current = next;
    setState(next);
    if (!saveState(next)) {
      toast.error('This change could not be saved to browser storage. Export a backup from Settings.', {
        toastId: 'storage',
      });
    }
    return next;
  }, []);

  /** { addTransaction(values), payBill(values), … }: each throws FinanceError when a rule is broken. */
  const actions = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(operations)
          .filter(([name]) => !['FinanceError', 'isFallbackCategory', 'categoryUsage'].includes(name))
          .map(([name, operation]) => [name, (payload) => run(operation, payload)]),
      ),
    [run],
  );

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}
