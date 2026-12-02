import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useAuth } from './AuthContext.tsx';
import { apiRequest, getAuthToken } from '../services/api.ts';
import type { AdminNotification } from '../types/index.ts';

export type NotificationStreamStatus = 'connecting' | 'live' | 'reconnecting' | 'unavailable';

interface NotificationContextValue {
  notifications: AdminNotification[];
  unreadCount: number;
  highSeverityUnreadCount: number;
  connectionState: NotificationStreamStatus;
  dataSource?: DataSourceStatus;
  loading: boolean;
  error: string | null;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  refresh: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

function mergeNotificationsSorted(
  current: AdminNotification[],
  incoming: AdminNotification
): AdminNotification[] {
  const withoutDup = current.filter((item) => item.id !== incoming.id);
  return [incoming, ...withoutDup].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function AdminNotificationsProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, hasPermission } = useAuth();
  const canReadNotifications = isAuthenticated && hasPermission('notifications:read');

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [connectionState, setConnectionState] = useState<NotificationStreamStatus>('connecting');
  const [dataSource, setDataSource] = useState<DataSourceStatus | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const retryCountRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!canReadNotifications) {
      setNotifications([]);
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{
        notifications: AdminNotification[];
        dataSource?: DataSourceStatus;
      }>('/notifications');
      setNotifications(res.notifications);
      setDataSource(res.dataSource);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch system alerts.');
    } finally {
      setLoading(false);
    }
  }, [canReadNotifications]);

  useEffect(() => {
    if (!canReadNotifications) {
      setNotifications([]);
      setLoading(false);
      setConnectionState('unavailable');
      return undefined;
    }

    let cancelled = false;
    let abortController: AbortController | null = null;
    let reconnectTimer: number | null = null;

    const handleSseEvent = (eventName: string, rawData: string) => {
      if (!rawData) return;
      try {
        const parsed = JSON.parse(rawData) as Record<string, unknown>;
        if (eventName === 'init' && Array.isArray(parsed.notifications)) {
          setNotifications(parsed.notifications as AdminNotification[]);
          setLoading(false);
          setError(null);
        } else if (eventName === 'notification:created' && parsed.notification) {
          const item = parsed.notification as AdminNotification;
          setNotifications((prev) => mergeNotificationsSorted(prev, item));
        } else if (eventName === 'notification:updated' && typeof parsed.id === 'string') {
          const targetId = parsed.id;
          const isRead = Boolean(parsed.read);
          setNotifications((prev) =>
            prev.map((item) => (item.id === targetId ? { ...item, read: isRead } : item))
          );
        } else if (eventName === 'notification:read_all') {
          setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
        }
      } catch {
        // Ignore malformed event payloads
      }
    };

    const connectStream = async () => {
      const token = getAuthToken();
      if (!token || cancelled) return;

      abortController = new AbortController();
      setConnectionState(retryCountRef.current > 0 ? 'reconnecting' : 'connecting');

      try {
        const response = await fetch('/api/notifications/stream', {
          method: 'GET',
          credentials: 'same-origin',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
            'X-Requested-With': 'KONVA-Admin-Portal',
          },
          signal: abortController.signal,
        });

        if (response.status === 401 || response.status === 403) {
          setConnectionState('unavailable');
          setLoading(false);
          return;
        }

        if (!response.ok || !response.body) {
          throw new Error(`Alert stream failed (${response.status})`);
        }

        retryCountRef.current = 0;
        setConnectionState('live');
        setError(null);

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() || '';

          for (const frame of frames) {
            if (!frame.trim() || frame.startsWith(':')) continue;
            let eventName = 'message';
            const dataLines: string[] = [];
            for (const line of frame.split(/\r?\n/)) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }
            if (dataLines.length > 0) {
              handleSseEvent(eventName, dataLines.join('\n'));
            }
          }
        }
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        setError(err instanceof Error ? err.message : 'Alert stream disconnected.');
      }

      if (!cancelled) {
        setConnectionState('reconnecting');
        const delayMs = Math.min(15_000, 1500 * Math.pow(2, retryCountRef.current));
        retryCountRef.current = Math.min(retryCountRef.current + 1, 5);
        reconnectTimer = window.setTimeout(() => {
          void connectStream();
        }, delayMs);
      }
    };

    void refresh();
    void connectStream();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      abortController?.abort();
    };
  }, [canReadNotifications, refresh]);

  const markRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
    try {
      await apiRequest(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
    } catch (err) {
      await refresh();
      throw err;
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
    } catch (err) {
      await refresh();
      throw err;
    }
  }, [refresh]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

  const highSeverityUnreadCount = useMemo(
    () => notifications.filter((item) => !item.read && item.severity === 'HIGH').length,
    [notifications]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications,
      unreadCount,
      highSeverityUnreadCount,
      connectionState,
      dataSource,
      loading,
      error,
      markRead,
      markAllRead,
      refresh,
    }),
    [
      notifications,
      unreadCount,
      highSeverityUnreadCount,
      connectionState,
      dataSource,
      loading,
      error,
      markRead,
      markAllRead,
      refresh,
    ]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useAdminNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useAdminNotifications must be used inside AdminNotificationsProvider');
  }
  return ctx;
}
