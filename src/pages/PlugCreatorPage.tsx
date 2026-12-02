import { useState } from 'react';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { PlugCreator } from '../types/index.ts';
import { formatCurrency, formatNumber } from '../utils/format.ts';

interface PlugResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  creators: PlugCreator[];
}

export function PlugCreatorPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<PlugResponse>('/plug');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('plug:write');
  const [actionError, setActionError] = useState<string | null>(null);

  const updateCreator = async (id: string, verificationStatus: 'VERIFIED' | 'SUSPENDED') => {
    setActionError(null);
    try {
      await apiRequest(`/plug/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ verificationStatus }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update creator verification.');
    }
  };

  const updatePayout = async (id: string, payoutStatus: 'PAID' | 'HELD' | 'SCHEDULED') => {
    setActionError(null);
    try {
      await apiRequest(`/plug/${id}/payout-status`, {
        method: 'POST',
        body: JSON.stringify({ payoutStatus }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update payout status.');
    }
  };

  const columns: ColumnDef<PlugCreator>[] = [
    {
      key: 'creator',
      header: 'Plug Creator',
      render: (c) => (
        <div>
          <div className="font-medium text-white">
            {c.displayName} <span className="font-mono text-xs text-slate-400">{c.handle}</span>
          </div>
          <div className="text-xs text-slate-400">
            {c.category} · Tier {c.tier}
          </div>
        </div>
      ),
    },
    {
      key: 'verification',
      header: 'Verification',
      render: (c) => (
        <span
          className={`text-xs font-semibold ${
            c.verificationStatus === 'VERIFIED'
              ? 'text-emerald-400'
              : c.verificationStatus === 'PENDING_REVIEW'
                ? 'text-amber-400'
                : 'text-rose-400'
          }`}
        >
          {c.verificationStatus}
        </span>
      ),
    },
    {
      key: 'subs',
      header: 'Subscribers',
      align: 'right',
      render: (c) => <span className="font-mono">{formatNumber(c.subscribersCount)}</span>,
    },
    {
      key: 'earnings',
      header: 'Monthly Earnings',
      align: 'right',
      render: (c) => <span className="font-mono text-white">{formatCurrency(c.monthlyEarningsUsd)}</span>,
    },
    {
      key: 'payout',
      header: 'Payout',
      render: (c) => <span className="text-xs text-slate-300">{c.payoutStatus}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) =>
        canWrite ? (
          <div className="inline-flex flex-wrap justify-end gap-2">
            {c.verificationStatus !== 'VERIFIED' && (
              <button
                type="button"
                onClick={() => updateCreator(c.id, 'VERIFIED')}
                className="px-2.5 py-1 rounded text-xs bg-emerald-500/15 text-emerald-200 border border-emerald-500/30"
              >
                Approve Verify
              </button>
            )}
            {c.verificationStatus !== 'SUSPENDED' && (
              <button
                type="button"
                onClick={() => updateCreator(c.id, 'SUSPENDED')}
                className="px-2.5 py-1 rounded text-xs bg-rose-500/15 text-rose-200 border border-rose-500/30"
              >
                Suspend
              </button>
            )}
            {c.payoutStatus !== 'PAID' && (
              <button
                type="button"
                onClick={() => updatePayout(c.id, 'PAID')}
                className="px-2.5 py-1 rounded text-xs bg-[#171936] text-[#20DDFB] border border-[#20DDFB]/30"
              >
                Mark Paid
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
        <h2 className="font-display text-2xl font-semibold text-white">Plug Creator Management</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Verification workflows, creator monetization tiers, and payout status oversight.
        </p>
      </div>
      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />
      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}
      <DataTable rows={data?.creators || []} columns={columns} rowKey={(c) => c.id} loading={loading} />
    </div>
  );
}
