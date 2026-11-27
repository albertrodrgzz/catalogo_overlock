import { Clock, Lock, LogIn } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASS,
  useAuth,
} from '../../context/AuthContext';
import { isMockMode } from '../../lib/supabase';

export function AdminLoginPage() {
  const { isAuthenticated, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [logoError, setLogoError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isTimeout =
    new URLSearchParams(location.search).get('timeout') === '1';

  if (isAuthenticated) {
    const target =
      (location.state as { from?: { pathname?: string } } | null)?.from
        ?.pathname ?? '/admin';
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Ingresa tu correo y contraseña.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await signIn(email, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDemo = () => {
    setEmail(DEMO_ADMIN_EMAIL);
    setPassword(DEMO_ADMIN_PASS);
    setErrorMsg(null);
  };

  return (
    <main className="relative z-10 min-h-screen bg-transparent text-text-primary flex items-center justify-center p-4 overflow-hidden">
      <div className="relative z-10 w-full max-w-sm bg-[#141414]/88 backdrop-blur-md border border-[#262626]/90 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex flex-col items-center text-center gap-3">
          {!logoError ? (
            <img
              src="/assets/logo-vertical.webp"
              alt="OVERLOCK"
              onError={() => setLogoError(true)}
              className="h-16 w-auto object-contain select-none"
            />
          ) : (
            <span className="font-display font-extrabold text-xl tracking-widest uppercase text-accent-sand">
              OVERLOCK
            </span>
          )}

          <div className="space-y-1">
            <h1 className="font-display font-extrabold text-base uppercase tracking-wider text-text-primary">
              Panel Administrativo
            </h1>
            <p className="text-xs text-text-secondary">
              Acceso privado de gestión
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isTimeout && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl bg-accent-sand/10 border border-accent-sand/30 px-3 py-2.5 text-xs text-accent-sand"
            >
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Tu sesión se cerró automáticamente tras 15 minutos de
                inactividad.
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
            >
              Correo electrónico
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@overlock.com"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary placeholder:text-text-secondary/45 focus:outline-none focus:border-accent-sand/60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block font-display font-bold text-[11px] uppercase tracking-wider text-text-secondary"
            >
              Contraseña
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-bg-primary border border-border-subtle text-base sm:text-sm text-text-primary placeholder:text-text-secondary/45 focus:outline-none focus:border-accent-sand/60"
            />
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="text-xs text-status-agotado-text bg-status-agotado-bg border border-status-agotado/40 rounded-xl px-3 py-2"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 px-5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs inline-flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] disabled:opacity-50 transition-all duration-200"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? 'Ingresando...' : 'Iniciar sesión'}</span>
          </button>
        </form>

        {isMockMode && (
          <div className="p-3 rounded-lg bg-bg-primary border border-accent-sand/30 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 text-accent-sand font-display font-bold uppercase tracking-wider text-[10px]">
              <Lock className="w-3 h-3" />
              <span>Entorno Preview Local</span>
            </div>
            <p className="text-text-secondary leading-relaxed">
              Usuario: <code className="text-text-primary">{DEMO_ADMIN_EMAIL}</code>
              <br />
              Clave: <code className="text-text-primary">{DEMO_ADMIN_PASS}</code>
            </p>
            <button
              type="button"
              onClick={handleFillDemo}
              className="w-full py-1.5 rounded-xl bg-bg-elevated border border-border-subtle text-[11px] font-medium text-accent-sand hover:border-accent-sand/50 transition-colors"
            >
              Autocompletar credenciales demo
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
