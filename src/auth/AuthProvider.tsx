import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import {
  bookingApi,
  bookingApiEnabled,
  clearSession,
  loadSession,
  saveSession,
  type ApiUser,
  type AuthResponse,
} from '@/lib/bookingApi';

type AuthContextType = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signInWithEmailOtp: (email: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// The rest of the site reads Supabase-style user fields (id, email, email_confirmed_at,
// user_metadata.display_name), so Booking API users are shaped the same way.
// API accounts sign in straight away, so they count as verified.
function toSiteUser(apiUser: ApiUser, issuedAt: string): User {
  return {
    id: apiUser.id,
    email: apiUser.email,
    email_confirmed_at: issuedAt,
    user_metadata: { display_name: apiUser.fullName },
    app_metadata: { provider: 'booking-api', role: apiUser.role },
    aud: 'booking-api',
    created_at: issuedAt,
  } as User;
}

function resolveRedirect() {
  if (import.meta.env.VITE_SUPABASE_REDIRECT_URL) return import.meta.env.VITE_SUPABASE_REDIRECT_URL;
  if (typeof window === 'undefined') return undefined;
  return window.location.hostname === 'localhost'
    ? 'http://localhost:5173/auth/callback'
    : 'https://coach4improvement.co.uk/auth/callback';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (bookingApiEnabled) {
      const stored = loadSession();
      if (!stored) {
        setLoading(false);
        return;
      }

      let active = true;
      setUser(toSiteUser(stored.user, new Date().toISOString()));
      // Confirm the stored token is still accepted (the account may have been removed).
      bookingApi
        .me()
        .then((me) => {
          if (active) setUser(toSiteUser(me, new Date().toISOString()));
        })
        .catch(() => {
          clearSession();
          if (active) setUser(null);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    if (!supabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setSession(data.session ?? null);
      setUser(data.session?.user ?? null);
      setLoading(false);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const startApiSession = useCallback((auth: AuthResponse) => {
    saveSession(auth);
    setUser(toSiteUser(auth.user, new Date().toISOString()));
  }, []);

  const signInWithEmailOtp = useCallback(async (email: string) => {
    if (bookingApiEnabled) {
      throw new Error('Email link sign-in is not available. Please sign in with your password.');
    }
    const redirectTo = resolveRedirect();
    if (!supabaseConfigured || !supabase) {
      throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    }
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
    });
    if (error) throw error;
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (bookingApiEnabled) {
      startApiSession(await bookingApi.login(email, password));
      return;
    }
    if (!supabaseConfigured || !supabase) {
      throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, [startApiSession]);

  const signUpWithEmail = useCallback(async (email: string, password: string, displayName?: string) => {
    if (bookingApiEnabled) {
      startApiSession(await bookingApi.register(email, password, displayName?.trim() || email));
      return;
    }
    const redirectTo = resolveRedirect();
    if (!supabaseConfigured || !supabase) {
      throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    }
    const options: { emailRedirectTo?: string; data?: { display_name: string } } = {};
    if (redirectTo) options.emailRedirectTo = redirectTo;
    if (displayName) options.data = { display_name: displayName };
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: Object.keys(options).length ? options : undefined,
    });
    if (error) throw error;
  }, [startApiSession]);

  const signOut = useCallback(async () => {
    if (bookingApiEnabled) {
      clearSession();
      setUser(null);
      return;
    }
    if (!supabaseConfigured || !supabase) return;
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({
      user,
      session,
      loading,
      signInWithEmailOtp,
      signInWithEmail,
      signUpWithEmail,
      signOut,
    }),
    [user, session, loading, signInWithEmailOtp, signInWithEmail, signUpWithEmail, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
