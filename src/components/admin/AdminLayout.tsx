import { m } from 'framer-motion';
import {
  AlertTriangle,
  BarChart3,
  ExternalLink,
  FolderKanban,
  Landmark,
  Lock,
  LogOut,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAdminIdleTimeout } from '../../hooks/useAdminIdleTimeout';
import { isMockMode } from '../../lib/supabase';
import {
  readSyncStatus,
  requestManualSync,
  SYNC_STATUS_EVENT,
  type SyncStatusState,
} from '../../lib/syncStatusBus';
import { IOS_EASE } from '../../utils/motion';
import {
  hasAppLockConfigured,
  LOCK_BANNER_DISMISSED_KEY,
} from './appLockService';

const ADMIN_TABS = [
  { to: '/admin', label: 'Resumen', mobileLabel: 'Resumen', icon: BarChart3, end: true },
  { to: '/admin/productos', label: 'Productos', mobileLabel: 'Productos', icon: Package, end: false },
  {
    to: '/admin/colecciones',
    label: 'Colecciones',
    mobileLabel: 'Colecciones',
    icon: FolderKanban,
    end: false,
  },
  {
    to: '/admin/finanzas',
    label: 'Finanzas / ERP',
    mobileLabel: 'Finanzas',
    icon: Landmark,
    end: false,
  },
  { to: '/admin/config', label: 'Config', mobileLabel: 'Config', icon: Settings, end: false },
] as const;

