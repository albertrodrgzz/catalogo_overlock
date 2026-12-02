import { lazy, Suspense } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const AdminLockOverlay = lazy(() =>
  import('./AdminLockOverlay').then((m) => ({
    default: m.AdminLockOverlay,
  }))
);

export function ProtectedRoute() {
  const { isAuthenticated, isLocked, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="relative z-10 min-h-screen bg-transparent text-text-primary flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-7 h-7 rounded-full border-2 border-accent-sand border-t-transparent animate-spin" />
          <span className="text-xs uppercase tracking-widest text-text-secondary font-display font-bold">
            Verificando sesión
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  if (isLocked) {
    return (
      <Suspense fallback={null}>
        <AdminLockOverlay />
      </Suspense>
    );
  }

  return <Outlet />;
}
