import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Trash2 } from 'lucide-react';
import { useTransactionDialogs } from '../../context/TransactionDialogsContext.jsx';
import { useFinance } from '../../hooks/useFinance.js';
import { IconButton } from '../common/Button.jsx';
import { CategoryIcon } from '../common/Display.jsx';

export function SignedAmount({ transaction }) {
  const { money } = useFinance();
  const isIncome = transaction.type === 'income';
  return (
    <span className={`amount ${isIncome ? 'amount-in' : 'amount-out'}`}>
      {money(isIncome ? transaction.amount : -transaction.amount, { signed: true })}
    </span>
  );
}

function SortHeader({ label, column, sort, onSort, className = '' }) {
  const [active, direction] = sort.split('-');
  const isActive = active === column;
  const Icon = !isActive ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" className={className} aria-sort={isActive ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="sort" onClick={() => onSort(`${column}-${isActive && direction === 'desc' ? 'asc' : 'desc'}`)}>
        {label}
        <Icon size={14} aria-hidden="true" />
      </button>
    </th>
  );
}

/** Full table on wide screens; CSS restacks each row as a card on phones. */
export function TransactionTable({ transactions, sort, onSort }) {
  const { date, categoryOf } = useFinance();
  const dialogs = useTransactionDialogs();
  return (
    <table className="table table-stack" data-testid="transaction-table">
      <caption className="sr-only">Transactions</caption>
      <thead>
        <tr>
          <th scope="col">Transaction</th>
          <th scope="col">Category</th>
          <th scope="col" className="hide-mid">Method</th>
          <SortHeader label="Date" column="date" sort={sort} onSort={onSort} />
          <SortHeader label="Amount" column="amount" sort={sort} onSort={onSort} className="num" />
          <th scope="col"><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {transactions.map((transaction) => {
          const category = categoryOf(transaction.categoryId);
          return (
            <tr key={transaction.id} data-testid="transaction-row">
              <th scope="row" className="cell-main">
                <CategoryIcon category={category} />
                <button type="button" className="row-link" onClick={() => dialogs.view(transaction.id)}>
                  <span>{transaction.title}</span>
                  <small>{transaction.description || transaction.id}</small>
                </button>
              </th>
              <td className="cell-category">{category?.name}</td>
              <td className="cell-method hide-mid">{transaction.paymentMethod}</td>
              <td className="cell-date">{date(transaction.date)}</td>
              <td className="cell-amount num"><SignedAmount transaction={transaction} /></td>
              <td className="cell-actions">
                <IconButton icon={Pencil} size={16} label={`Edit ${transaction.title}`} onClick={() => dialogs.edit(transaction.id)} />
                <IconButton icon={Trash2} size={16} label={`Delete ${transaction.title}`} onClick={() => dialogs.remove(transaction.id)} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Compact list for the dashboard. */
export function TransactionList({ transactions }) {
  const { date, categoryOf } = useFinance();
  const dialogs = useTransactionDialogs();
  return (
    <ul className="rows">
      {transactions.map((transaction) => {
        const category = categoryOf(transaction.categoryId);
        return (
          <li key={transaction.id}>
            <button type="button" className="row-button" onClick={() => dialogs.view(transaction.id)}>
              <CategoryIcon category={category} />
              <span className="row-text">
                <span>{transaction.title}</span>
                <small>{date(transaction.date)} · {category?.name}</small>
              </span>
              <SignedAmount transaction={transaction} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
