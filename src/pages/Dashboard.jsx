import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Plus } from 'lucide-react';
import { ExpenseTrendChart, GoalSavingsChart, IncomeExpenseChart } from '../components/analytics/Charts.jsx';
import { PayBillForm } from '../components/bills/PayBillForm.jsx';
import { Button } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { EmptyState, PageHeader } from '../components/common/Display.jsx';
import { PeriodPicker } from '../components/common/PeriodPicker.jsx';
import { ActivityFeed } from '../components/dashboard/ActivityFeed.jsx';
import { BudgetOverview } from '../components/dashboard/BudgetOverview.jsx';
import { CategorySpending } from '../components/dashboard/CategorySpending.jsx';
import { SummaryCards } from '../components/dashboard/SummaryCards.jsx';
import { UpcomingBills } from '../components/dashboard/UpcomingBills.jsx';
import { TransactionList } from '../components/transactions/TransactionList.jsx';
import { useTransactionDialogs } from '../context/TransactionDialogsContext.jsx';
import { useFinance } from '../hooks/useFinance.js';
import { usePeriod } from '../hooks/usePeriod.js';
import { categoryBreakdown, monthlySeries, percentOf, sum, summarizePeriod, trendMonths } from '../services/financeCalculations.js';
import { currentMonth, monthLabel } from '../utils/dateHelpers.js';
import { formatPercent } from '../utils/formatCurrency.js';

export default function Dashboard() {
  const { state, money } = useFinance();
  const { add } = useTransactionDialogs();
  const [period, setPeriod] = usePeriod('dashboard', () => ({ mode: 'month', month: currentMonth() }));
  const [payingId, setPayingId] = useState(null);

  const view = useMemo(() => {
    const summary = summarizePeriod(state, period);
    const months = trendMonths(summary.range);
    return {
      summary,
      months,
      series: monthlySeries(state, months),
      breakdown: categoryBreakdown(summary.transactions, state.categories),
      recent: [...summary.transactions]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6),
    };
  }, [state, period]);

  const { summary, months, series } = view;
  const goalTarget = sum(state.goals, (goal) => goal.targetAmount);
  const goalSaved = series.at(-1).goalSavings;
  const firstName = state.settings.profile.name.trim().split(/\s+/)[0];
  const span = `${monthLabel(months[0], 'MMM yyyy')} – ${monthLabel(months.at(-1), 'MMM yyyy')}`;

  return (
    <>
      <PageHeader title={`Welcome back, ${firstName}`} subtitle={`Your finances · ${summary.range.label}`}>
        <PeriodPicker period={period} onChange={setPeriod} />
      </PageHeader>
      <SummaryCards summary={summary} />
      <div className="grid-12">
        <IncomeExpenseChart rows={series} subtitle={span} className="col-8 wide-on-tablet" />
        <CategorySpending breakdown={view.breakdown} subtitle={summary.range.label} className="col-4 wide-on-tablet" />
        <ExpenseTrendChart rows={series} className="col-4" />
        <GoalSavingsChart
          rows={series}
          className="col-4"
          subtitle={goalTarget ? `${money(goalSaved, { compact: true })} of ${money(goalTarget, { compact: true })} target, ${formatPercent(percentOf(goalSaved, goalTarget))}` : undefined}
        />
        <BudgetOverview month={months.at(-1)} className="col-4" />
        <Card
          title="Recent transactions"
          subtitle={summary.range.label}
          className="col-4"
          data-testid="recent-transactions"
          actions={<Link to="/transactions" className="text-link">View all</Link>}
        >
          {view.recent.length ? (
            <TransactionList transactions={view.recent} />
          ) : (
            <EmptyState
              icon={ArrowLeftRight}
              title="No transactions in this period"
              action={<Button icon={Plus} variant="secondary" onClick={() => add()}>Add transaction</Button>}
            />
          )}
        </Card>
        <UpcomingBills onPay={setPayingId} className="col-4" />
        <ActivityFeed className="col-4" />
      </div>
      {payingId && <PayBillForm billId={payingId} onClose={() => setPayingId(null)} />}
    </>
  );
}
