import { ArrowDownLeft, ArrowUpRight, PiggyBank, Target, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useFinance } from '../../hooks/useFinance.js';
import { balanceOf, percentOf } from '../../services/financeCalculations.js';
import { formatPercent } from '../../utils/formatCurrency.js';
import { Metric, ProgressBar } from '../common/Display.jsx';

/** Change against the previous period; color depends on whether up is good news. */
export function Change({ value, label, upIsGood = true }) {
  if (value === null || value === undefined || !label) return <span>No earlier period to compare</span>;
  const rounded = Math.round(value);
  if (rounded === 0) return <span>Same as {label}</span>;
  const Icon = rounded > 0 ? TrendingUp : TrendingDown;
  return (
    <span>
      <span className={`change ${rounded > 0 === upIsGood ? 'is-good' : 'is-bad'}`}>
        <Icon size={14} aria-hidden="true" />
        {rounded > 0 ? '+' : ''}{formatPercent(rounded)}
      </span>{' '}
      vs {label}
    </span>
  );
}

export function SummaryCards({ summary }) {
  const { state, money } = useFinance();
  const balance = balanceOf(state);
  const { budget, previous, change } = summary;
  const isMonth = summary.range.mode === 'month';
  const hasBudget = budget.total > 0;

  return (
    <section className="summary" aria-label="Financial summary">
      <div className="balance-card" data-testid="card-balance">
        <div>
          <p className="balance-label">Total balance</p>
          <p className="balance-value" data-testid="total-balance">{money(balance.total)}</p>
          <p className="balance-note">All income minus all expenses to date</p>
        </div>
        <div>
          <div className="split-bar" aria-hidden="true">
            <span style={{ flexGrow: Math.max(0, balance.available) }} />
            <span style={{ flexGrow: Math.max(0, balance.inGoals) }} />
          </div>
          <dl className="balance-split">
            <div>
              <dt><i className="dot-available" />Available</dt>
              <dd data-testid="available-balance">{money(balance.available)}</dd>
            </div>
            <div>
              <dt><i className="dot-goals" />In savings goals</dt>
              <dd data-testid="goals-balance">{money(balance.inGoals)}</dd>
            </div>
          </dl>
        </div>
      </div>
      <Metric testId="card-income" label="Total income" icon={ArrowDownLeft} tone="good" value={money(summary.income)} detail={<Change value={change.income} label={previous?.label} />} />
      <Metric testId="card-expenses" label="Total expenses" icon={ArrowUpRight} tone="bad" value={money(summary.expenses)} detail={<Change value={change.expenses} label={previous?.label} upIsGood={false} />} />
      <Metric
        testId="card-savings"
        label={isMonth ? 'Monthly savings' : 'Net savings'}
        icon={PiggyBank}
        tone="info"
        value={money(summary.net)}
        detail={summary.income > 0 ? `${formatPercent(summary.savingsRate)} of income kept` : 'No income in this period'}
      />
      <Metric
        testId="card-budget"
        label={isMonth ? 'Monthly budget' : 'Total budget'}
        icon={Wallet}
        value={money(budget.total)}
        detail={hasBudget ? `${money(budget.spent)} spent against it` : 'No budget set for this period'}
      />
      <Metric
        testId="card-remaining"
        className="metric-wide"
        label="Remaining budget"
        icon={Target}
        value={money(budget.remaining)}
        detail={hasBudget ? `${formatPercent(percentOf(budget.spent, budget.total))} of budget used` : 'Set a budget to track what is left'}
      >
        {hasBudget && <ProgressBar value={budget.utilization} status={budget.status} label="Budget used" />}
      </Metric>
    </section>
  );
}
