import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { setSessionPersistence, supabase } from '@/integrations/supabase/client';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, category: string, destination?: '/dashboard' | '/subscription') => Promise<{ error: AuthError | null; session: Session | null }>;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<{ error: AuthError | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: AuthError | null }>;
  updatePassword: (password: string) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const getSessionId = (session: Session | null) => {
  if (!session) return null;
  try {
    const payload = session.access_token.split('.')[1];
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(window.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    return typeof claims.session_id === 'string' ? claims.session_id : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const signInRequestInProgress = useRef(false);
  const signOutInProgress = useRef(false);
  const activeSessionIdRef = useRef<string | null>(null);

  const updateActiveSessionId = (sessionId: string | null) => {
    activeSessionIdRef.current = sessionId;
    setActiveSessionId(sessionId);
  };

  const secureAppSession = async (nextSession: Session, replace: boolean) => {
    const sessionId = getSessionId(nextSession);
    if (!sessionId) return { sessionId: null, error: new Error('This sign-in did not include a valid session identifier.') };

    const { data, error } = await supabase.rpc('claim_active_app_session', { p_replace: replace });
    if (error) return { sessionId, error };
    if (data !== true) return { sessionId, error: new Error('This account is active in a newer app session.') };

    updateActiveSessionId(sessionId);
    return { sessionId, error: null };
  };

  const failClosedSignOut = async () => {
    updateActiveSessionId(null);
    await supabase.auth.signOut({ scope: 'local' });
    setSession(null);
    setUser(null);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    let receivedAuthEvent = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      receivedAuthEvent = true;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (!nextSession) {
        updateActiveSessionId(null);
        setLoading(false);
        return;
      }

      // Explicit sign-in and signup calls claim the slot after the auth promise
      // returns. Avoid doing Supabase work inside the auth callback itself.
      if (event === 'SIGNED_IN' && signInRequestInProgress.current) {
        updateActiveSessionId(null);
        setLoading(true);
        return;
      }

      const currentSessionId = getSessionId(nextSession);
      if (event === 'TOKEN_REFRESHED' && currentSessionId && currentSessionId === activeSessionIdRef.current) {
        setLoading(false);
        return;
      }

      setLoading(true);
      window.setTimeout(() => {
        void secureAppSession(nextSession, event === 'SIGNED_IN').then(async ({ error }) => {
          if (!active) return;
          if (error) {
            await failClosedSignOut();
            toast.info(error.message.includes('newer app session')
              ? 'This account was signed in elsewhere. This app session has ended.'
              : "We couldn't verify your app session, so we've signed you out. Please sign in again.");
            return;
          }
          setLoading(false);
        }).catch(async () => {
          if (!active) return;
          await failClosedSignOut();
          toast.info("We couldn't verify your app session, so we've signed you out. Please sign in again.");
        });
      }, 0);
    });

    supabase.auth.getSession()
      .then(async ({ data: { session: restoredSession }, error }) => {
        if (!active || receivedAuthEvent) return;
        if (error) throw error;
        setSession(restoredSession);
        setUser(restoredSession?.user ?? null);
        if (!restoredSession) {
          setLoading(false);
          return;
        }

        const { error: sessionError } = await secureAppSession(restoredSession, false);
        if (!active) return;
        if (sessionError) {
          await failClosedSignOut();
          toast.info(sessionError.message.includes('newer app session')
            ? 'This account was signed in elsewhere. This app session has ended.'
            : "We couldn't verify your app session, so we've signed you out. Please sign in again.");
          return;
        }
        setLoading(false);
      })
      .catch(async () => {
        if (!active || receivedAuthEvent) return;
        await failClosedSignOut();
        toast.error('Could not restore your session. Please sign in again.');
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Realtime delivers takeovers quickly. A periodic RPC also catches a missed
  // event or a connection that dropped while this app was in the background.
  useEffect(() => {
    if (!user || !activeSessionId || loading) return;
    let ended = false;
    const endThisSession = async () => {
      if (ended || signOutInProgress.current) return;
      ended = true;
      await supabase.auth.signOut({ scope: 'local' });
      toast.info('This account was signed in on another device. This app session has ended.');
      navigate({ to: '/' });
    };

    const channel = supabase
      .channel(`active-app-session:${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'active_app_sessions',
        filter: `user_id=eq.${user.id}`,
      }, payload => {
        if (payload.eventType === 'DELETE' || payload.new.session_id !== activeSessionId) {
          void endThisSession();
        }
      })
      .subscribe();

    const interval = window.setInterval(() => {
      void supabase.rpc('claim_active_app_session', { p_replace: false })
        .then(({ data, error }) => {
          if (!error && data !== true) void endThisSession();
        })
        .catch(() => {
          // Temporary network failures are retried on the next interval.
        });
    }, 30_000);

    return () => {
      ended = true;
      window.clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [user?.id, activeSessionId, loading, navigate]);

  const signUp = async (email: string, password: string, fullName: string, category: string, destination: '/dashboard' | '/subscription' = '/dashboard') => {
    signInRequestInProgress.current = true;
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth?redirect=${encodeURIComponent(destination)}`,
          data: {
            full_name: fullName,
            category,
            onboarding_completed: false,
            signup_choice: destination === '/subscription' ? 'paid' : 'trial',
          }
        }
      });
      if (error || !data.session) return { error, session: data.session };

      const { error: sessionError } = await secureAppSession(data.session, true);
      if (sessionError) {
        await failClosedSignOut();
        return { error: new AuthError(`Could not secure this sign-in: ${sessionError.message}`), session: null };
      }
      setLoading(false);
      return { error: null, session: data.session };
    } finally {
      signInRequestInProgress.current = false;
    }
  };

  const signIn = async (email: string, password: string, rememberMe = false) => {
    signInRequestInProgress.current = true;
    try {
      setSessionPersistence(rememberMe);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.session) return { error };

      const { error: sessionError } = await secureAppSession(data.session, true);
      if (sessionError) {
        await failClosedSignOut();
        return { error: new AuthError(`Could not secure this sign-in: ${sessionError.message}`) };
      }
      setLoading(false);
      return { error: null };
    } finally {
      signInRequestInProgress.current = false;
    }
  };

  const sendPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error };
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error };
  };

  const signOut = async () => {
    signOutInProgress.current = true;
    const { error: releaseError } = await supabase.rpc('release_active_app_session');
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    updateActiveSessionId(null);
    setSession(null);
    setUser(null);
    setLoading(false);
    signOutInProgress.current = false;

    if (error) {
      toast.error('Signed out on this device, but the server could not confirm session cleanup.');
    } else if (releaseError) {
      toast.error('Signed out on this device, but the app session could not be cleared on the server.');
    } else {
      toast.info('Signed out successfully');
    }
    navigate({ to: '/' });
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, sendPasswordReset, updatePassword, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
