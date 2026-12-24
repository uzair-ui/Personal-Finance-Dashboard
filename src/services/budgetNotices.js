import { toast } from 'react-toastify';
import { newBudgetAlerts } from './financeCalculations.js';
import { formatPercent } from '../utils/formatCurrency.js';
import { OVERALL_BUDGET } from '../data/constants.js';

/** Toast when a change pushes a budget past its warning level or its limit. */
export function notifyBudgetChange(before, after, month) {
  if (!after.settings.notifications.budgetAlerts) return;
  for (const { id, categoryId, utilization, status } of newBudgetAlerts(before, after, month)) {
    const name =
      categoryId === OVERALL_BUDGET ? 'Overall' : after.categories.find((category) => category.id === categoryId)?.name;
    const message =
      status === 'exceeded'
        ? `${name} is over budget: ${formatPercent(utilization)} used.`
        : `${name} is close to its budget: ${formatPercent(utilization)} used.`;
    toast[status === 'exceeded' ? 'error' : 'warning'](message, { toastId: `budget-${id}-${status}`, autoClose: 7000 });
  }
}
