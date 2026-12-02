import { useState } from 'react';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { K10MessageThread } from '../types/index.ts';
import { formatDateTime, formatTimeRemaining } from '../utils/format.ts';

interface MessagingResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  disappearanceRuleHours: number;
  threads: K10MessageThread[];
}

export function MessagingManagementPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<MessagingResponse>('/messaging');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('messaging:write');
  const [actionError, setActionError] = useState<string | null>(null);

  const updateState = async (id: string, status: 'EXPIRED_PURGED' | 'SAFETY_PRESERVED') => {
    setActionError(null);
    try {
      await apiRequest(`/messaging/${id}/k10-audit`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update K10 thread state.');
    }
  };

  const sweepExpired = async () => {
    setActionError(null);
    try {
      await apiRequest('/messaging/sweep-expired', { method: 'POST' });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to sweep expired threads.');
    }
  };

  const columns: ColumnDef<K10MessageThread>[] = [
    {
      key: 'thread',
      header: 'K10 Thread',
      render: (t) => (
        <div>
          <div className="font-mono text-xs text-white">{t.id}</div>
          <div className="text-xs text-slate-400">{t.participants.join(' ↔ ')}</div>
        </div>
      ),
    },
    {
      key: 'rule',
      header: 'Disappearance Rule',
      render: (t) => (
        <div className="text-xs">
          <div className="text-[#20DDFB] font-medium">
            {t.disappearanceRuleHours}-hour auto-expiry
          </div>
          <div className="text-slate-400 font-mono">
            Last activity: {formatDateTime(t.lastActivityAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'countdown',
      header: 'Window',
      render: (t) => (
        <span className="font-mono text-xs text-slate-200">{formatTimeRemaining(t.expiresAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Lifecycle Status',
      render: (t) => (
        <span
          className={`text-xs font-semibold ${
            t.status === 'ACTIVE_COUNTDOWN'
              ? 'text-[#20DDFB]'
              : t.status === 'SAFETY_PRESERVED'
                ? 'text-amber-400'
                : 'text-slate-400'
          }`}
        >
          {t.status}
        </span>
      ),
    },
    {
      key: 'messages',
      header: 'Messages',
      align: 'right',
      render: (t) => <span className="font-mono">{t.messageCount}</span>,
    },
    {
      key: 'actions',
      header: 'Metadata Controls',
      align: 'right',
      render: (t) =>
        canWrite ? (
          <div className="inline-flex gap-2">
            {t.status !== 'SAFETY_PRESERVED' && (
              <button
                type="button"
                onClick={() => updateState(t.id, 'SAFETY_PRESERVED')}
                className="px-2.5 py-1 rounded text-xs bg-amber-500/15 text-amber-200 border border-amber-500/30"
              >
                Preserve Hold
              </button>
            )}
            {t.status !== 'EXPIRED_PURGED' && (
              <button
                type="button"
                onClick={() => updateState(t.id, 'EXPIRED_PURGED')}
                className="px-2.5 py-1 rounded text-xs bg-[#171936] text-slate-300 border border-slate-400/20"
              >
                Mark Purged
              </button>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-500">Metadata read-only</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">
            Messaging Management (K10 Inbox)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Governs K10 inbox-access tiers and enforces the{' '}
            {data?.disappearanceRuleHours ?? 6}-hour disappearance rule after last conversation
            activity.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={sweepExpired}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-white border border-slate-400/20"
          >
            Sweep Expired Threads
          </button>
        )}
      </div>
      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />
      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}
      <DataTable rows={data?.threads || []} columns={columns} rowKey={(t) => t.id} loading={loading} />
    </div>
  );
}
