import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const INACTIVITY_LIMIT = 15 * 60 * 1000;
export const ADMIN_LAST_ACTIVE_KEY = 'overlock_admin_last_active';

const ACTIVITY_EVENTS = [
  'mousedown',
  'mousemove',
  'keydown',
  'scroll',
  'touchstart',
  'click',
] as const;

function hasQuickLockConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.localStorage.getItem('overlock_admin_pin_v1') ||
        window.localStorage.getItem('overlock_admin_biometric_v1')
    );
  } catch {
    return false;
  }
}

export function useAdminIdleTimeout(): void {
  const { signOut, lockApp, isAuthenticated, isLocked } = useAuth();
  const navigate = useNavigate();
  const isLoggingOutRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const lastWriteRef = useRef<number>(0);

  const performTimeoutAction = useCallback(async () => {
    // Si tiene PIN o Huella configurados, bloquea localmente sin destruir la sesión offline
    if (hasQuickLockConfigured()) {
      lockApp();
      return;
    }

    // Sin bloqueo rápido configurado: solo cierra sesión si hay conexión activa
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;

    try {
      await signOut();
    } finally {
      try {
        window.localStorage.removeItem(ADMIN_LAST_ACTIVE_KEY);
        window.sessionStorage.removeItem(ADMIN_LAST_ACTIVE_KEY);
        window.localStorage.removeItem('overlock_mock_admin_session_v1');
        window.sessionStorage.removeItem('overlock_mock_admin_session_v1');
      } catch {
        // Silencioso
      }
      navigate('/admin/login?timeout=1', { replace: true });
    }
  }, [lockApp, signOut, navigate]);

  const checkInactivity = useCallback((): boolean => {
    const quickLock = hasQuickLockConfigured();
    if (!quickLock && typeof navigator !== 'undefined' && !navigator.onLine) {
      return false;
    }
    try {
      const raw = window.localStorage.getItem(ADMIN_LAST_ACTIVE_KEY);
      if (!raw) return false;
      const lastActive = Number(raw);
      if (Number.isFinite(lastActive) && Date.now() - lastActive >= INACTIVITY_LIMIT) {
        void performTimeoutAction();
        return true;
      }
    } catch {
      // Silencioso
    }
    return false;
  }, [performTimeoutAction]);

  const scheduleTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      if (!checkInactivity()) {
        void performTimeoutAction();
      }
    }, INACTIVITY_LIMIT);
  }, [checkInactivity, performTimeoutAction]);

  const recordActivity = useCallback(
    (force = false) => {
      const now = Date.now();
      if (!force && now - lastWriteRef.current < 4000) {
        return;
      }
      lastWriteRef.current = now;
      if (typeof navigator === 'undefined' || navigator.onLine) {
        try {
          window.localStorage.setItem(ADMIN_LAST_ACTIVE_KEY, String(now));
        } catch {
          // Silencioso
        }
      }
      scheduleTimer();
    },
    [scheduleTimer]
  );

  useEffect(() => {
    if (!isAuthenticated || isLocked) return;

    if (checkInactivity()) return;
    recordActivity(true);

    const handleActivity = () => {
      recordActivity(false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!checkInactivity()) {
          scheduleTimer();
        }
      }
    };

    for (const evt of ACTIVITY_EVENTS) {
      window.addEventListener(evt, handleActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      for (const evt of ACTIVITY_EVENTS) {
        window.removeEventListener(evt, handleActivity);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, isLocked, checkInactivity, recordActivity, scheduleTimer]);
}
