import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LeadPilotApiClient } from '@leadpilot/api-client';
import type { AuthSession, Permission, UpdateProfileInput, UserProfile } from '@leadpilot/shared-types';

const TOKEN_STORAGE_KEY = 'leadpilot_access_token';
const REFRESH_STORAGE_KEY = 'leadpilot_refresh_token';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface AuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  api: LeadPilotApiClient;
  login: (email: string, password: string) => Promise<AuthSession>;
  signup: (payload: {
    fullName: string;
    email: string;
    password: string;
    organizationName: string;
    industryCode: string;
  }) => Promise<AuthSession>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  updateProfile: (payload: UpdateProfileInput) => Promise<UserProfile>;
  refreshSession: () => Promise<void>;
  logout: () => void;
  hasPermission: (perm: Permission) => boolean;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(token));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, tone, text }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const logout = useCallback(() => {
    const activeToken = token;
    if (activeToken) {
      fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${activeToken}` },
      }).catch(() => {});
    }
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(REFRESH_STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
    setToken(null);
    setSession(null);
  }, [token]);

  const applySession = useCallback((next: AuthSession) => {
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, next.accessToken);
      if (next.refreshToken) {
        localStorage.setItem(REFRESH_STORAGE_KEY, next.refreshToken);
      }
    } catch {
      // ignore
    }
    setToken(next.accessToken);
    setSession(next);
  }, []);

  const api = useMemo(
    () =>
      new LeadPilotApiClient({
        baseUrl: API_BASE_URL,
        getToken: () => token,
        getRefreshToken: () => {
          try {
            return localStorage.getItem(REFRESH_STORAGE_KEY);
          } catch {
            return null;
          }
        },
        onSessionRefreshed: applySession,
        onUnauthorized: logout,
      }),
    [token, applySession, logout]
  );

  useEffect(() => {
    let active = true;
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .me()
      .then((res) => {
        if (active) setSession(res);
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, api, logout]);

  const login = useCallback(
    async (email: string, password: string) => {
      const next = await api.login(email, password);
      applySession(next);
      return next;
    },
    [api, applySession]
  );

  const signup = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      organizationName: string;
      industryCode: string;
    }) => {
      const next = await api.signup(payload);
      applySession(next);
      return next;
    },
    [api, applySession]
  );

  const switchWorkspace = useCallback(
    async (workspaceId: string) => {
      const next = await api.switchWorkspace(workspaceId);
      applySession(next);
      notify(`Switched workspace to ${next.activeWorkspace.name}`, 'success');
    },
    [api, applySession, notify]
  );

  const updateProfile = useCallback(
    async (payload: UpdateProfileInput) => {
      const updatedUser = await api.updateProfile(payload);
      setSession((prev) => (prev ? { ...prev, user: updatedUser } : prev));
      return updatedUser;
    },
    [api]
  );

  const refreshSession = useCallback(async () => {
    if (!token) return;
    const me = await api.me();
    setSession(me);
  }, [api, token]);

  const hasPermission = useCallback(
    (perm: Permission) => {
      if (!session) return false;
      return session.user.isSuperAdmin || session.activeWorkspace.permissions.includes(perm);
    },
    [session]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        api,
        login,
        signup,
        switchWorkspace,
        updateProfile,
        refreshSession,
        logout,
        hasPermission,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
      {/* Accessible Toast Live Region */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur flex items-center justify-between gap-3 ${
              t.tone === 'error'
                ? 'bg-[#111111] border-white/50 text-white'
                : 'bg-[#181818] border-[#292929] text-white'
            }`}
          >
            <span>{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-xs opacity-70 hover:opacity-100 px-1.5 py-0.5 rounded"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
