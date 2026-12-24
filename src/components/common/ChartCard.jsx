import { useState } from 'react';
import { ChartColumn, Table2 } from 'lucide-react';
import { ResponsiveContainer } from 'recharts';
import { IconButton } from './Button.jsx';
import { Card } from './Card.jsx';
import { EmptyState } from './Display.jsx';

/**
 * Card for one chart. Every chart can be switched to a table of the same numbers:
 * columns = [{ key, label, format? }], and the first column names the row.
 */
export function ChartCard({ title, subtitle, legend, columns, rows, emptyText, height = 260, children, className = '', testId }) {
  const [asTable, setAsTable] = useState(false);
  const isEmpty = rows.length === 0;
  return (
    <Card
      title={title}
      subtitle={subtitle}
      className={`chart-card ${className}`}
      data-testid={testId}
      actions={
        !isEmpty && (
          <IconButton
            icon={asTable ? ChartColumn : Table2}
            label={asTable ? `Show ${title} as a chart` : `Show ${title} as a table`}
            onClick={() => setAsTable((value) => !value)}
          />
        )
      }
    >
      {isEmpty ? (
        <EmptyState icon={ChartColumn} title="Nothing to show yet">{emptyText}</EmptyState>
      ) : asTable ? (
        <DataTable columns={columns} rows={rows} caption={title} />
      ) : (
        <>
          {legend && (
            <ul className="legend">
              {legend.map(({ label, color, line }) => (
                <li key={label}>
                  <span className={line ? 'key-line' : 'key-box'} style={{ background: color }} aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
          )}
          <div className="chart-box" style={{ minHeight: height }}>
            <div className="chart-fill">
              <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

export function DataTable({ columns, rows, caption }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={caption}>
      <table className="table table-compact">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map(({ key, label }, index) => (
              <th key={key} scope="col" className={index ? 'num' : ''}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {columns.map(({ key, format }, index) =>
                index ? (
                  <td key={key} className="num">{format ? format(row[key]) : row[key]}</td>
                ) : (
                  <th key={key} scope="row">{format ? format(row[key]) : row[key]}</th>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Shared tooltip. `series` maps data keys to a name, color and formatter. */
export function ChartTooltip({ active, payload, label, series, footer }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="chart-tip">
      <strong>{label ?? row.label}</strong>
      {series.map(({ key, name, color, format }) => (
        <div key={key}>
          <span className="key-box" style={{ background: color ?? row.color }} aria-hidden="true" />
          <span>{name}</span>
          <b>{format(row[key])}</b>
        </div>
      ))}
      {footer && <p>{footer(row)}</p>}
    </div>
  );
}

const TICK = { fill: 'var(--text-muted)', fontSize: 12 };

/** Axis and grid settings shared by every chart. */
export const xAxisProps = { tick: TICK, tickLine: false, axisLine: { stroke: 'var(--chart-axis)' }, tickMargin: 8, minTickGap: 8 };

/** "Jul 26" -> "Jul"; January keeps its year so a new year is easy to spot. */
export const shortMonth = (label) => (/^(?!Jan)[A-Z][a-z]{2} \d{2}$/.test(label) ? label.slice(0, 3) : label);
export const yAxisProps = { tick: TICK, tickLine: false, axisLine: false, width: 48 };
export const gridProps = { vertical: false, stroke: 'var(--chart-grid)' };
export const chartMargin = { top: 10, right: 8, bottom: 0, left: 0 };
export const axisNumber = (value) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value).replace('-', '−');
