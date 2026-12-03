import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { NativeModules, Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LeadPilotApiClient } from '@leadpilot/api-client';
import type { AuthSession, Permission, UpdateProfileInput, UserProfile } from '@leadpilot/shared-types';
import { pickMobileApiBaseUrl } from './apiConfig';

const TOKEN_KEY = 'leadpilot_mobile_token';
const REFRESH_TOKEN_KEY = 'leadpilot_mobile_refresh_token';
const API_OVERRIDE_KEY = 'leadpilot_mobile_api_override';
const CACHE_PREFIX = 'leadpilot_mobile_cache_';

export function resolveApiBaseUrl(overrideUrl?: string | null): string {
  const expoConfig = Constants.expoConfig as { hostUri?: string } | null;
  const expoGoConfig = Constants.expoGoConfig as { debuggerHost?: string } | null;
  const manifest2 = Constants.manifest2 as { extra?: { expoGo?: { debuggerHost?: string }; expoClient?: { hostUri?: string } } } | null;

  return pickMobileApiBaseUrl({
    overrideUrl,
    configuredEnvUrl: process.env.EXPO_PUBLIC_API_BASE_URL,
    isDev: typeof __DEV__ === 'boolean' ? __DEV__ : false,
    expoHostCandidates: [
      expoConfig?.hostUri,
      expoGoConfig?.debuggerHost,
      manifest2?.extra?.expoGo?.debuggerHost,
      manifest2?.extra?.expoClient?.hostUri,
      Constants.linkingUri,
      NativeModules.SourceCode?.scriptURL,
    ],
    platformOs: Platform.OS,
  });
}

export const API_BASE_URL = resolveApiBaseUrl();

interface MobileAuthContextValue {
  session: AuthSession | null;
  loading: boolean;
  apiBaseUrl: string;
  setCustomApiBaseUrl: (nextUrl: string | null) => Promise<string>;
  testBackendHealth: (targetBaseUrl?: string) => Promise<{ ok: boolean; status?: string; database?: string; url: string; error?: string }>;
  api: LeadPilotApiClient;
  login: (email: string, password: string) => Promise<void>;
  signup: (payload: {
    fullName: string;
    email: string;
    password: string;
    organizationName: string;
    industryCode: string;
  }) => Promise<void>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  updateProfile: (payload: UpdateProfileInput) => Promise<UserProfile>;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (perm: Permission) => boolean;
  readWithCache: <T>(key: string, fetcher: () => Promise<T>) => Promise<{ data: T; fromCache: boolean }>;
}

const MobileAuthContext = createContext<MobileAuthContextValue | null>(null);

