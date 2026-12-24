import { useState } from 'react';
import { CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { BillDetails } from '../components/bills/BillDetails.jsx';
import { BillForm } from '../components/bills/BillForm.jsx';
import { PayBillForm } from '../components/bills/PayBillForm.jsx';
import { Button, IconButton } from '../components/common/Button.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { CategoryIcon, EmptyState, Metric, PageHeader, StatusBadge } from '../components/common/Display.jsx';
import { Segmented } from '../components/common/Segmented.jsx';
import { FREQUENCIES } from '../data/constants.js';
import { useFinance } from '../hooks/useFinance.js';
import { billsOverview, sum } from '../services/financeCalculations.js';
import { relativeDue } from '../utils/dateHelpers.js';

const FILTERS = [
  { value: 'all', label: 'All', test: () => true },
  { value: 'unpaid', label: 'Unpaid', test: ({ status }) => status !== 'paid' },
  { value: 'paid', label: 'Paid', test: ({ status }) => status === 'paid' },
  { value: 'subscriptions', label: 'Subscriptions', test: ({ kind }) => kind === 'subscription' },
];

export default function Bills() {
  const { state, actions, money, date, categoryOf } = useFinance();
  const [filter, setFilter] = useState('all');
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const open = (mode, bill) => setDialog({ mode, id: bill?.id });

  const overview = billsOverview(state);
  const visible = overview.bills.filter(FILTERS.find(({ value }) => value === filter).test);
  const current = dialog?.id && overview.bills.find(({ id }) => id === dialog.id);

  return (
    <>
      <PageHeader title="Bills and subscriptions" subtitle="Know what is due before it is due">
        <Button icon={Plus} onClick={() => open('form')}>Add bill</Button>
      </PageHeader>
      <section className="metrics-row" aria-label="Bills summary">
        <Metric testId="bills-overdue" label="Overdue" value={money(sum(overview.overdue))} detail={`${overview.overdue.length} ${overview.overdue.length === 1 ? 'bill' : 'bills'} past due`} />
        <Metric testId="bills-due" label="Unpaid this month" value={money(overview.dueThisMonth)} detail="Including anything overdue" />
        <Metric testId="bills-paid" label="Paid this month" value={money(overview.paidThisMonth)} detail="Recorded as expenses" />
        <Metric label="Monthly commitment" value={money(Math.round(overview.monthlyCommitment))} detail={`${money(Math.round(overview.yearlyCommitment))} a year`} />
      </section>
      {overview.bills.length > 0 && (
        <Segmented
          label="Show bills"
          className="list-filter"
          value={filter}
          onChange={setFilter}
          options={FILTERS.map(({ value, label, test }) => ({ value, label: `${label} (${overview.bills.filter(test).length})` }))}
        />
      )}
      <section className="card table-card">
        {visible.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title={overview.bills.length ? 'No bills in this view' : 'No bills yet'}
            action={!overview.bills.length && <Button icon={Plus} onClick={() => open('form')}>Add your first bill</Button>}
          >
            {overview.bills.length ? 'Choose another filter to see the rest.' : 'Add rent, utilities and subscriptions to get reminders.'}
          </EmptyState>
        ) : (
          <table className="table table-stack table-bills" data-testid="bills-table">
            <caption className="sr-only">Bills and subscriptions</caption>
            <thead>
              <tr>
                <th scope="col">Bill</th>
                <th scope="col" className="hide-mid">Frequency</th>
                <th scope="col">Next due</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Amount</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((bill) => (
                <tr key={bill.id} data-testid="bill-row">
                  <th scope="row" className="cell-main">
                    <CategoryIcon category={categoryOf(bill.categoryId)} />
                    <button type="button" className="row-link" onClick={() => open('details', bill)}>
                      <span>{bill.name}</span>
                      <small>{categoryOf(bill.categoryId)?.name}</small>
                    </button>
                  </th>
                  <td className="cell-method hide-mid">{FREQUENCIES[bill.frequency]}</td>
                  <td className="cell-date">
                    {date(bill.dueDate)}
                    <small className={bill.status === 'overdue' ? 'is-bad' : ''}>{relativeDue(bill.dueDate)}</small>
                  </td>
                  <td className="cell-status"><StatusBadge status={bill.status} /></td>
                  <td className="cell-amount num"><span className="amount">{money(bill.amount)}</span></td>
                  <td className="cell-actions">
                    {bill.status !== 'paid' && (
                      <Button variant="secondary" className="btn-s" aria-label={`Mark ${bill.name} as paid`} onClick={() => open('pay', bill)}>Mark paid</Button>
                    )}
                    <IconButton icon={Pencil} size={16} label={`Edit ${bill.name}`} onClick={() => open('form', bill)} />
                    <IconButton icon={Trash2} size={16} label={`Delete ${bill.name}`} onClick={() => open('delete', bill)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {dialog?.mode === 'form' && <BillForm bill={dialog.id ? state.bills.find(({ id }) => id === dialog.id) : undefined} onClose={close} />}
      {dialog?.mode === 'pay' && current && <PayBillForm billId={current.id} onClose={close} />}
      {dialog?.mode === 'details' && current && <BillDetails bill={current} onPay={() => open('pay', current)} onClose={close} />}
      {dialog?.mode === 'delete' && current && (
        <ConfirmDialog
          title="Delete this bill?"
          confirmLabel="Delete bill"
          onClose={close}
          onConfirm={() => {
            actions.deleteBill({ id: current.id });
            toast.success('Bill deleted.');
          }}
        >
          <p><strong>{current.name}</strong> and its reminders will be removed.</p>
          {current.payments.length > 0 && <p>The {current.payments.length} expenses already paid stay in your transactions.</p>}
        </ConfirmDialog>
      )}
    </>
  );
}
