import {
  ArrowLeftRight, CalendarClock, ChartNoAxesColumn, LayoutDashboard, PiggyBank, Settings, Tags, Wallet,
} from 'lucide-react';

export const NAVIGATION = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: Wallet },
  { to: '/savings', label: 'Savings goals', icon: PiggyBank },
  { to: '/bills', label: 'Bills', icon: CalendarClock },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesColumn },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/settings', label: 'Settings', icon: Settings },
];
