import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiDownload } from '../services/api.ts';
import type { AuditLogEntry } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface AuditResponse {
  logs: AuditLogEntry[];
}

export function AuditLogsPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<AuditResponse>('/audit-logs');
  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      await apiDownload('/audit-logs/export?format=csv', 'konva-audit-logs.csv');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to export audit logs CSV.');
    } finally {
      setExporting(false);
    }
  };

  const rows = useMemo(() => {
    return (data?.logs || []).filter((l) => {
      const matchOutcome = outcomeFilter === 'ALL' || l.outcome === outcomeFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.module.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q);
      return matchOutcome && matchSearch;
    });
  }, [data?.logs, search, outcomeFilter]);

  const columns: ColumnDef<AuditLogEntry>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (l) => <span className="font-mono text-xs text-slate-400">{formatDateTime(l.timestamp)}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (l) => (
        <div>
          <div className="text-xs font-medium text-white">{l.actorEmail}</div>
          <div className="text-[11px] text-slate-400">
            {l.actorRole} · IP {l.ipAddress}
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Event & Module',
      render: (l) => (
        <div>
          <div className="font-mono text-xs text-[#20DDFB]">{l.action}</div>
          <div className="text-xs text-slate-300">{l.module}</div>
        </div>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (l) => (
        <span
          className={`text-xs font-semibold ${
            l.outcome === 'SUCCESS'
              ? 'text-emerald-400'
              : l.outcome === 'DENIED'
                ? 'text-[#E52DEB]'
                : 'text-rose-400'
          }`}
        >
          {l.outcome}
        </span>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (l) => <span className="text-xs text-slate-300">{l.details}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Audit Logs</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable security and operational audit trail for every authentication, RBAC check, and
            administrative mutation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-white border border-slate-400/20 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#20DDFB]" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#171936] text-white border border-slate-400/20"
          >
            Refresh Logs
          </button>
        </div>
      </div>

      {(loadError || exportError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || exportError}
        </div>
      )}

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(l) => l.id}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter action, actor email, or details..."
        filterControls={
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D0D20] border border-slate-400/15">
            {['ALL', 'SUCCESS', 'DENIED', 'FAILED'].map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setOutcomeFilter(o)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                  outcomeFilter === o ? 'bg-[#762EFF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        }
      />
    </div>
  );
}
