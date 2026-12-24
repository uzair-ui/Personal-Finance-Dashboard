import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { useFinance } from '../../hooks/useFinance.js';
import { sum } from '../../services/financeCalculations.js';
import { formatPercent } from '../../utils/formatCurrency.js';
import { axisNumber, ChartCard, chartMargin, ChartTooltip, gridProps, shortMonth, xAxisProps, yAxisProps } from '../common/ChartCard.jsx';

/*
 * Charts receive rows that the calculation layer already produced. Recharts reads its
 * child elements directly, so axes and series are declared inline in each chart.
 */
const COLORS = { income: 'var(--income)', expense: 'var(--expense)', savings: 'var(--savings)', budget: 'var(--chart-reference)' };
const barProps = { maxBarSize: 24, radius: [4, 4, 0, 0], animationDuration: 400 };
const cursor = { fill: 'var(--surface-sunken)' };
const isBlank = (rows, ...keys) => rows.every((row) => keys.every((key) => !row[key]));

export function IncomeExpenseChart({ rows, subtitle, title = 'Income vs expenses', className }) {
  const { money } = useFinance();
  const data = isBlank(rows, 'income', 'expenses') ? [] : rows;
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      className={className}
      testId="chart-income-expense"
      emptyText="Add a transaction in this period to see the comparison."
      height={280}
      rows={data}
      columns={[
        { key: 'label', label: 'Period' },
        { key: 'income', label: 'Income', format: money },
        { key: 'expenses', label: 'Expenses', format: money },
        { key: 'net', label: 'Savings', format: money },
      ]}
      legend={[{ label: 'Income', color: COLORS.income }, { label: 'Expenses', color: COLORS.expense }]}
    >
      <BarChart data={data} margin={chartMargin} barGap={2}>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="label" tickFormatter={shortMonth} {...xAxisProps} />
        <YAxis tickFormatter={axisNumber} {...yAxisProps} />
        <Tooltip
          cursor={cursor}
          content={
            <ChartTooltip
              series={[
                { key: 'income', name: 'Income', color: COLORS.income, format: money },
                { key: 'expenses', name: 'Expenses', color: COLORS.expense, format: money },
              ]}
              footer={(row) => `${row.net < 0 ? 'Overspent' : 'Saved'} ${money(Math.abs(row.net))}`}
            />
          }
        />
        <Bar dataKey="income" name="Income" fill={COLORS.income} {...barProps} />
        <Bar dataKey="expenses" name="Expenses" fill={COLORS.expense} {...barProps} />
      </BarChart>
    </ChartCard>
  );
}

function TrendChart({ dataKey, name, color, average, title, subtitle, rows, emptyText, height = 220, className, testId }) {
  const { money } = useFinance();
  const data = isBlank(rows, dataKey) ? [] : rows;
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      className={className}
      testId={testId}
      emptyText={emptyText}
      height={height}
      rows={data}
      columns={[{ key: 'label', label: 'Month' }, { key: dataKey, label: name, format: money }]}
    >
      <AreaChart data={data} margin={{ ...chartMargin, right: 16 }}>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="label" tickFormatter={shortMonth} {...xAxisProps} />
        <YAxis tickFormatter={axisNumber} {...yAxisProps} />
        <Tooltip
          cursor={{ stroke: 'var(--border-strong)' }}
          content={<ChartTooltip series={[{ key: dataKey, name, color, format: money }]} />}
        />
        {average && (
          <ReferenceLine
            y={average}
            stroke="var(--text-muted)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        )}
        <Area
          dataKey={dataKey}
          name={name}
          type="linear"
          stroke={color}
          strokeWidth={2}
          fill={color}
          fillOpacity={0.1}
          dot={{ r: 4, fill: color, stroke: 'var(--surface)', strokeWidth: 2, fillOpacity: 1 }}
          activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }}
          animationDuration={400}
        />
      </AreaChart>
    </ChartCard>
  );
}

export function ExpenseTrendChart({ rows, className }) {
  const { money } = useFinance();
  const active = rows.filter(({ count }) => count > 0);
  const average = active.length ? sum(active, (row) => row.expenses) / active.length : 0;
  return (
    <TrendChart
      testId="chart-expense-trend"
      title="Monthly expense trend"
      subtitle={average ? `Dashed line: average of ${money(Math.round(average))} a month` : undefined}
      rows={rows}
      dataKey="expenses"
      name="Expenses"
      color={COLORS.expense}
      average={average}
      emptyText="Expenses will appear here once you add some."
      className={className}
    />
  );
}

export function GoalSavingsChart({ rows, subtitle, className }) {
  return (
    <TrendChart
      testId="chart-savings-progress"
      title="Savings progress"
      subtitle={subtitle}
      rows={rows}
      dataKey="goalSavings"
      name="Held in goals"
      color={COLORS.savings}
      emptyText="Add money to a savings goal to see it grow."
      className={className}
    />
  );
}

