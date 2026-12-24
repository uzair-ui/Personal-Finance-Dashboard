import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { useFinance } from '../../hooks/useFinance.js';
import { useTheme } from '../../hooks/useTheme.js';
import { MobileNav } from './MobileNav.jsx';
import { NAVIGATION } from './navigation.js';
import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';

export function AppLayout() {
  const { state } = useFinance();
  const theme = useTheme(state.settings.theme);
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const page = NAVIGATION.find(({ to }) => to === pathname)?.label ?? 'Page not found';
    document.title = `${page} · Hisaab`;
    window.scrollTo(0, 0);
    setMenuOpen(false);
  }, [pathname]);

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="app-body">
        <Topbar theme={theme} />
        <main id="main" tabIndex={-1}>
          <Suspense fallback={<div className="page-loading" role="status">Loading…</div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <MobileNav menuOpen={menuOpen} onMenu={() => setMenuOpen(true)} />
      <ToastContainer position="top-right" theme={theme} autoClose={3500} newestOnTop limit={4} closeOnClick />
    </div>
  );
}
