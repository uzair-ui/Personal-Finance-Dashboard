import { CircleAlert, CircleCheck, Clock, Ellipsis, TriangleAlert } from 'lucide-react';
import { CATEGORY_ICONS } from '../../utils/icons.js';
import { formatPercent } from '../../utils/formatCurrency.js';

export function CategoryIcon({ category, size = 18 }) {
  const Icon = CATEGORY_ICONS[category?.icon] ?? Ellipsis;
  return (
    <span className="cat-icon" style={{ '--cat': category?.color ?? '#66758c' }} aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}

const STATUS = {
  paid: { label: 'Paid', tone: 'good', icon: CircleCheck },
  pending: { label: 'Pending', tone: 'warn', icon: Clock },
  overdue: { label: 'Overdue', tone: 'bad', icon: CircleAlert },
  ok: { label: 'On track', tone: 'good', icon: CircleCheck },
  warning: { label: 'Near limit', tone: 'warn', icon: TriangleAlert },
  exceeded: { label: 'Over budget', tone: 'bad', icon: CircleAlert },
  active: { label: 'Active', tone: 'info', icon: Clock },
  completed: { label: 'Completed', tone: 'good', icon: CircleCheck },
  late: { label: 'Past target date', tone: 'bad', icon: CircleAlert },
};

/** Status is always icon + words, never color alone. */
export function StatusBadge({ status, label }) {
  const { label: text, tone, icon: Icon } = STATUS[status];
  return (
    <span className={`badge badge-${tone}`}>
      <Icon size={13} aria-hidden="true" />
      {label ?? text}
    </span>
  );
}

const BAR_TONE = { warning: 'warn', exceeded: 'bad', completed: 'good', late: 'bad' };

export function ProgressBar({ value, status, label }) {
  return (
    <div
      className={`progress progress-${BAR_TONE[status] ?? 'info'}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.min(100, Math.max(0, value)))}
      aria-valuetext={formatPercent(value, 1)}
    >
      <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty">
      {Icon && <span className="empty-icon"><Icon size={22} aria-hidden="true" /></span>}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

/** A labelled figure with an optional supporting line. */
export function Metric({ label, value, detail, icon: Icon, tone = 'neutral', className = '', testId, children }) {
  return (
    <div className={`metric ${className}`} data-testid={testId}>
      <div className="metric-label">
        {Icon && <span className={`metric-icon tone-${tone}`}><Icon size={16} aria-hidden="true" /></span>}
        <span>{label}</span>
      </div>
      <div className="metric-value">{value}</div>
      {detail && <div className="metric-detail">{detail}</div>}
      {children}
    </div>
  );
}