export function BalanceChart({ rows, className }) {
  return (
    <TrendChart
      testId="chart-balance"
      title="Balance growth"
      subtitle="Total balance at the end of each month"
      rows={rows}
      dataKey="closing"
      name="Closing balance"
      color={COLORS.savings}
      emptyText="Your balance history will appear here."
      height={250}
      className={className}
    />
  );
}

export function NetSavingsChart({ rows, className }) {
  const { money } = useFinance();
  const data = isBlank(rows, 'net') ? [] : rows;
  return (
    <ChartCard
      title="Savings trend"
      subtitle="Income minus expenses each month"
      className={className}
      testId="chart-net-savings"
      emptyText="Add income and expenses to see your monthly savings."
      height={250}
      rows={data}
      columns={[
        { key: 'label', label: 'Month' },
        { key: 'net', label: 'Savings', format: money },
        { key: 'savingsRate', label: 'Share of income', format: (value) => formatPercent(value) },
      ]}
    >
      <BarChart data={data} margin={chartMargin}>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="label" tickFormatter={shortMonth} {...xAxisProps} />
        <YAxis tickFormatter={axisNumber} {...yAxisProps} />
        <ReferenceLine y={0} stroke="var(--chart-axis)" />
        <Tooltip
          cursor={cursor}
          content={
            <ChartTooltip
              series={[{ key: 'net', name: 'Savings', color: COLORS.savings, format: money }]}
              footer={(row) => `${formatPercent(row.savingsRate)} of income`}
            />
          }
        />
        <Bar dataKey="net" name="Savings" fill={COLORS.savings} {...barProps} />
      </BarChart>
    </ChartCard>
  );
}

export function BudgetPerformanceChart({ rows, className }) {
  const { money } = useFinance();
  const data = isBlank(rows, 'total') ? [] : rows;
  return (
    <ChartCard
      title="Budget performance"
      subtitle="Budgeted amount against actual spending"
      className={className}
      testId="chart-budget"
      emptyText="Create budgets to compare them with your spending."
      height={250}
      rows={data}
      columns={[
        { key: 'label', label: 'Month' },
        { key: 'total', label: 'Budget', format: money },
        { key: 'spent', label: 'Spent', format: money },
        { key: 'utilization', label: 'Used', format: (value) => formatPercent(value) },
      ]}
      legend={[{ label: 'Budget', color: COLORS.budget }, { label: 'Spent', color: COLORS.savings }]}
    >
      <BarChart data={data} margin={chartMargin} barGap={2}>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="label" tickFormatter={shortMonth} {...xAxisProps} />
        <YAxis tickFormatter={axisNumber} {...yAxisProps} />
        <Tooltip
          cursor={cursor}
          content={
            <ChartTooltip
              series={[
                { key: 'total', name: 'Budget', color: COLORS.budget, format: money },
                { key: 'spent', name: 'Spent', color: COLORS.savings, format: money },
              ]}
              footer={(row) => `${formatPercent(row.utilization)} used`}
            />
          }
        />
        <Bar dataKey="total" name="Budget" fill={COLORS.budget} {...barProps} />
        <Bar dataKey="spent" name="Spent" fill={COLORS.savings} {...barProps} />
      </BarChart>
    </ChartCard>
  );
}

export function CategoryChart({ breakdown, className }) {
  const { money } = useFinance();
  const rows = breakdown.map(({ category, ...row }) => ({ ...row, key: category.id, label: category.name, color: category.color }));
  return (
    <ChartCard
      title="Expenses by category"
      subtitle="Largest first"
      className={className}
      testId="chart-category"
      emptyText="There are no expenses in this period."
      height={Math.max(160, rows.length * 34 + 30)}
      rows={rows}
      columns={[
        { key: 'label', label: 'Category' },
        { key: 'amount', label: 'Spent', format: money },
        { key: 'share', label: 'Share', format: (value) => formatPercent(value, 1) },
      ]}
    >
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
        <XAxis type="number" tickFormatter={axisNumber} {...xAxisProps} />
        <YAxis type="category" dataKey="label" {...yAxisProps} width={128} interval={0} />
        <Tooltip
          cursor={cursor}
          content={
            <ChartTooltip
              series={[{ key: 'amount', name: 'Spent', format: money }]}
              footer={(row) => `${formatPercent(row.share, 1)} of expenses · ${row.count} transactions`}
            />
          }
        />
        <Bar dataKey="amount" name="Spent" maxBarSize={18} radius={[0, 4, 4, 0]} animationDuration={400}>
          {rows.map((row) => <Cell key={row.key} fill={row.color} />)}
        </Bar>
      </BarChart>
    </ChartCard>
  );
}
