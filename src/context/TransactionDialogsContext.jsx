import { createContext, useContext, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { TransactionDetails } from '../components/transactions/TransactionDetails.jsx';
import { TransactionForm } from '../components/transactions/TransactionForm.jsx';
import { useFinance } from '../hooks/useFinance.js';

const TransactionDialogsContext = createContext(null);

/** Add, view, edit and delete dialogs, available from every page. */
export const useTransactionDialogs = () => useContext(TransactionDialogsContext);

export function TransactionDialogsProvider({ children }) {
  const { state, actions, money } = useFinance();
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  const api = useMemo(
    () => ({
      add: (type = 'expense') => setDialog({ mode: 'form', type }),
      view: (id) => setDialog({ mode: 'view', id }),
      edit: (id) => setDialog({ mode: 'form', id }),
      remove: (id) => setDialog({ mode: 'delete', id }),
    }),
    [],
  );
  const transaction = dialog?.id ? state.transactions.find(({ id }) => id === dialog.id) : null;

  return (
    <TransactionDialogsContext.Provider value={api}>
      {children}
      {dialog?.mode === 'form' && (
        <TransactionForm key={dialog.id ?? 'new'} transaction={transaction} defaultType={dialog.type} onClose={close} />
      )}
      {dialog?.mode === 'view' && transaction && (
        <TransactionDetails
          transaction={transaction}
          onEdit={() => api.edit(transaction.id)}
          onDelete={() => api.remove(transaction.id)}
          onClose={close}
        />
      )}
      {dialog?.mode === 'delete' && transaction && (
        <ConfirmDialog
          title="Delete this transaction?"
          confirmLabel="Delete transaction"
          onClose={close}
          onConfirm={() => {
            actions.deleteTransaction({ id: transaction.id });
            toast.success('Transaction deleted.');
          }}
        >
          <p>
            <strong>{transaction.title}</strong> ({money(transaction.amount)}) will be removed and your balance
            recalculated.
          </p>
          {transaction.billId && <p>It pays a bill, so that bill will go back to unpaid.</p>}
        </ConfirmDialog>
      )}
    </TransactionDialogsContext.Provider>
  );
}