export function MobileAuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => resolveApiBaseUrl());

  const clearCachedKeys = useCallback(async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter((k) => k.startsWith(CACHE_PREFIX));
      if (cacheKeys.length > 0) {
        await AsyncStorage.multiRemove(cacheKeys);
      }
    } catch {
      // Ignore AsyncStorage cleanup failures
    }
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await fetch(`${apiBaseUrl}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Offline logout still revokes local token cleanly
      }
    }
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    await clearCachedKeys();
    setToken(null);
    setRefreshToken(null);
    setSession(null);
  }, [token, apiBaseUrl, clearCachedKeys]);

  const applyMobileSession = useCallback(async (next: AuthSession) => {
    await AsyncStorage.setItem(TOKEN_KEY, next.accessToken);
    if (next.refreshToken) {
      await AsyncStorage.setItem(REFRESH_TOKEN_KEY, next.refreshToken);
      setRefreshToken(next.refreshToken);
    }
    setToken(next.accessToken);
    setSession(next);
  }, []);

  const api = useMemo(
    () =>
      new LeadPilotApiClient({
        baseUrl: apiBaseUrl,
        getToken: () => token,
        getRefreshToken: () => refreshToken,
        onSessionRefreshed: (next) => {
          void applyMobileSession(next);
        },
        onUnauthorized: () => {
          void logout();
        },
      }),
    [apiBaseUrl, token, refreshToken, applyMobileSession, logout]
  );

  const setCustomApiBaseUrl = useCallback(async (nextUrl: string | null) => {
    const cleaned = nextUrl?.trim().replace(/\/$/, '') || null;
    if (cleaned) {
      await AsyncStorage.setItem(API_OVERRIDE_KEY, cleaned);
    } else {
      await AsyncStorage.removeItem(API_OVERRIDE_KEY);
    }
    const resolved = resolveApiBaseUrl(cleaned);
    setApiBaseUrl(resolved);
    return resolved;
  }, []);

  const testBackendHealth = useCallback(
    async (targetBaseUrl?: string) => {
      const url = (targetBaseUrl?.trim() || apiBaseUrl).replace(/\/$/, '');
      try {
        const res = await fetch(`${url}/health`);
        const json = (await res.json()) as { status?: string; database?: string; message?: string };
        if (!res.ok) {
          return { ok: false, url, error: json.message ?? `HTTP ${res.status}` };
        }
        return { ok: true, status: json.status, database: json.database, url };
      } catch (err) {
        return {
          ok: false,
          url,
          error: err instanceof Error ? err.message : 'Unable to reach backend',
        };
      }
    },
    [apiBaseUrl]
  );

  useEffect(() => {
    (async () => {
      let effectiveUrl = resolveApiBaseUrl();
      try {
        const override = await AsyncStorage.getItem(API_OVERRIDE_KEY);
        if (override) {
          effectiveUrl = resolveApiBaseUrl(override);
          setApiBaseUrl(effectiveUrl);
        }
        const stored = await AsyncStorage.getItem(TOKEN_KEY);
        const storedRefresh = await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
        if (storedRefresh) setRefreshToken(storedRefresh);
        if (stored) {
          setToken(stored);
          const client = new LeadPilotApiClient({
            baseUrl: effectiveUrl,
            getToken: () => stored,
            getRefreshToken: () => storedRefresh,
            onSessionRefreshed: (next) => {
              void applyMobileSession(next);
            },
          });
          const me = await client.me();
          setSession(me);
        }
      } catch {
        await AsyncStorage.removeItem(TOKEN_KEY);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const next = await api.login(email, password);
      await clearCachedKeys();
      await applyMobileSession(next);
    },
    [api, clearCachedKeys, applyMobileSession]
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
      await clearCachedKeys();
      await applyMobileSession(next);
    },
    [api, clearCachedKeys, applyMobileSession]
  );

  const switchWorkspace = useCallback(
    async (workspaceId: string) => {
      const next = await api.switchWorkspace(workspaceId);
      await clearCachedKeys();
      await applyMobileSession(next);
    },
    [api, clearCachedKeys, applyMobileSession]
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
    const me = await api.me();
    setSession(me);
  }, [api]);

  const hasPermission = useCallback(
    (perm: Permission) => {
      if (!session) return false;
      return session.user.isSuperAdmin || session.activeWorkspace.permissions.includes(perm);
    },
    [session]
  );

  const readWithCache = useCallback(async <T,>(key: string, fetcher: () => Promise<T>) => {
    const cacheKey = `${CACHE_PREFIX}${key}`;
    try {
      const fresh = await fetcher();
      await AsyncStorage.setItem(cacheKey, JSON.stringify(fresh));
      return { data: fresh, fromCache: false };
    } catch (err) {
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) {
        return { data: JSON.parse(cached) as T, fromCache: true };
      }
      throw err;
    }
  }, []);

  return (
    <MobileAuthContext.Provider
      value={{
        session,
        loading,
        apiBaseUrl,
        setCustomApiBaseUrl,
        testBackendHealth,
        api,
        login,
        signup,
        switchWorkspace,
        updateProfile,
        refreshSession,
        logout,
        hasPermission,
        readWithCache,
      }}
    >
      {children}
    </MobileAuthContext.Provider>
  );
}

export function useMobileAuth() {
  const ctx = useContext(MobileAuthContext);
  if (!ctx) throw new Error('useMobileAuth must be used inside MobileAuthProvider');
  return ctx;
}
