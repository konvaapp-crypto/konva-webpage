import { Check, CheckCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { AdminNotification } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface NotificationsResponse {
  notifications: AdminNotification[];
}

export function NotificationCentrePage() {
  const { data, refetch } = useApiQuery<NotificationsResponse>('/notifications');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('notifications:write');

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'POST' });
    await refetch();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    await refetch();
  };

  const unreadCount = (data?.notifications || []).filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Notification Centre</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Security alerts, moderation escalations, and finance batch notifications.
          </p>
        </div>
        {canWrite && unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-white border border-slate-400/20 inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-3.5 h-3.5 text-[#20DDFB]" />
            <span>Mark All Read ({unreadCount})</span>
          </button>
        )}
      </div>

      <div className="space-y-3">
        {(data?.notifications || []).map((n) => (
          <div
            key={n.id}
            className={`konva-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 ${
              n.read ? 'opacity-70' : 'border-[#20DDFB]/35'
            }`}
          >
            <div className="space-y-1">
              <div className="text-xs text-slate-400">
                <span className="font-semibold text-[#20DDFB]">{n.category}</span> ·{' '}
                <span>{n.severity} Priority</span> ·{' '}
                <span className="font-mono">{formatDateTime(n.createdAt)}</span>
              </div>
              <div className="text-sm font-semibold text-white">{n.title}</div>
              <p className="text-xs text-slate-300">{n.message}</p>
            </div>
            {canWrite && !n.read && (
              <button
                type="button"
                onClick={() => markRead(n.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-white border border-slate-400/20 inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5 text-[#20DDFB]" />
                <span>Mark Read</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
