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

export function useAdminIdleTimeout(): void {
  const { signOut, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const isLoggingOutRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const lastWriteRef = useRef<number>(0);

  const performTimeoutLogout = useCallback(async () => {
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
        window.sessionStorage.removeItem('overlock_mock_admin_session_v1');
      } catch {
        // Silencioso
      }
      navigate('/admin/login?timeout=1', { replace: true });
    }
  }, [signOut, navigate]);

  const checkInactivity = useCallback((): boolean => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return false;
    }
    try {
      const raw = window.localStorage.getItem(ADMIN_LAST_ACTIVE_KEY);
      if (!raw) return false;
      const lastActive = Number(raw);
      if (Number.isFinite(lastActive) && Date.now() - lastActive >= INACTIVITY_LIMIT) {
        void performTimeoutLogout();
        return true;
      }
    } catch {
      // Silencioso
    }
    return false;
  }, [performTimeoutLogout]);

  const scheduleTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return;
      }
      if (!checkInactivity()) {
        void performTimeoutLogout();
      }
    }, INACTIVITY_LIMIT);
  }, [checkInactivity, performTimeoutLogout]);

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
    if (!isAuthenticated) return;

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
  }, [isAuthenticated, checkInactivity, recordActivity, scheduleTimer]);
}
