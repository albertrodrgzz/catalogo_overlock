import { m } from 'framer-motion';
import {
  BarChart3,
  ExternalLink,
  FolderKanban,
  LogOut,
  Package,
  Settings,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAdminIdleTimeout } from '../../hooks/useAdminIdleTimeout';
import { isMockMode } from '../../lib/supabase';
import { IOS_EASE } from '../../utils/motion';

const ADMIN_TABS = [
  { to: '/admin', label: 'Resumen', icon: BarChart3, end: true },
  { to: '/admin/productos', label: 'Productos', icon: Package, end: false },
  {
    to: '/admin/colecciones',
    label: 'Colecciones',
    icon: FolderKanban,
    end: false,
  },
  { to: '/admin/config', label: 'Config', icon: Settings, end: false },
] as const;

export function AdminLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  useAdminIdleTimeout();

  const handleSignOut = async () => {
    await signOut();
    navigate('/admin/login', { replace: true });
  };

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
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-bg-surface border border-border-subtle text-xs font-medium text-text-secondary hover:text-text-primary hover:border-[#D8C7B2]/40 transition-all duration-200"
            >
              <span>Ver tienda</span>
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
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border-subtle bg-bg-primary/95 backdrop-blur-md grid grid-cols-4"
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
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
