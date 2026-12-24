import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { useFinance } from '../../hooks/useFinance.js';
import { balanceOf } from '../../services/financeCalculations.js';
import { IconButton } from '../common/Button.jsx';
import { NAVIGATION } from './navigation.js';

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <rect width="32" height="32" rx="8" className="logo-tile" />
        <path d="M10 8v16M22 8v16" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M10 18.5 22 13.5" stroke="#3ecf9b" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      <span>Hisaab</span>
    </span>
  );
}

/** Full sidebar on desktop, icon rail on tablets, slide-in drawer on phones. */
export function Sidebar({ open, onClose }) {
  const { state, money } = useFinance();
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    ref.current.querySelector('.drawer-close').focus();
    const onKey = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [open, onClose]);

  return (
    <>
      {open && <div className="scrim" onClick={onClose} />}
      <aside ref={ref} id="sidebar" className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="sidebar-head">
          <Logo />
          <IconButton icon={X} label="Close menu" className="drawer-close" onClick={onClose} />
        </div>
        <nav aria-label="Main">
          {NAVIGATION.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} title={label} onClick={onClose}>
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span>Available to spend</span>
          <strong data-testid="sidebar-available">{money(balanceOf(state).available)}</strong>
        </div>
      </aside>
    </>
  );
}
