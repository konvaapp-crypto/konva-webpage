import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  CreditCard,
  Flag,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { PreviewBanner } from '../components/PreviewBanner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useAdminNotifications } from '../contexts/NotificationContext.tsx';
import type { AdminNotification } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

type CentreFilter = 'ALL' | 'UNREAD' | AdminNotification['category'];

function CategoryIcon({ category }: { category: AdminNotification['category'] }) {
  switch (category) {
    case 'SECURITY':
      return <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />;
    case 'SYSTEM':
      return <Activity className="w-4 h-4 text-[#20DDFB] shrink-0" />;
    case 'MODERATION':
      return <Flag className="w-4 h-4 text-[#E52DEB] shrink-0" />;
    case 'FINANCE':
      return <CreditCard className="w-4 h-4 text-emerald-300 shrink-0" />;
    default:
      return <Bell className="w-4 h-4 text-slate-300 shrink-0" />;
  }
}

export function NotificationCentrePage() {
  const {
    notifications,
    unreadCount,
    connectionState,
    dataSource,
    loading,
    error: loadError,
    markRead,
    markAllRead,
    refresh,
  } = useAdminNotifications();
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const canWrite = hasPermission('notifications:write');
  const [actionError, setActionError] = useState<string | null>(null);
  const [filter, setFilter] = useState<CentreFilter>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const handleMarkRead = async (id: string) => {
    setActionError(null);
    try {
      await markRead(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to mark notification read.');
    }
  };

  const handleMarkAllRead = async () => {
    setActionError(null);
    try {
      await markAllRead();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to mark notifications read.');
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setActionError(null);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  const filtered = useMemo(() => {
    if (filter === 'ALL') return notifications;
    if (filter === 'UNREAD') return notifications.filter((n) => !n.read);
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl font-semibold text-white">Notification Centre</h2>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-md border ${
                connectionState === 'live'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${
                  connectionState === 'live' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                }`}
              />
              {connectionState === 'live' ? 'Live Stream' : 'Syncing'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time security alerts, traffic spikes, moderation escalations, and backend notices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            className="px-3 py-2 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-slate-200 border border-slate-400/20 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#20DDFB] ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {canWrite && unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-white border border-slate-400/20 inline-flex items-center gap-1.5"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#20DDFB]" />
              <span>Mark All Read ({unreadCount})</span>
            </button>
          )}
        </div>
      </div>

      <PreviewBanner dataSource={dataSource} />

      {/* Category & Status Filters */}
      <div className="flex items-center gap-4 border-b border-white/10 overflow-x-auto text-xs">
        {(
          [
            { id: 'ALL', label: `All Alerts (${notifications.length})` },
            { id: 'UNREAD', label: `Unread (${unreadCount})` },
            { id: 'SECURITY', label: 'Security' },
            { id: 'SYSTEM', label: 'System & Traffic' },
            { id: 'MODERATION', label: 'Moderation' },
            { id: 'FINANCE', label: 'Finance' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`pb-2.5 border-b-2 font-medium whitespace-nowrap transition-colors ${
              filter === tab.id
                ? 'border-[#20DDFB] text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}

      {loading && notifications.length === 0 ? (
        <div className="konva-panel rounded-xl p-6 space-y-3">
          <div className="h-4 w-56 bg-white/10 rounded animate-pulse" />
          <div className="h-12 w-full bg-white/10 rounded animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="konva-panel rounded-xl p-8 text-center space-y-1.5">
          <div className="text-sm font-medium text-white">No Operational Alerts</div>
          <p className="text-xs text-slate-400">
            Failed login attempts, API traffic spikes, and backend alerts will stream here in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`konva-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 ${
                n.read
                  ? 'opacity-70'
                  : n.severity === 'HIGH'
                    ? 'border-rose-400/40'
                    : 'border-[#20DDFB]/35'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="mt-0.5 p-2 rounded-lg bg-white/5 border border-white/10 shrink-0">
                  <CategoryIcon category={n.category} />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#20DDFB]">{n.category}</span>
                    <span>·</span>
                    <span
                      className={
                        n.severity === 'HIGH'
                          ? 'text-rose-300 font-semibold'
                          : n.severity === 'MEDIUM'
                            ? 'text-amber-300 font-medium'
                            : 'text-slate-300'
                      }
                    >
                      {n.severity} Priority
                    </span>
                    <span>·</span>
                    <span className="font-mono">{formatDateTime(n.createdAt)}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">{n.title}</div>
                  <p className="text-xs text-slate-300">{n.message}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.actionPath && (
                  <button
                    type="button"
                    onClick={() => navigate(n.actionPath!)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-slate-200 border border-slate-400/20 inline-flex items-center gap-1"
                  >
                    <span>Inspect</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#20DDFB]" />
                  </button>
                )}
                {canWrite && !n.read && (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(n.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-white border border-slate-400/20 inline-flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 text-[#20DDFB]" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
