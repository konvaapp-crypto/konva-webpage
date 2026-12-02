import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, registerUnauthorizedHandler, setAuthToken } from '../services/api.ts';
import type { Permission, SafeAdminProfile } from '../types/index.ts';

interface BootstrapStatus {
  needsBootstrap: boolean;
  defaultEmail: string;
  envPasscodeConfigured: boolean;
  twoFactorPreviewEnabled: boolean;
}

interface AuthContextValue {
  admin: SafeAdminProfile | null;
  sessionId: string | null;
  sessionExpiresAt: string | null;
  sessionExpiredNotice: string | null;
  permissions: Permission[];
  bootstrapStatus: BootstrapStatus | null;
  loadingBootstrap: boolean;
  initializingApp: boolean;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  hasPermission: (perm: Permission) => boolean;
  clearSessionExpiredNotice: () => void;
  refreshBootstrapStatus: () => Promise<void>;
  completeAuthenticatedSession: (payload: {
    token: string;
    sessionId: string;
    expiresAt?: string | null;
    admin: SafeAdminProfile;
    permissions: Permission[];
  }) => void;
  extendSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<SafeAdminProfile | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [initializingApp, setInitializingApp] = useState(true);

  const clearSession = useCallback((expiredMessage?: string) => {
    setAuthToken(null);
    setAdmin(null);
    setSessionId(null);
    setSessionExpiresAt(null);
    setPermissions([]);
    if (expiredMessage) {
      setSessionExpiredNotice(expiredMessage);
    }
  }, []);

  const refreshBootstrapStatus = useCallback(async () => {
    setLoadingBootstrap(true);
    try {
      const status = await apiRequest<BootstrapStatus>('/auth/bootstrap-status');
      setBootstrapStatus(status);
    } catch {
      // Keep non-blocking fallback if offline
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearSession('Your administrator session expired or was revoked. Please sign in again.');
    });

    let active = true;
    (async () => {
      try {
        const buildMode = (import.meta.env.VITE_PORTAL_MODE as string | undefined)
          ?.trim()
          .toLowerCase();
        if (buildMode === 'public') {
          return;
        }
        const runtimeRes = await fetch('/api/public/runtime-config')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (runtimeRes?.portalMode === 'public') {
          return;
        }

        const [status] = await Promise.all([
          apiRequest<BootstrapStatus>('/auth/bootstrap-status').catch(() => null),
          apiRequest<{
            token: string;
            sessionId: string;
            expiresAt: string;
            admin: SafeAdminProfile;
            permissions: Permission[];
          }>('/auth/refresh', { method: 'POST' })
            .then((refreshed) => {
              if (!active) return;
              setAuthToken(refreshed.token);
              setAdmin(refreshed.admin);
              setSessionId(refreshed.sessionId);
              setSessionExpiresAt(refreshed.expiresAt);
              setPermissions(refreshed.permissions);
            })
            .catch(() => null),
        ]);
        if (active && status) {
          setBootstrapStatus(status);
        }
      } finally {
        if (active) {
          setLoadingBootstrap(false);
          setInitializingApp(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [clearSession]);

  const completeAuthenticatedSession = useCallback(
    (payload: {
      token: string;
      sessionId: string;
      expiresAt?: string | null;
      admin: SafeAdminProfile;
      permissions: Permission[];
    }) => {
      setAuthToken(payload.token);
      setAdmin(payload.admin);
      setSessionId(payload.sessionId);
      setSessionExpiresAt(payload.expiresAt || null);
      setSessionExpiredNotice(null);
      setPermissions(payload.permissions);
    },
    []
  );

  const extendSession = useCallback(async () => {
    const res = await apiRequest<{ token: string; sessionId: string; expiresAt: string }>(
      '/auth/extend-session',
      { method: 'POST' }
    );
    setAuthToken(res.token);
    setSessionId(res.sessionId);
    setSessionExpiresAt(res.expiresAt);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore errors when clearing client state
    } finally {
      clearSession();
      void refreshBootstrapStatus();
    }
  }, [clearSession, refreshBootstrapStatus]);

  const hasPermission = useCallback(
    (perm: Permission) => permissions.includes(perm),
    [permissions]
  );

  return (
    <AuthContext.Provider
      value={{
        admin,
        sessionId,
        sessionExpiresAt,
        sessionExpiredNotice,
        permissions,
        bootstrapStatus,
        loadingBootstrap,
        initializingApp,
        isAuthenticated: Boolean(admin),
        isSuperAdmin: admin?.role === 'SUPER_ADMIN',
        hasPermission,
        clearSessionExpiredNotice: () => setSessionExpiredNotice(null),
        refreshBootstrapStatus,
        completeAuthenticatedSession,
        extendSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
