import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { isMockMode, supabase } from '../lib/supabase';

const MOCK_AUTH_KEY = 'overlock_mock_admin_session_v1';
const OFFLINE_ADMIN_AUTH_KEY = 'overlock_admin_offline_auth';
const TAB_UNLOCKED_KEY = 'overlock_admin_tab_unlocked_v1';
const PIN_KEY = 'overlock_admin_pin_v1';
const BIOMETRIC_KEY = 'overlock_admin_biometric_v1';
const LAST_ACTIVE_KEY = 'overlock_admin_last_active';
const LOCK_TIMEOUT_MS = 15 * 60 * 1000;
const SESSION_CHECK_TIMEOUT_MS = 2500;

export const DEMO_ADMIN_EMAIL = 'admin@overlock.local';
export const DEMO_ADMIN_PASS = 'demo1234';

export interface AuthUser {
  id: string;
  email: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  isLocked: boolean;
  lockApp: () => void;
  unlockApp: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function hasQuickLockConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.localStorage.getItem(PIN_KEY) ||
        window.localStorage.getItem(BIOMETRIC_KEY)
    );
  } catch {
    return false;
  }
}

function shouldStartLocked(): boolean {
  if (typeof window === 'undefined') return false;
  if (!hasQuickLockConfigured()) return false;
  try {
    if (window.sessionStorage.getItem(TAB_UNLOCKED_KEY) !== '1') {
      return true;
    }
    const rawLastActive = window.localStorage.getItem(LAST_ACTIVE_KEY);
    if (!rawLastActive) return false;
    const lastActive = Number(rawLastActive);
    return (
      Number.isFinite(lastActive) && Date.now() - lastActive >= LOCK_TIMEOUT_MS
    );
  } catch {
    return true;
  }
}

function markTabUnlocked(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(TAB_UNLOCKED_KEY, '1');
    window.localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
  } catch {
    // Silencioso
  }
}

function clearTabUnlocked(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(TAB_UNLOCKED_KEY);
  } catch {
    // Silencioso
  }
}

function readOfflineAdminAuth(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OFFLINE_ADMIN_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed?.id) return null;
    return { id: parsed.id, email: parsed.email ?? '' };
  } catch {
    return null;
  }
}

function saveOfflineAdminAuth(adminUser: AuthUser): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      OFFLINE_ADMIN_AUTH_KEY,
      JSON.stringify({
        id: adminUser.id,
        email: adminUser.email,
        savedAt: Date.now(),
      })
    );
  } catch {
    // Silencioso
  }
}

function clearOfflineAdminAuth(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(OFFLINE_ADMIN_AUTH_KEY);
  } catch {
    // Silencioso
  }
}

function readMockUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(MOCK_AUTH_KEY) ??
      window.sessionStorage.getItem(MOCK_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    return parsed?.email ? parsed : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState<boolean>(() => shouldStartLocked());

  useEffect(() => {
    if (isMockMode || !supabase) {
      const mockUser = readMockUser();
      if (mockUser) {
        saveOfflineAdminAuth(mockUser);
      }
      setUser(mockUser);
      setIsLocked(mockUser ? shouldStartLocked() : false);
      setLoading(false);
      return;
    }

    let mounted = true;
    const cachedOfflineUser = readOfflineAdminAuth();
    const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;

    if (offlineNow && cachedOfflineUser) {
      setUser(cachedOfflineUser);
      setIsLocked(shouldStartLocked());
      setLoading(false);
    }

    const sessionPromise = supabase.auth.getSession();
    const timeoutPromise = new Promise<'timeout'>((resolve) => {
      window.setTimeout(() => resolve('timeout'), SESSION_CHECK_TIMEOUT_MS);
    });

    Promise.race([sessionPromise, timeoutPromise])
      .then((result) => {
        if (!mounted) return;
        if (result === 'timeout') {
          if (cachedOfflineUser) {
            setUser(cachedOfflineUser);
            setIsLocked(shouldStartLocked());
          }
          return;
        }
        const sessionUser = result.data.session?.user;
        if (sessionUser) {
          const authUser: AuthUser = {
            id: sessionUser.id,
            email: sessionUser.email ?? '',
          };
          saveOfflineAdminAuth(authUser);
          setUser(authUser);
          setIsLocked(shouldStartLocked());
        } else if (offlineNow && cachedOfflineUser) {
          setUser(cachedOfflineUser);
          setIsLocked(shouldStartLocked());
        } else {
          clearOfflineAdminAuth();
          setUser(null);
          setIsLocked(false);
        }
      })
      .catch(() => {
        if (!mounted) return;
        if (cachedOfflineUser) {
          setUser(cachedOfflineUser);
          setIsLocked(shouldStartLocked());
        } else {
          setUser(null);
          setIsLocked(false);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user;
      if (sessionUser) {
        const authUser: AuthUser = {
          id: sessionUser.id,
          email: sessionUser.email ?? '',
        };
        saveOfflineAdminAuth(authUser);
        setUser(authUser);
      } else if (
        event === 'SIGNED_OUT' &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        clearOfflineAdminAuth();
        setUser(null);
        setIsLocked(false);
        clearTabUnlocked();
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const lockApp = useCallback(() => {
    clearTabUnlocked();
    setIsLocked(true);
  }, []);

  const unlockApp = useCallback(() => {
    markTabUnlocked();
    setIsLocked(false);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();

    if (isMockMode || !supabase) {
      if (
        normalizedEmail === DEMO_ADMIN_EMAIL &&
        password === DEMO_ADMIN_PASS
      ) {
        const demoUser: AuthUser = {
          id: 'mock-admin-1',
          email: DEMO_ADMIN_EMAIL,
        };
        try {
          window.localStorage.setItem(MOCK_AUTH_KEY, JSON.stringify(demoUser));
          saveOfflineAdminAuth(demoUser);
          markTabUnlocked();
        } catch {
          // Silencioso
        }
        setUser(demoUser);
        setIsLocked(false);
        return;
      }
      throw new Error('Credenciales inválidas para el modo preview local.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) {
      throw new Error('Correo o contraseña incorrectos.');
    }

    if (data.user) {
      const authUser: AuthUser = {
        id: data.user.id,
        email: data.user.email ?? normalizedEmail,
      };
      saveOfflineAdminAuth(authUser);
      markTabUnlocked();
      setUser(authUser);
      setIsLocked(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    clearTabUnlocked();
    clearOfflineAdminAuth();
    try {
      window.localStorage.removeItem(LAST_ACTIVE_KEY);
      window.sessionStorage.removeItem(LAST_ACTIVE_KEY);
    } catch {
      // Silencioso
    }

    if (isMockMode || !supabase) {
      try {
        window.localStorage.removeItem(MOCK_AUTH_KEY);
        window.sessionStorage.removeItem(MOCK_AUTH_KEY);
      } catch {
        // Silencioso
      }
      setUser(null);
      setIsLocked(false);
      return;
    }

    await supabase.auth.signOut();
    setUser(null);
    setIsLocked(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      isLocked,
      lockApp,
      unlockApp,
      signIn,
      signOut,
    }),
    [user, loading, isLocked, lockApp, unlockApp, signIn, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
