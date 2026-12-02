import { useMemo, useState } from 'react';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { HidiePost } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface HidieResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  posts: HidiePost[];
  rules: {
    whatsappRequiresExplicitSenderChoice: boolean;
    unregisteredRecipientsBlockedFromComments: boolean;
  };
}

export function HidieManagementPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<HidieResponse>('/hidie');
  const { hasPermission } = useAuth();
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const canWrite = hasPermission('hidie:write');

  const rows = useMemo(() => {
    return (data?.posts || []).filter(
      (p) => channelFilter === 'ALL' || p.deliveryChannel === channelFilter
    );
  }, [data?.posts, channelFilter]);

  const updateStatus = async (id: string, status: 'DELIVERED' | 'FLAGGED' | 'REMOVED') => {
    setActionError(null);
    try {
      await apiRequest(`/hidie/${id}/action`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update HIDIE post status.');
    }
  };

  const columns: ColumnDef<HidiePost>[] = [
    {
      key: 'id',
      header: 'HIDIE ID',
      render: (p) => (
        <div>
          <div className="font-mono text-xs text-white">{p.id}</div>
          <div className="text-xs text-slate-400">From {p.senderHandle}</div>
        </div>
      ),
    },
    {
      key: 'channel',
      header: 'Delivery Channel',
      render: (p) => (
        <div>
          <div className="text-xs font-semibold text-[#20DDFB]">
            {p.deliveryChannel === 'WHATSAPP_EXPLICIT' ? 'WhatsApp (Explicit)' : 'KONVA In-App'}
          </div>
          <div className="text-[11px] text-slate-400">
            {p.deliveryChannel === 'WHATSAPP_EXPLICIT'
              ? p.whatsappConsentConfirmed
                ? 'Sender explicitly opted in'
                : 'Consent missing'
              : 'Native KONVA routing'}
          </div>
        </div>
      ),
    },
    {
      key: 'recipient',
      header: 'Recipient & Comment Access',
      render: (p) => (
        <div>
          <div className="text-xs text-white">{p.recipientLabel}</div>
          <div className="text-[11px] text-slate-400">
            {p.recipientRegistered
              ? `Registered · ${p.commentCount} comments visible`
              : 'Unregistered · KONVA comments blocked'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <span
          className={`text-xs font-semibold ${
            p.status === 'DELIVERED'
              ? 'text-emerald-400'
              : p.status === 'FLAGGED'
                ? 'text-amber-400'
                : 'text-rose-400'
          }`}
        >
          {p.status}
        </span>
      ),
    },
    {
      key: 'created',
      header: 'Timestamp',
      render: (p) => <span className="text-xs font-mono text-slate-400">{formatDateTime(p.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (p) =>
        canWrite ? (
          <div className="inline-flex items-center gap-2">
            {p.status !== 'DELIVERED' && (
              <button
                type="button"
                onClick={() => updateStatus(p.id, 'DELIVERED')}
                className="px-2.5 py-1 rounded text-xs bg-emerald-500/15 text-emerald-200 border border-emerald-500/30"
              >
                Restore
              </button>
            )}
            {p.status !== 'REMOVED' && (
              <button
                type="button"
                onClick={() => updateStatus(p.id, 'REMOVED')}
                className="px-2.5 py-1 rounded text-xs bg-rose-500/15 text-rose-200 border border-rose-500/30"
              >
                Remove
              </button>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-500">Read-only</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">HIDIE Management</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Preserves explicit WhatsApp vs KONVA delivery separation and blocks unregistered recipients
          from viewing KONVA post comments.
        </p>
      </div>

      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />

      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(p) => p.id}
        loading={loading}
        filterControls={
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D0D20] border border-slate-400/15">
            {[
              { id: 'ALL', label: 'All Channels' },
              { id: 'KONVA_IN_APP', label: 'KONVA Delivery' },
              { id: 'WHATSAPP_EXPLICIT', label: 'WhatsApp Explicit' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChannelFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  channelFilter === tab.id ? 'bg-[#762EFF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      />
    </div>
  );
}