export function AdminLayout() {
  const { user, signOut, lockApp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  useAdminIdleTimeout();

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncState, setSyncState] = useState<SyncStatusState>(() =>
    readSyncStatus()
  );
  const [showErrorMenu, setShowErrorMenu] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(LOCK_BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const appLockEnabled = hasAppLockConfigured();

  const runOutboxSync = useCallback(async () => {
    try {
      const { flushSyncQueue } = await import(
        '../../features/finanzas/offline/syncEngine'
      );
      await flushSyncQueue();
      requestManualSync();
    } catch {
      // Silencioso si no hay red
    }
  }, []);

  const handleRetryFailed = useCallback(async () => {
    try {
      const { retryFailedSyncItems } = await import(
        '../../features/finanzas/offline/syncEngine'
      );
      await retryFailedSyncItems();
      requestManualSync();
      setShowErrorMenu(false);
    } catch {
      // Silencioso
    }
  }, []);

  const handleDiscardFailed = useCallback(async () => {
    try {
      const { discardFailedSyncItems } = await import(
        '../../features/finanzas/offline/syncEngine'
      );
      await discardFailedSyncItems();
      requestManualSync();
      setShowErrorMenu(false);
    } catch {
      // Silencioso
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (readSyncStatus().pendingCount > 0) {
        void runOutboxSync();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleSyncUpdate = (event: Event) => {
      const custom = event as CustomEvent<SyncStatusState>;
      if (custom.detail) {
        setSyncState(custom.detail);
      } else {
        setSyncState(readSyncStatus());
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener(SYNC_STATUS_EVENT, handleSyncUpdate);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener(SYNC_STATUS_EVENT, handleSyncUpdate);
    };
  }, [runOutboxSync]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/admin/login', { replace: true });
  };

  const hasPending = syncState.pendingCount > 0;
  const hasFailed = syncState.failedCount > 0 || Boolean(syncState.lastError);
  const isAmberState = !isOnline || hasPending;
  const syncLabel = !isOnline
    ? `Sin conexión (${syncState.pendingCount} ${
        syncState.pendingCount === 1 ? 'cambio pendiente' : 'cambios pendientes'
      })`
    : syncState.syncing
      ? 'Sincronizando...'
      : hasPending
        ? `${syncState.pendingCount} ${
            syncState.pendingCount === 1 ? 'pendiente' : 'pendientes'
          }`
        : 'Sincronizado';

  return (
    <div className="relative z-10 min-h-screen bg-transparent text-text-primary flex flex-col md:flex-row">
      {/* Sidebar compacto en desktop */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:shrink-0 border-r border-[#262626]/90 bg-[#141414]/88 backdrop-blur-md">
        <div className="h-14 px-5 border-b border-border-subtle flex items-center justify-between">
          <span className="font-display font-extrabold text-sm tracking-widest uppercase text-accent-sand">
            OVERLOCK ADMIN
          </span>
        </div>

        <nav
          aria-label="Navegación administrativa"
          className="flex-1 p-3 space-y-1"
        >
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-display font-bold uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'bg-accent-sand text-accent-ink'
                      : 'text-text-secondary hover:text-text-primary hover:bg-bg-elevated'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border-subtle space-y-2 text-xs">
          {user?.email && (
            <p className="px-2 text-[11px] text-text-secondary truncate">
              {user.email}
            </p>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-text-secondary hover:text-status-agotado-text hover:bg-bg-elevated transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Contenedor principal */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Header superior */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-border-subtle bg-bg-primary/90 backdrop-blur-md flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="md:hidden font-display font-extrabold text-sm tracking-widest uppercase text-accent-sand truncate">
              OVERLOCK
            </span>
            {isMockMode && (
              <span className="px-2 py-0.5 rounded-md bg-accent-sand/15 border border-accent-sand/30 text-[10px] font-display font-bold uppercase tracking-wider text-accent-sand">
                Preview Local
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Badge discreto de errores de sincronización */}
            {hasFailed && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowErrorMenu((prev) => !prev)}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl bg-status-agotado-bg border border-status-agotado/50 text-[10px] font-display font-bold uppercase tracking-wider text-status-agotado-text"
                  title={syncState.lastError ?? 'Error de sincronización'}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {syncState.failedCount > 0
                      ? `${syncState.failedCount} error`
                      : 'Error sync'}
                  </span>
                </button>

                {showErrorMenu && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-bg-surface border border-status-agotado/50 p-3.5 shadow-2xl z-50 space-y-2.5">
                    <p className="text-[11px] font-display font-bold uppercase tracking-wider text-status-agotado-text">
                      Error en cola de sincronización
                    </p>
                    <p className="text-xs text-text-secondary break-words">
                      {syncState.lastError ||
                        'Hay operaciones que no pudieron sincronizarse.'}
                    </p>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleDiscardFailed()}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-subtle text-[10px] font-display font-bold uppercase text-text-secondary hover:text-status-agotado-text"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Descartar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRetryFailed()}
                        disabled={!isOnline}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent-sand text-accent-ink text-[10px] font-display font-extrabold uppercase disabled:opacity-40"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Reintentar</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Indicador discreto de sincronización offline */}
            <div className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-xl bg-bg-surface border border-border-subtle text-[11px]">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isAmberState
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-status-inmediata-text'
                }`}
              />
              <span className="text-text-secondary font-medium truncate max-w-[165px] sm:max-w-none tabular-nums-data">
                {syncLabel}
              </span>
              {(hasPending || !isOnline) && (
                <button
                  type="button"
                  onClick={() => void runOutboxSync()}
                  disabled={!isOnline || syncState.syncing}
                  title="Sincronizar ahora"
                  aria-label="Sincronizar ahora"
                  className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-accent-sand/15 border border-accent-sand/35 text-[10px] font-display font-bold uppercase tracking-wider text-accent-sand hover:bg-accent-sand hover:text-accent-ink disabled:opacity-40 transition-colors"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${syncState.syncing ? 'animate-spin' : ''}`}
                  />
                  <span className="hidden sm:inline">Sincronizar ahora</span>
                </button>
              )}
            </div>

            {/* Botón rápido Bloquear ahora */}
            {appLockEnabled && (
              <button
                type="button"
                onClick={lockApp}
                title="Bloquear ahora"
                aria-label="Bloquear ahora"
                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-xl bg-bg-surface border border-border-subtle text-xs font-medium text-text-secondary hover:text-accent-sand hover:border-accent-sand/40 transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Bloquear</span>
              </button>
            )}

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-xs font-medium text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 transition-all duration-200"
            >
              <span className="hidden sm:inline">Ver tienda</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Cerrar sesión"
              className="md:hidden inline-flex items-center justify-center min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-text-secondary hover:text-status-agotado-text transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {!appLockEnabled &&
            !bannerDismissed &&
            location.pathname !== '/admin/config' && (
              <div className="mb-4 p-3 rounded-2xl bg-[#141414] border border-accent-sand/30 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-accent-sand shrink-0" />
                  <p className="text-text-secondary truncate">
                    Configura tu <strong className="text-text-primary">PIN o Huella</strong> para bloquear la app sin perder acceso offline.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Link
                    to="/admin/config#seguridad"
                    className="px-2.5 py-1 rounded-lg bg-accent-sand text-accent-ink font-display font-extrabold text-[10px] uppercase tracking-wider"
                  >
                    Configurar
                  </Link>
                  <button
                    type="button"
                    aria-label="Ocultar aviso"
                    onClick={() => {
                      setBannerDismissed(true);
                      try {
                        window.localStorage.setItem(
                          LOCK_BANNER_DISMISSED_KEY,
                          '1'
                        );
                      } catch {
                        // Silencioso
                      }
                    }}
                    className="p-1 text-text-secondary hover:text-text-primary"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

          <m.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15, ease: IOS_EASE }}
          >
            <Outlet />
          </m.div>
        </main>
      </div>

      {/* Navegación inferior fija en móvil */}
      <nav
        aria-label="Navegación móvil administrativa"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border-subtle bg-bg-primary/95 backdrop-blur-md grid grid-cols-5"
      >
        {ADMIN_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-display font-bold uppercase tracking-wider transition-colors ${
                  isActive ? 'text-accent-sand' : 'text-text-secondary'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-0.5">{tab.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
