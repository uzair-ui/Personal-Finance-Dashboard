import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowLeftRight, Download, Plus, Search, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { Button } from '../components/common/Button.jsx';
import { EmptyState, PageHeader } from '../components/common/Display.jsx';
import { Pagination } from '../components/common/Pagination.jsx';
import { TransactionTable } from '../components/transactions/TransactionList.jsx';
import { useTransactionDialogs } from '../context/TransactionDialogsContext.jsx';
import { useFinance } from '../hooks/useFinance.js';
import { downloadTransactionsCsv } from '../services/exportService.js';
import { totalsOf } from '../services/financeCalculations.js';
import { queryTransactions } from '../services/transactionQuery.js';

const PAGE_SIZE = 12;
const SORTS = {
  'date-desc': 'Newest first',
  'date-asc': 'Oldest first',
  'amount-desc': 'Highest amount',
  'amount-asc': 'Lowest amount',
};
const FILTERS = ['q', 'type', 'category', 'from', 'to'];

export default function Transactions() {
  const { key, search } = useLocation();
  // A link to this page starts a new view with the filters from that link.
  return <TransactionsView key={key} search={search} />;
}

function TransactionsView({ search }) {
  const { state, money } = useFinance();
  const { add } = useTransactionDialogs();
  const [query, setQuery] = useState(() => Object.fromEntries(new URLSearchParams(search)));
  const get = (key) => query[key] ?? '';
  const filters = Object.fromEntries(FILTERS.map((key) => [key, get(key)]));
  const sort = SORTS[get('sort')] ? get('sort') : 'date-desc';
  const isFiltered = FILTERS.some((key) => filters[key]);

  // State is the source of truth, so quick changes never overwrite each other. The address
  // only mirrors it, which makes filters survive a refresh and lets people share the link.
  useEffect(() => {
    const text = new URLSearchParams(Object.entries(query).filter(([, value]) => value)).toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${text && `?${text}`}`);
  }, [query]);

  /** Any change except paging goes back to the first page. */
  const update = (changes) => setQuery((current) => ({ ...current, page: '', ...changes }));

  const results = useMemo(
    () => queryTransactions(state.transactions, state.categories, { ...query, sort }),
    [state.transactions, state.categories, query, sort],
  );
  const totals = totalsOf(results);
  const pageCount = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(get('page'), 10) || 1));
  const visible = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const datesReversed = filters.from && filters.to && filters.from > filters.to;

  const exportCsv = () => {
    downloadTransactionsCsv(results, state.categories, state.settings.currency);
    toast.success(`${results.length} transactions exported.`);
  };

  return (
    <>
      <PageHeader title="Transactions" subtitle="Everything in and out, in one place">
        <Button variant="secondary" icon={Download} disabled={!results.length} onClick={exportCsv}>Export CSV</Button>
        <Button icon={Plus} onClick={() => add()}>Add transaction</Button>
      </PageHeader>

      <section className="card table-card">
        <div className="filters" role="search" aria-label="Filter transactions">
          <div className="search">
            <Search size={17} aria-hidden="true" />
            <input type="search" className="control" placeholder="Search title, category, notes or ID" aria-label="Search transactions" value={filters.q} onChange={(event) => update({ q: event.target.value })} />
          </div>
          <select className="control" aria-label="Type" value={filters.type} onChange={(event) => update({ type: event.target.value, category: '' })}>
            <option value="">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <select className="control" aria-label="Category" value={filters.category} onChange={(event) => update({ category: event.target.value })}>
            <option value="">All categories</option>
            {['income', 'expense']
              .filter((type) => !filters.type || filters.type === type)
              .map((type) => (
                <optgroup key={type} label={type === 'income' ? 'Income' : 'Expenses'}>
                  {state.categories.filter((category) => category.type === type).map(({ id, name }) => (
                    <option key={id} value={id}>{name}</option>
                  ))}
                </optgroup>
              ))}
          </select>
          <div className="date-pair">
            <input type="date" className="control" aria-label="From date" value={filters.from} onChange={(event) => update({ from: event.target.value })} />
            <span aria-hidden="true">to</span>
            <input type="date" className="control" aria-label="To date" value={filters.to} onChange={(event) => update({ to: event.target.value })} />
          </div>
          <select className="control" aria-label="Sort by" value={sort} onChange={(event) => update({ sort: event.target.value })}>
            {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {isFiltered && (
            <Button variant="ghost" icon={X} onClick={() => update(Object.fromEntries(FILTERS.map((key) => [key, ''])))}>
              Clear filters
            </Button>
          )}
        </div>

        <dl className="totals-strip" data-testid="filtered-totals">
          <div><dt>{isFiltered ? 'Matching' : 'Transactions'}</dt><dd>{results.length}</dd></div>
          <div><dt>Income</dt><dd>{money(totals.income)}</dd></div>
          <div><dt>Expenses</dt><dd>{money(totals.expenses)}</dd></div>
          <div><dt>Net</dt><dd>{money(totals.net)}</dd></div>
        </dl>

        {visible.length ? (
          <>
            <TransactionTable transactions={visible} sort={sort} onSort={(value) => update({ sort: value })} />
            <Pagination page={page} pageCount={pageCount} total={results.length} pageSize={PAGE_SIZE} onChange={(value) => update({ page: value > 1 ? String(value) : '' })} />
          </>
        ) : state.transactions.length ? (
          <EmptyState icon={Search} title="No matching transactions">
            {datesReversed ? 'The start date is after the end date.' : 'Try a different search or clear the filters.'}
          </EmptyState>
        ) : (
          <EmptyState icon={ArrowLeftRight} title="No transactions yet" action={<Button icon={Plus} onClick={() => add()}>Add your first transaction</Button>}>
            Record income and expenses to see your balance and reports.
          </EmptyState>
        )}
      </section>
    </>
  );
}
