import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoadErrorScreen, LoadingScreen } from '../components/LoadStatus';
import PageErrorBoundary from '../components/PageErrorBoundary';
import { useAuthStore } from '../store/authStore';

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

// Pages are accessible in view mode or when authenticated.
// If neither, auto-login as viewer first.
const AppRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isViewMode = useAuthStore(state => state.isViewMode);
  const loginAsViewer = useAuthStore(state => state.loginAsViewer);
  const viewerError = useAuthStore(state => state.viewerError);

  useEffect(() => {
    if (!isAuthenticated && !isViewMode) {
      loginAsViewer();
    }
  }, [isAuthenticated, isViewMode, loginAsViewer]);

  // Show pages as long as we have some form of access
  if (isAuthenticated || isViewMode) {
    return <>{children}</>;
  }

  if (viewerError) {
    return <LoadErrorScreen message={viewerError} onRetry={loginAsViewer} />;
  }

  return <LoadingScreen />;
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
          <Route path="/settings" element={<AppRoute><Settings /></AppRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </PageErrorBoundary>
  );
}
