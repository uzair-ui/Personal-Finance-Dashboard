import { Link } from 'react-router-dom';
import { Moon, Plus, Sun } from 'lucide-react';
import { useTransactionDialogs } from '../../context/TransactionDialogsContext.jsx';
import { useFinance } from '../../hooks/useFinance.js';
import { formatDate, todayISO } from '../../utils/dateHelpers.js';
import { Button, IconButton } from '../common/Button.jsx';
import { Avatar } from './Avatar.jsx';
import { NotificationsMenu } from './NotificationsMenu.jsx';
import { Logo } from './Sidebar.jsx';

export function Topbar({ theme }) {
  const { state, actions } = useFinance();
  const { add } = useTransactionDialogs();
  const { profile } = state.settings;
  const isDark = theme === 'dark';
  return (
    <header className="topbar">
      <div className="topbar-logo"><Logo /></div>
      <p className="topbar-date">{formatDate(todayISO(), 'EEEE, d MMMM yyyy')}</p>
      <div className="topbar-actions">
        <Button icon={Plus} className="topbar-add" onClick={() => add()}>Add transaction</Button>
        <IconButton
          icon={isDark ? Sun : Moon}
          label={isDark ? 'Use light theme' : 'Use dark theme'}
          onClick={() => actions.updateSettings({ theme: isDark ? 'light' : 'dark' })}
        />
        <NotificationsMenu />
        <Link to="/settings" className="avatar-link" aria-label={`${profile.name}, open settings`}>
          <Avatar profile={profile} />
        </Link>
      </div>
    </header>
  );
}
