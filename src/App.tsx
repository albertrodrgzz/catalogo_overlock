import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion';
import { lazy, Suspense, useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { EditorialBackdrop } from './components/ui/EditorialBackdrop';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { StorefrontPage } from './pages/StorefrontPage';

const ProtectedRoute = lazy(() =>
  import('./components/admin/ProtectedRoute').then((m) => ({
    default: m.ProtectedRoute,
  }))
);

const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((m) => ({
    default: m.AdminLoginPage,
  }))
);

const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({
    default: m.AdminLayout,
  }))
);

const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);

const AdminProductsPage = lazy(() =>
  import('./pages/admin/AdminProductsPage').then((m) => ({
    default: m.AdminProductsPage,
  }))
);

const AdminCollectionsPage = lazy(() =>
  import('./pages/admin/AdminCollectionsPage').then((m) => ({
    default: m.AdminCollectionsPage,
  }))
);

const AdminConfigPage = lazy(() =>
  import('./pages/admin/AdminConfigPage').then((m) => ({
    default: m.AdminConfigPage,
  }))
);

const AdminFinanzasPage = lazy(() =>
  import('./features/finanzas/FinanzasPage').then((m) => ({
    default: m.FinanzasPage,
  }))
);

function AdminFallback() {
  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex items-center justify-center p-6">
      <div className="w-6 h-6 rounded-full border-2 border-accent-sand border-t-transparent animate-spin" />
    </div>
  );
}

function AdminManifestSync() {
  const { pathname } = useLocation();

  useEffect(() => {
    const isAdminRoute = pathname.startsWith('/admin');
    const existingManifest = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]'
    );

    if (isAdminRoute) {
      if (!existingManifest) {
        const link = document.createElement('link');
        link.rel = 'manifest';
        link.href = '/admin-manifest.webmanifest';
        document.head.appendChild(link);
      } else if (!existingManifest.href.endsWith('/admin-manifest.webmanifest')) {
        existingManifest.href = '/admin-manifest.webmanifest';
      }
      return;
    }

    if (existingManifest) {
      existingManifest.remove();
    }

    const suppressInstallPrompt = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener('beforeinstallprompt', suppressInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', suppressInstallPrompt);
    };
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <ErrorBoundary>
      <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <AdminManifestSync />
            <AuthProvider>
              <CartProvider>
                <EditorialBackdrop />
                <Suspense fallback={<AdminFallback />}>
                  <Routes>
                    {/* Storefront 100% público */}
                    <Route path="/" element={<StorefrontPage />} />

                    {/* Login administrativo */}
                    <Route path="/admin/login" element={<AdminLoginPage />} />

                    {/* Rutas privadas protegidas */}
                    <Route path="/admin" element={<ProtectedRoute />}>
                      <Route element={<AdminLayout />}>
                        <Route index element={<AdminDashboardPage />} />
                        <Route path="productos" element={<AdminProductsPage />} />
                        <Route
                          path="colecciones"
                          element={<AdminCollectionsPage />}
                        />
                        <Route path="config" element={<AdminConfigPage />} />
                        <Route
                          path="finanzas"
                          element={
                            <Suspense fallback={<AdminFallback />}>
                              <AdminFinanzasPage />
                            </Suspense>
                          }
                        />
                      </Route>
                    </Route>

                    {/* Cualquier ruta desconocida redirige limpiamente a / */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </CartProvider>
            </AuthProvider>
          </BrowserRouter>
        </MotionConfig>
      </LazyMotion>
    </ErrorBoundary>
  );
}

export default App;
