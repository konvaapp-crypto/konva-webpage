import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Database, Download, RefreshCw } from 'lucide-react';
import { AreaTrendChart, BarComparisonChart } from '../components/Charts.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { StatTile } from '../components/StatTile.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiDownload } from '../services/api.ts';
import type { AuditLogEntry } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface OverviewResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  kpis: Array<{
    key: string;
    label: string;
    value: string;
    delta: string;
    accent: 'cyan' | 'magenta' | 'purple' | 'emerald' | 'amber';
  }>;
  operationalCounters: {
    pendingAiCases: number | null;
    openReports: number | null;
    activeAdminSessions: number;
    openSupportTickets: number;
  };
  importantAlerts: Array<{
    id: string;
    title: string;
    category: string;
    severity: string;
    message: string;
    timestamp: string;
  }>;
  dailyGrowthSeries: Array<{ day: string; activeUsers: number; registrations: number }>;
  revenueMix: Array<{ label: string; value: number; displayValue: string }>;
  recentAuditEvents: AuditLogEntry[];
}

export function OverviewDashboardPage() {
  const { data, loading, error, refetch } = useApiQuery<OverviewResponse>('/overview');
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const hasGrowthSeries = Boolean(data?.dailyGrowthSeries?.length);
  const hasRevenueMix = Boolean(data?.revenueMix?.length);

  const handleDownloadCsv = async () => {
    setExportingCsv(true);
    setExportError(null);
    try {
      await apiDownload('/analytics/export?range=7d&format=csv', 'konva-analytics-7d.csv');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to export analytics CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  const quickActions = [
    { label: 'Platform Analytics (Recharts)', to: '/admin/analytics' },
    hasPermission('reports:read') && { label: 'Review Pending Reports', to: '/admin/reports' },
    hasPermission('ai_safety:read') && { label: 'Open AI Safety Centre', to: '/admin/ai-safety' },
    hasPermission('users:read') && { label: 'Manage User Accounts', to: '/admin/users' },
    hasPermission('announcements:publish') && { label: 'Broadcast Announcement', to: '/admin/announcements' },
    hasPermission('system_health:read') && { label: 'System Health Check', to: '/admin/system-health' },
  ].filter(Boolean) as Array<{ label: string; to: string }>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Executive Overview</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Live platform growth, moderation posture, creator commerce, and operational health.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exportingCsv || !hasGrowthSeries}
            onClick={() => void handleDownloadCsv()}
            title={
              hasGrowthSeries
                ? 'Export 7-day analytics CSV'
                : 'Connect live database telemetry to export analytics CSV'
            }
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17172C] hover:bg-[#1F1F3A] text-[#20DDFB] border border-[#20DDFB]/30 inline-flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportingCsv ? 'Exporting CSV...' : 'Download Analytics CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17172C] hover:bg-[#1F1F3A] text-white border border-white/10 inline-flex items-center gap-2 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />

      {(error || exportError) && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-sm text-rose-200">
          {error || exportError}
        </div>
      )}

      {/* 8 Compact Executive KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading && !data
          ? Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="konva-panel rounded-xl p-5 space-y-3">
                <div className="h-3.5 w-28 bg-white/10 rounded animate-pulse" />
                <div className="h-7 w-24 bg-white/10 rounded animate-pulse" />
                <div className="h-3 w-20 bg-white/10 rounded animate-pulse" />
              </div>
            ))
          : (data?.kpis || []).map((kpi) => (
              <StatTile
                key={kpi.key}
                label={kpi.label}
                value={kpi.value}
                meta={kpi.delta}
                accent={kpi.accent}
              />
            ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 konva-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Active Users & New Registrations (7 Days)
              </h3>
              <p className="text-xs text-slate-400">
                Hover points to inspect verified daily platform trajectory.
              </p>
            </div>
          </div>
          {loading && !data ? (
            <div className="h-56 rounded-xl bg-white/5 animate-pulse" />
          ) : hasGrowthSeries && data ? (
            <AreaTrendChart
              data={data.dailyGrowthSeries.map((p) => ({
                label: p.day,
                primary: p.activeUsers,
                secondary: p.registrations,
              }))}
              primaryLabel="Active Users"
              secondaryLabel="New Registrations"
            />
          ) : (
            <div className="h-56 rounded-xl bg-[#0D0D20]/60 border border-white/10 flex flex-col items-center justify-center text-center px-6 gap-2">
              <Database className="w-5 h-5 text-slate-500" />
              <div className="text-sm font-medium text-white">No User Trajectory Data Available</div>
              <p className="text-xs text-slate-400 max-w-md">
                Daily active users and registration history will render automatically once live user
                records are available in Supabase.
              </p>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 konva-panel rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">Revenue Summary</h3>
              <p className="text-xs text-slate-400">Verified settlement ledger breakdown.</p>
            </div>
            {loading && !data ? (
              <div className="h-44 rounded-xl bg-white/5 animate-pulse" />
            ) : hasRevenueMix && data ? (
              <BarComparisonChart items={data.revenueMix} />
            ) : (
              <div className="py-10 px-4 rounded-xl bg-[#0D0D20]/60 border border-white/10 text-center space-y-1.5">
                <div className="text-xs font-medium text-white">No Settled Revenue Records</div>
                <p className="text-xs text-slate-400">
                  Connect live payment records in Supabase to populate revenue figures.
                </p>
              </div>
            )}
          </div>
          {hasPermission('revenue:read') && (
            <button
              type="button"
              onClick={() => navigate('/admin/revenue')}
              className="text-xs font-medium text-[#20DDFB] hover:text-white inline-flex items-center gap-1 transition-colors self-start"
            >
              <span>Open Revenue Analytics</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Important Alerts, Quick Actions & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 konva-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">Important Alerts</h3>
            {hasPermission('notifications:read') && (
              <button
                type="button"
                onClick={() => navigate('/admin/notifications')}
                className="text-xs font-medium text-[#20DDFB] hover:text-white"
              >
                All Alerts
              </button>
            )}
          </div>

          {loading && !data ? (
            <div className="h-24 rounded-lg bg-white/5 animate-pulse" />
          ) : !data?.importantAlerts.length ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No unread priority alerts right now.
            </div>
          ) : (
            <div className="space-y-3">
              {data.importantAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="p-3.5 rounded-lg bg-[#0D0D20]/80 border border-white/10 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {alert.category}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {formatDateTime(alert.timestamp)}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white">{alert.title}</div>
                  <div className="text-xs text-slate-300">{alert.message}</div>
                </div>
              ))}
            </div>
          )}

          {quickActions.length > 0 && (
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="text-xs font-semibold text-slate-400">Quick Actions</div>
              <div className="flex flex-wrap gap-2">
                {quickActions.map((act) => (
                  <button
                    key={act.to}
                    type="button"
                    onClick={() => navigate(act.to)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0D0D20] hover:bg-[#762EFF]/25 text-slate-200 hover:text-white border border-white/10 transition-colors"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 konva-panel rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">Recent Activity</h3>
            {hasPermission('audit:read') && (
              <button
                type="button"
                onClick={() => navigate('/admin/audit-logs')}
                className="text-xs font-medium text-[#20DDFB] hover:text-white transition-colors"
              >
                Full Audit Trail
              </button>
            )}
          </div>
          {loading && !data ? (
            <div className="h-28 rounded-lg bg-white/5 animate-pulse" />
          ) : !data?.recentAuditEvents.length ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No administrative activity logged yet.
            </div>
          ) : (
            <div className="divide-y divide-white/8 text-xs">
              {data.recentAuditEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-white font-medium">
                      {ev.action} <span className="text-slate-500">·</span>{' '}
                      <span className="text-slate-300">{ev.module}</span>
                    </div>
                    <div className="text-slate-400 truncate max-w-xl">{ev.details}</div>
                  </div>
                  <div className="text-right font-mono text-slate-400 tabular-nums shrink-0">
                    <div>{ev.actorEmail}</div>
                    <div>{formatDateTime(ev.timestamp)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
