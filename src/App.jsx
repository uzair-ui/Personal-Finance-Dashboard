import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary.jsx';
import { AppLayout } from './components/layout/AppLayout.jsx';
import { FinanceProvider } from './context/FinanceContext.jsx';
import { TransactionDialogsProvider } from './context/TransactionDialogsContext.jsx';

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Transactions = lazy(() => import('./pages/Transactions.jsx'));
const Budgets = lazy(() => import('./pages/Budgets.jsx'));
const Savings = lazy(() => import('./pages/Savings.jsx'));
const Bills = lazy(() => import('./pages/Bills.jsx'));
const Analytics = lazy(() => import('./pages/Analytics.jsx'));
const Categories = lazy(() => import('./pages/Categories.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <TransactionDialogsProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="transactions" element={<Transactions />} />
              <Route path="budgets" element={<Budgets />} />
              <Route path="savings" element={<Savings />} />
              <Route path="bills" element={<Bills />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="categories" element={<Categories />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </TransactionDialogsProvider>
      </FinanceProvider>
    </ErrorBoundary>
  );
}
