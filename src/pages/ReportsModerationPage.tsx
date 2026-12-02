import { useState } from 'react';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { ModerationReport } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface ReportsResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  reports: ModerationReport[];
}

export function ReportsModerationPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<ReportsResponse>('/reports');
  const { hasPermission } = useAuth();
  const canResolve = hasPermission('reports:resolve');
  const [actionError, setActionError] = useState<string | null>(null);

  const resolve = async (id: string, status: 'RESOLVED_ACTIONED' | 'DISMISSED') => {
    setActionError(null);
    try {
      await apiRequest(`/reports/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ status, resolutionNote: `Marked ${status} by moderator.` }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to resolve report.');
    }
  };

  const columns: ColumnDef<ModerationReport>[] = [
    {
      key: 'id',
      header: 'Report',
      render: (r) => (
        <div>
          <div className="font-medium text-white">{r.category}</div>
          <div className="text-xs text-slate-400">
            Reporter {r.reporterHandle} → Reported {r.reportedHandle} ({r.targetRef})
          </div>
        </div>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      render: (r) => (
        <span
          className={`text-xs font-semibold ${
            r.severity === 'HIGH' ? 'text-rose-400' : r.severity === 'MEDIUM' ? 'text-amber-400' : 'text-slate-300'
          }`}
        >
          {r.severity}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <span className="text-xs font-mono text-slate-200">{r.status}</span>,
    },
    {
      key: 'created',
      header: 'Reported At',
      render: (r) => <span className="text-xs font-mono text-slate-400">{formatDateTime(r.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Resolution',
      align: 'right',
      render: (r) =>
        canResolve ? (
          <div className="inline-flex gap-2">
            <button
              type="button"
              onClick={() => resolve(r.id, 'RESOLVED_ACTIONED')}
              className="px-2.5 py-1 rounded text-xs bg-rose-500/15 text-rose-200 border border-rose-500/30"
            >
              Enforce Action
            </button>
            <button
              type="button"
              onClick={() => resolve(r.id, 'DISMISSED')}
              className="px-2.5 py-1 rounded text-xs bg-[#171936] text-slate-300 border border-slate-400/20"
            >
              Dismiss
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-500">Read-only</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Reports & Moderation</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Community abuse reports queue with human resolution and enforcement logging.
        </p>
      </div>
      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />
      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}
      <DataTable rows={data?.reports || []} columns={columns} rowKey={(r) => r.id} loading={loading} />
    </div>
  );
}
