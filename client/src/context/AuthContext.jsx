import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, appUrl } from '../lib/supabase';
import { apiFetch, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Exchange the Supabase session for the app's own API token + profile row.
  const syncAppSession = useCallback(async (session) => {
    if (!session?.access_token) {
      setToken(null);
      setUser(null);
      return null;
    }
    const meta = session.user?.user_metadata || {};
    const data = await apiFetch('/api/auth/supabase', {
      method: 'POST',
      body: JSON.stringify({
        accessToken: session.access_token,
        name: meta.full_name || meta.name || '',
        campus: meta.campus || '',
      }),
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session) {
          await syncAppSession(data.session);
        }
      } catch (err) {
        console.error('Session restore failed:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    bootstrap();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setToken(null);
        setUser(null);
        return;
      }
      if (session) {
        syncAppSession(session).catch((err) => console.error('Session sync failed:', err));
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [syncAppSession]);

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: appUrl('/dashboard') },
    });
    if (error) throw new Error(error.message);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    const data = await apiFetch('/api/auth/me');
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        signInWithGoogle,
        logout,
        refreshUser,
        refreshFromSupabase: async () => {
          const { data } = await supabase.auth.getSession();
          return syncAppSession(data?.session);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
