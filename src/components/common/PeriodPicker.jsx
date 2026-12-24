import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { currentMonth, isValidISODate, monthLabel, monthStart, shiftMonth, todayISO } from '../../utils/dateHelpers.js';
import { IconButton } from './Button.jsx';
import { Segmented } from './Segmented.jsx';

const MODES = [
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'range', label: 'Custom' },
  { value: 'all', label: 'All time' },
];

/** A preset such as "Last 6 months": whole months back, up to today. */
export const lastMonths = (count) => ({
  mode: 'range',
  from: monthStart(shiftMonth(currentMonth(), 1 - count)),
  to: todayISO(),
  label: `Last ${count} months`,
});

const PRESETS = [3, 6, 12];

export function PeriodPicker({ period, onChange }) {
  const thisMonth = currentMonth();
  const thisYear = Number(thisMonth.slice(0, 4));
  // While a custom date is half typed, show it here and keep the last valid range applied.
  const [draft, setDraft] = useState(null);
  const custom = draft ?? { from: period.from, to: period.to };
  const invalid = draft && isValidISODate(draft.from) && isValidISODate(draft.to) && draft.from > draft.to;

  const switchMode = (mode) => {
    setDraft(null);
    if (mode === period.mode) return;
    if (mode === 'month') onChange({ mode, month: thisMonth });
    else if (mode === 'year') onChange({ mode, year: thisYear });
    else if (mode === 'range') onChange(lastMonths(3));
    else onChange({ mode });
  };

  const setCustom = (change) => {
    const next = { ...custom, ...change };
    if (isValidISODate(next.from) && isValidISODate(next.to) && next.from <= next.to && next.from >= '1970-01-01') {
      setDraft(null);
      onChange({ mode: 'range', ...next });
    } else setDraft(next);
  };

  return (
    <div className="period" role="group" aria-label="Reporting period">
      <Segmented label="Period type" options={MODES} value={period.mode} onChange={switchMode} />
      {period.mode === 'month' && (
        <div className="stepper">
          <IconButton icon={ChevronLeft} label="Previous month" onClick={() => onChange({ mode: 'month', month: shiftMonth(period.month, -1) })} />
          <span aria-live="polite">{monthLabel(period.month)}</span>
          <IconButton icon={ChevronRight} label="Next month" disabled={period.month >= thisMonth} onClick={() => onChange({ mode: 'month', month: shiftMonth(period.month, 1) })} />
        </div>
      )}
      {period.mode === 'year' && (
        <div className="stepper">
          <IconButton icon={ChevronLeft} label="Previous year" onClick={() => onChange({ mode: 'year', year: period.year - 1 })} />
          <span aria-live="polite">{period.year}</span>
          <IconButton icon={ChevronRight} label="Next year" disabled={period.year >= thisYear} onClick={() => onChange({ mode: 'year', year: period.year + 1 })} />
        </div>
      )}
      {period.mode === 'range' && (
        <>
          <Segmented
            label="Quick ranges"
            options={PRESETS.map((count) => ({ value: `Last ${count} months`, label: `${count} mo` }))}
            value={period.label}
            onChange={(label) => {
              setDraft(null);
              onChange(lastMonths(PRESETS.find((count) => `Last ${count} months` === label)));
            }}
          />
          <div className="date-pair">
            <input type="date" className="control" aria-label="From date" value={custom.from} max={custom.to || undefined} onChange={(event) => setCustom({ from: event.target.value })} />
            <span aria-hidden="true">to</span>
            <input type="date" className="control" aria-label="To date" value={custom.to} min={custom.from || undefined} onChange={(event) => setCustom({ to: event.target.value })} />
          </div>
          {invalid && <p className="field-error" role="alert">The start date must come before the end date.</p>}
        </>
      )}
    </div>
  );
}
