import { NavLink } from 'react-router-dom';
import { Menu, Plus } from 'lucide-react';
import { useTransactionDialogs } from '../../context/TransactionDialogsContext.jsx';
import { NAVIGATION } from './navigation.js';

const PRIMARY = ['/', '/transactions', '/budgets'].map((path) => NAVIGATION.find(({ to }) => to === path));

export function MobileNav({ menuOpen, onMenu }) {
  const { add } = useTransactionDialogs();
  const link = ({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} end={to === '/'}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );
  return (
    <nav className="mobile-nav" aria-label="Quick">
      {PRIMARY.slice(0, 2).map(link)}
      <button type="button" className="mobile-add" aria-label="Add transaction" onClick={() => add()}>
        <Plus size={24} aria-hidden="true" />
      </button>
      {PRIMARY.slice(2).map(link)}
      <button type="button" aria-expanded={menuOpen} aria-controls="sidebar" onClick={onMenu}>
        <Menu size={20} aria-hidden="true" />
        <span>More</span>
      </button>
    </nav>
  );
}
