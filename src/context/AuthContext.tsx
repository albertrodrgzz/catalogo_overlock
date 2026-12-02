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
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readMockUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(MOCK_AUTH_KEY);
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

  useEffect(() => {
    if (isMockMode || !supabase) {
      setUser(readMockUser());
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const sessionUser = data.session?.user;
        setUser(
          sessionUser
            ? { id: sessionUser.id, email: sessionUser.email ?? '' }
            : null
        );
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user;
      setUser(
        sessionUser
          ? { id: sessionUser.id, email: sessionUser.email ?? '' }
          : null
      );
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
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
          window.sessionStorage.setItem(
            MOCK_AUTH_KEY,
            JSON.stringify(demoUser)
          );
          if (typeof navigator === 'undefined' || navigator.onLine) {
            window.localStorage.setItem(
              'overlock_admin_last_active',
              String(Date.now())
            );
          }
        } catch {
          // Silencioso
        }
        setUser(demoUser);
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
      if (typeof navigator === 'undefined' || navigator.onLine) {
        try {
          window.localStorage.setItem(
            'overlock_admin_last_active',
            String(Date.now())
          );
        } catch {
          // Silencioso
        }
      }
      setUser({ id: data.user.id, email: data.user.email ?? normalizedEmail });
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      window.localStorage.removeItem('overlock_admin_last_active');
      window.sessionStorage.removeItem('overlock_admin_last_active');
    } catch {
      // Silencioso
    }

    if (isMockMode || !supabase) {
      try {
        window.sessionStorage.removeItem(MOCK_AUTH_KEY);
      } catch {
        // Silencioso
      }
      setUser(null);
      return;
    }

    await supabase.auth.signOut();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      signIn,
      signOut,
    }),
    [user, loading, signIn, signOut]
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
