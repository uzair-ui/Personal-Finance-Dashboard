import { useState } from 'react';
import { Minus, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { Button, IconButton } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { EmptyState, Metric, PageHeader, ProgressBar, StatusBadge } from '../components/common/Display.jsx';
import { Segmented } from '../components/common/Segmented.jsx';
import { GoalDetails } from '../components/savings/GoalDetails.jsx';
import { GoalForm } from '../components/savings/GoalForm.jsx';
import { GoalMoneyForm } from '../components/savings/GoalMoneyForm.jsx';
import { useFinance } from '../hooks/useFinance.js';
import { balanceOf, describeGoal, percentOf, sum } from '../services/financeCalculations.js';
import { formatPercent } from '../utils/formatCurrency.js';

export default function Savings() {
  const { state, actions, money, date } = useFinance();
  const [filter, setFilter] = useState('all');
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  const goals = state.goals
    .map((goal) => describeGoal(goal))
    .sort((a, b) => (a.status === 'completed') - (b.status === 'completed') || a.targetDate.localeCompare(b.targetDate));
  const completed = goals.filter(({ status }) => status === 'completed');
  const active = goals.filter(({ status }) => status !== 'completed');
  const visible = { all: goals, active, completed }[filter];
  const balance = balanceOf(state);
  const target = sum(goals, (goal) => goal.targetAmount);
  const current = dialog?.id && goals.find(({ id }) => id === dialog.id);
  const open = (mode, goal) => setDialog({ mode, id: goal?.id });

  const timing = (goal) => {
    if (goal.status === 'completed') return `Target date: ${date(goal.targetDate)}`;
    if (goal.status === 'late') return `Target date was ${date(goal.targetDate)}`;
    return `Save ${money(Math.ceil(goal.monthlyNeeded))} a month to finish by ${date(goal.targetDate)}`;
  };

  return (
    <>
      <PageHeader title="Savings goals" subtitle="Set money aside for what matters next">
        <Button icon={Plus} onClick={() => open('form')}>Create goal</Button>
      </PageHeader>
      <section className="metrics-row" aria-label="Savings summary">
        <Metric testId="goals-saved" label="Saved in goals" value={money(balance.inGoals)} detail={`${formatPercent(percentOf(balance.inGoals, target))} of all targets`} />
        <Metric label="Combined target" value={money(target)} detail={`${goals.length} ${goals.length === 1 ? 'goal' : 'goals'}`} />
        <Metric testId="goals-available" label="Available to save" value={money(balance.available)} detail="Balance not held in goals" />
        <Metric label="Completed" value={`${completed.length} of ${goals.length}`} detail={`${active.length} still active`} />
      </section>
      {goals.length > 0 && (
        <Segmented
          label="Show goals"
          className="list-filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `All (${goals.length})` },
            { value: 'active', label: `Active (${active.length})` },
            { value: 'completed', label: `Completed (${completed.length})` },
          ]}
        />
      )}
      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={PiggyBank}
            title={goals.length ? `No ${filter} goals` : 'No savings goals yet'}
            action={!goals.length && <Button icon={Plus} onClick={() => open('form')}>Create your first goal</Button>}
          >
            {goals.length ? 'Goals move here as their progress changes.' : 'Pick something to save for and set a target.'}
          </EmptyState>
        </Card>
      ) : (
        <ul className="card-grid">
          {visible.map((goal) => (
            <li key={goal.id} className="card record" data-testid="goal-card">
              <div className="record-head">
                <h2><button type="button" className="title-link" onClick={() => open('details', goal)}>{goal.name}</button></h2>
                <StatusBadge status={goal.status} />
              </div>
              {goal.description && <p className="muted record-note">{goal.description}</p>}
              <p className="record-figure"><strong>{money(goal.saved)}</strong> of {money(goal.targetAmount)}</p>
              <ProgressBar value={goal.progress} status={goal.status} label={`${goal.name} progress`} />
              <p className="record-meta">
                <span>{formatPercent(goal.progress, 1)} complete</span>
                <span>{goal.remaining > 0 ? `${money(goal.remaining)} to go` : 'Target reached'}</span>
              </p>
              <p className="muted record-timing">{timing(goal)}</p>
              <div className="record-foot">
                <div className="button-row">
                  <Button className="btn-s" icon={Plus} aria-label={`Add money to ${goal.name}`} onClick={() => open('deposit', goal)}>Add</Button>
                  <Button className="btn-s" variant="secondary" icon={Minus} disabled={goal.saved <= 0} aria-label={`Withdraw from ${goal.name}`} onClick={() => open('withdrawal', goal)}>Withdraw</Button>
                </div>
                <div>
                  <IconButton icon={Pencil} size={16} label={`Edit ${goal.name}`} onClick={() => open('form', goal)} />
                  <IconButton icon={Trash2} size={16} label={`Delete ${goal.name}`} onClick={() => open('delete', goal)} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog?.mode === 'form' && <GoalForm goal={dialog.id ? state.goals.find(({ id }) => id === dialog.id) : undefined} onClose={close} />}
      {['deposit', 'withdrawal'].includes(dialog?.mode) && current && <GoalMoneyForm goal={current} type={dialog.mode} onClose={close} />}
      {dialog?.mode === 'details' && current && <GoalDetails goal={current} onClose={close} />}
      {dialog?.mode === 'delete' && current && (
        <ConfirmDialog
          title="Delete this goal?"
          confirmLabel="Delete goal"
          onClose={close}
          onConfirm={() => {
            actions.deleteGoal({ id: current.id });
            toast.success('Savings goal deleted.');
          }}
        >
          <p>
            <strong>{current.name}</strong> and its history will be removed.
            {current.saved > 0 && ` The ${money(current.saved)} it holds returns to your available balance.`}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
