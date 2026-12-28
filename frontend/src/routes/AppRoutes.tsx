import { Suspense, lazy, useEffect } from 'react';
import type { ReactNode } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { DataLoadNotice, LoadingScreen, ServerAsleepNotice } from '../components/LoadStatus';
import PageErrorBoundary from '../components/PageErrorBoundary';
import { useAuthStore } from '../store/authStore';
import { useLoadStatusStore } from '../store/loadStatusStore';

// Each page is downloaded only when it is first opened
const Login = lazy(() => import('../pages/Login'));
const Register = lazy(() => import('../pages/Register'));
const Dashboard = lazy(() => import('../pages/Dashboard'));
const Consignees = lazy(() => import('../pages/Consignees'));
const Collections = lazy(() => import('../pages/Collections'));
const Calendar = lazy(() => import('../pages/Calendar'));
const Revenue = lazy(() => import('../pages/Revenue'));
const Liquidation = lazy(() => import('../pages/Liquidation'));
const Settings = lazy(() => import('../pages/Settings'));

// Anyone can view these pages. Signing in is only needed to change records.
const AppRoute = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();

  // A failure belongs to the page it happened on
  useEffect(() => {
    return () => useLoadStatusStore.setState({ hasFailed: false });
  }, [pathname]);

  return (
    <>
      {children}
      {/* The Dashboard shows its own error */}
      <DataLoadNotice showFailure={pathname !== '/dashboard'} />
    </>
  );
};

export default function AppRoutes() {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);

  return (
    <PageErrorBoundary>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={
            isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />
          } />
          <Route path="/register" element={
            isAuthenticated ? <Navigate to="/dashboard" replace /> : <Register />
          } />
          <Route path="/dashboard" element={<AppRoute><Dashboard /></AppRoute>} />
          <Route path="/consignees" element={<AppRoute><Consignees /></AppRoute>} />
          <Route path="/collections" element={<AppRoute><Collections /></AppRoute>} />
          <Route path="/calendar" element={<AppRoute><Calendar /></AppRoute>} />
          <Route path="/revenue" element={<AppRoute><Revenue /></AppRoute>} />
          <Route path="/liquidation" element={<AppRoute><Liquidation /></AppRoute>} />
          <Route path="/settings" element={
            isAuthenticated ? <AppRoute><Settings /></AppRoute> : <Navigate to="/dashboard" replace />
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ServerAsleepNotice />
    </PageErrorBoundary>
  );
}
