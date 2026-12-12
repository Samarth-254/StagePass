import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { configureHttpClientAuth } from '../api/httpClient';
import { User } from '../types/user';

const AUTH_STORAGE_KEY = 'stagepass_auth';

interface StoredAuth {
  token: string;
  user: User;
}

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (token: string, user: User) => void;
  updateUser: (user: User) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredAuth(): StoredAuth | null {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (typeof parsed.token === 'string' && parsed.user && typeof parsed.user.id === 'string') {
      return { token: parsed.token, user: parsed.user };
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredAuth(auth: StoredAuth | null): void {
  try {
    if (!auth) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    }
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

interface AuthProviderProps {
  children: React.ReactNode;
  onSessionExpired?: () => void;
}

export function AuthProvider({ children, onSessionExpired }: AuthProviderProps) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => loadStoredAuth());
  const tokenRef = useRef<string | null>(auth?.token ?? null);
  const navigate = useNavigate();

  const login = useCallback((token: string, user: User) => {
    const next: StoredAuth = { token, user };
    tokenRef.current = token;
    setAuth(next);
    saveStoredAuth(next);
  }, []);

  const updateUser = useCallback((user: User) => {
    setAuth((prev) => {
      if (!prev) return prev;
      const next: StoredAuth = { token: prev.token, user };
      saveStoredAuth(next);
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    tokenRef.current = null;
    setAuth(null);
    saveStoredAuth(null);
  }, []);

  useEffect(() => {
    tokenRef.current = auth?.token ?? null;
  }, [auth]);

  useEffect(() => {
    configureHttpClientAuth(
      () => tokenRef.current,
      () => {
        if (tokenRef.current) {
          logout();
          onSessionExpired?.();
          navigate('/login', { replace: true });
        }
      },
    );
  }, [logout, navigate, onSessionExpired]);

  return (
    <AuthContext.Provider
      value={{
        user: auth?.user ?? null,
        token: auth?.token ?? null,
        isAuthenticated: Boolean(auth?.token && auth?.user),
        login,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
