import { useMemo } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'react-toastify';
import { BalanceChart, BudgetPerformanceChart, CategoryChart, IncomeExpenseChart, NetSavingsChart } from '../components/analytics/Charts.jsx';
import { CategoryReport, MonthlyReport, TopCategories, YearlyReport } from '../components/analytics/Reports.jsx';
import { Button } from '../components/common/Button.jsx';
import { Metric, PageHeader } from '../components/common/Display.jsx';
import { lastMonths, PeriodPicker } from '../components/common/PeriodPicker.jsx';
import { Change } from '../components/dashboard/SummaryCards.jsx';
import { useFinance } from '../hooks/useFinance.js';
import { usePeriod } from '../hooks/usePeriod.js';
import { downloadTransactionsCsv } from '../services/exportService.js';
import {
  budgetSummary, categoryBreakdown, monthlySeries, periodSeries, summarizePeriod, trendMonths, yearlySeries,
} from '../services/financeCalculations.js';
import { currentMonth, monthLabel } from '../utils/dateHelpers.js';
import { formatPercent } from '../utils/formatCurrency.js';

export default function Analytics() {
  const { state, money } = useFinance();
  const [period, setPeriod] = usePeriod('analytics', () => lastMonths(6));

  const view = useMemo(() => {
    const summary = summarizePeriod(state, period);
    const months = trendMonths(summary.range);
    const reportMonths = summary.range.months.filter((month) => month <= currentMonth());
    return {
      summary,
      months,
      reportMonths,
      series: monthlySeries(state, months),
      report: monthlySeries(state, reportMonths),
      periodRows: periodSeries(state, { ...summary.range, months: reportMonths.length ? reportMonths : summary.range.months }),
      budgets: months.map((month) => ({ key: month, label: monthLabel(month, 'MMM yy'), ...budgetSummary(state, [month]) })),
      breakdown: categoryBreakdown(summary.transactions, state.categories),
      years: yearlySeries(state),
    };
  }, [state, period]);

  const { summary } = view;
  const growth = view.series.at(-1).growth;

  const exportCsv = () => {
    downloadTransactionsCsv(summary.transactions, state.categories, state.settings.currency);
    toast.success(`${summary.transactions.length} transactions exported.`);
  };

  return (
    <>
      <PageHeader title="Analytics" subtitle={summary.range.label}>
        <PeriodPicker period={period} onChange={setPeriod} />
        <Button variant="secondary" icon={Download} disabled={!summary.transactions.length} onClick={exportCsv}>Export CSV</Button>
      </PageHeader>
      <section className="metrics-row metrics-six" aria-label="Period summary">
        <Metric testId="report-income" label="Income" value={money(summary.income)} detail={<Change value={summary.change.income} label={summary.previous?.label} />} />
        <Metric testId="report-expenses" label="Expenses" value={money(summary.expenses)} detail={<Change value={summary.change.expenses} label={summary.previous?.label} upIsGood={false} />} />
        <Metric testId="report-net" label="Net savings" value={money(summary.net)} detail={<Change value={summary.change.net} label={summary.previous?.label} />} />
        <Metric label="Savings rate" value={formatPercent(summary.savingsRate, 1)} detail="Share of income kept" />
        <Metric testId="report-daily" label="Average daily expense" value={money(Math.round(summary.averageDailyExpense))} detail={`Over ${summary.elapsedDays} days`} />
        <Metric label="Balance growth" value={growth === null ? '—' : `${growth > 0 ? '+' : ''}${formatPercent(growth, 1)}`} detail={`During ${monthLabel(view.months.at(-1))}`} />
      </section>
      <div className="grid-12">
        <IncomeExpenseChart rows={view.periodRows} subtitle={summary.range.label} className="col-7 wide-on-tablet" />
        <CategoryChart breakdown={view.breakdown} className="col-5 wide-on-tablet" />
        <NetSavingsChart rows={view.series} className="col-4" />
        <BalanceChart rows={view.series} className="col-4" />
        <BudgetPerformanceChart rows={view.budgets} className="col-4 wide-on-tablet" />
        <MonthlyReport rows={view.report} />
        <CategoryReport months={view.reportMonths} />
        <TopCategories breakdown={view.breakdown} />
        <YearlyReport rows={view.years} />
      </div>
    </>
  );
}
