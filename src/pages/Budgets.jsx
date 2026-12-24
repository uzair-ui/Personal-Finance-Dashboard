import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Copy, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { toast } from 'react-toastify';
import { BudgetForm } from '../components/budgets/BudgetForm.jsx';
import { Button, IconButton } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { CategoryIcon, EmptyState, Metric, PageHeader, ProgressBar, StatusBadge } from '../components/common/Display.jsx';
import { OVERALL_BUDGET } from '../data/constants.js';
import { useFinance } from '../hooks/useFinance.js';
import { budgetsForMonth, budgetSummary, inRange, sum } from '../services/financeCalculations.js';
import { currentMonth, monthEnd, monthLabel, monthStart, shiftMonth } from '../utils/dateHelpers.js';
import { formatPercent } from '../utils/formatCurrency.js';

const OVERALL_CATEGORY = { name: 'Overall monthly limit', icon: 'banknote', color: '#2f63c8' };

export default function Budgets() {
  const { state, actions, money, categoryOf } = useFinance();
  const [month, setMonth] = useState(currentMonth);
  const [dialog, setDialog] = useState(null);

  const { overall, categories } = budgetsForMonth(state, month);
  const rows = overall ? [overall, ...categories] : categories;
  const summary = budgetSummary(state, [month]);
  const previousMonth = shiftMonth(month, -1);
  const canCopy = state.budgets.some(
    (budget) => budget.month === previousMonth && !rows.some(({ categoryId }) => categoryId === budget.categoryId),
  );
  const budgeted = new Set(categories.map(({ categoryId }) => categoryId));
  const unbudgeted = inRange(state.transactions, monthStart(month), monthEnd(month)).filter(
    ({ type, categoryId }) => type === 'expense' && !budgeted.has(categoryId),
  );
  const nameOf = (budget) => (budget.categoryId === OVERALL_BUDGET ? OVERALL_CATEGORY : categoryOf(budget.categoryId));

  const copyPrevious = () => {
    try {
      actions.copyBudgets({ from: previousMonth, to: month });
      toast.success(`Budgets copied from ${monthLabel(previousMonth)}.`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <>
      <PageHeader title="Budgets" subtitle="Set limits and see how much room is left">
        <div className="stepper">
          <IconButton icon={ChevronLeft} label="Previous month" onClick={() => setMonth(previousMonth)} />
          <span aria-live="polite">{monthLabel(month)}</span>
          <IconButton icon={ChevronRight} label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} />
        </div>
        <Button icon={Plus} onClick={() => setDialog({ mode: 'form' })}>Create budget</Button>
      </PageHeader>

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={Wallet}
            title={`No budgets for ${monthLabel(month)}`}
            action={
              <div className="button-row">
                {canCopy && <Button variant="secondary" icon={Copy} onClick={copyPrevious}>Copy from {monthLabel(previousMonth, 'MMMM')}</Button>}
                <Button icon={Plus} onClick={() => setDialog({ mode: 'form' })}>Create budget</Button>
              </div>
            }
          >
            Set a limit for a category, or one overall limit for the month.
          </EmptyState>
        </Card>
      ) : (
        <>
          <section className="metrics-row" aria-label="Budget summary">
            <Metric testId="budget-total" label="Total budget" value={money(summary.total)} detail={overall ? 'Overall monthly limit' : `Across ${categories.length} categories`} />
            <Metric testId="budget-spent" label="Spent" value={money(summary.spent)} detail={overall ? 'All expenses this month' : 'In budgeted categories'} />
            <Metric testId="budget-remaining" label="Remaining" value={money(summary.remaining)} detail={summary.remaining < 0 ? 'Over the limit' : 'Left to spend'} />
            <Metric testId="budget-utilization" label="Used" value={formatPercent(summary.utilization, 1)}>
              <ProgressBar value={summary.utilization} status={summary.status} label="Total budget used" />
            </Metric>
          </section>

          {canCopy && (
            <div className="notice">
              <p>{monthLabel(previousMonth)} has budgets that this month does not.</p>
              <Button variant="secondary" className="btn-s" icon={Copy} onClick={copyPrevious}>Copy missing budgets</Button>
            </div>
          )}

          <ul className="card-grid">
            {rows.map((budget) => {
              const category = nameOf(budget);
              return (
                <li key={budget.id} className={`card record ${budget.status === 'exceeded' ? 'record-alert' : ''}`} data-testid="budget-card">
                  <div className="record-head">
                    <CategoryIcon category={category} />
                    <h2>{category.name}</h2>
                    <StatusBadge status={budget.status} />
                  </div>
                  <p className="record-figure">
                    <strong>{money(budget.spent)}</strong> of {money(budget.amount)}
                  </p>
                  <ProgressBar value={budget.utilization} status={budget.status} label={`${category.name} budget used`} />
                  <div className="record-foot">
                    <p>
                      <span>{budget.remaining >= 0 ? `${money(budget.remaining)} remaining` : `${money(-budget.remaining)} over budget`}</span>
                      <small>{formatPercent(budget.utilization, 1)} used</small>
                    </p>
                    <div>
                      <IconButton icon={Pencil} size={16} label={`Edit ${category.name} budget`} onClick={() => setDialog({ mode: 'form', budget })} />
                      <IconButton icon={Trash2} size={16} label={`Delete ${category.name} budget`} onClick={() => setDialog({ mode: 'delete', budget })} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {!overall && unbudgeted.length > 0 && (
            <p className="footnote">
              {money(sum(unbudgeted))} was also spent in categories without a budget.{' '}
              <Link to={`/transactions?type=expense&from=${monthStart(month)}&to=${monthEnd(month)}`}>See this month’s expenses</Link>
            </p>
          )}
        </>
      )}

      {dialog?.mode === 'form' && (
        <BudgetForm budget={dialog.budget && state.budgets.find(({ id }) => id === dialog.budget.id)} month={month} onClose={() => setDialog(null)} />
      )}
      {dialog?.mode === 'delete' && (
        <ConfirmDialog
          title="Delete this budget?"
          confirmLabel="Delete budget"
          onClose={() => setDialog(null)}
          onConfirm={() => {
            actions.deleteBudget({ id: dialog.budget.id });
            toast.success('Budget deleted.');
          }}
        >
          <p>The <strong>{nameOf(dialog.budget)?.name}</strong> budget for {monthLabel(month)} will be removed. Your transactions stay as they are.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
