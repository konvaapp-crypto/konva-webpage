import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Database, Download, RefreshCw } from 'lucide-react';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { StatTile } from '../components/StatTile.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiDownload } from '../services/api.ts';
import { formatNumber } from '../utils/format.ts';

type AnalyticsRange = '7d' | '14d' | '30d';

interface AnalyticsResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  range: AnalyticsRange;
  summary: {
    avgDau: number | null;
    dauChangePct: number | null;
    moderationActionsTotal: number | null;
    avgModerationSlaMinutes: number | null;
    totalPlatformEvents: number | null;
    k10EphemeralCompliancePct: number | null;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    dailyActiveUsers: number;
    newRegistrations: number;
    contentModerated: number;
    aiFlagsReviewed: number;
    reportsResolved: number;
    k10ThreadsActive: number;
    hidieDeliveries: number;
    plugStreams: number;
  }>;
  moderationBreakdown: Array<{
    category: string;
    flagged: number;
    resolved: number;
  }>;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#0D0D20',
  border: '1px solid rgba(148, 163, 184, 0.22)',
  borderRadius: '0.75rem',
  color: '#F8FAFC',
  fontSize: '12px',
};

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="h-72 w-full rounded-xl bg-[#0D0D20]/60 border border-white/10 flex flex-col items-center justify-center text-center px-6 gap-2">
      <Database className="w-5 h-5 text-slate-500" />
      <div className="text-sm font-medium text-white">No Live Telemetry Available</div>
      <p className="text-xs text-slate-400 max-w-sm">{message}</p>
    </div>
  );
}

export function AnalyticsDashboardPage() {
  const [range, setRange] = useState<AnalyticsRange>('14d');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApiQuery<AnalyticsResponse>(
    `/analytics?range=${range}`
  );

  const handleDownloadCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      await apiDownload(
        `/analytics/export?range=${range}&format=csv`,
        `konva-analytics-${range}.csv`
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to export analytics CSV.');
    } finally {
      setExporting(false);
    }
  };

  const series = data?.dailySeries || [];
  const summary = data?.summary;

  const avgDauValue = loading && !data ? '...' : formatNumber(summary?.avgDau);
  const dauChangeMeta =
    loading && !data
      ? 'Loading...'
      : summary?.dauChangePct !== null && summary?.dauChangePct !== undefined
        ? `${summary.dauChangePct >= 0 ? '+' : ''}${summary.dauChangePct}% period change`
        : 'Insufficient historical data';

  const moderationTotalValue =
    loading && !data ? '...' : formatNumber(summary?.moderationActionsTotal);
  const moderationMeta =
    loading && !data
      ? 'Loading...'
      : summary?.avgModerationSlaMinutes !== null &&
          summary?.avgModerationSlaMinutes !== undefined
        ? `Avg triage SLA: ${summary.avgModerationSlaMinutes}m`
        : 'No resolved triage SLA yet';

  const platformEventsValue =
    loading && !data ? '...' : formatNumber(summary?.totalPlatformEvents);

  const k10ComplianceValue =
    loading && !data
      ? '...'
      : summary?.k10EphemeralCompliancePct !== null &&
          summary?.k10EphemeralCompliancePct !== undefined
        ? `${summary.k10EphemeralCompliancePct}%`
        : '—';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">
            Platform Analytics & Telemetry
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Verified daily active user trends, content moderation activity, and cross-module platform
            usage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#0D0D20] border border-slate-400/20">
            {(['7d', '14d', '30d'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRange(opt)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  range === opt ? 'bg-[#762EFF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void refetch()}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17172C] hover:bg-[#1F1F3A] text-white border border-white/10 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled={exporting || !series.length}
            onClick={() => void handleDownloadCsv()}
            title={
              series.length
                ? 'Download visualized analytics CSV'
                : 'Connect live database telemetry to export CSV'
            }
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white konva-primary-btn inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : 'Download CSV'}</span>
          </button>
        </div>
      </div>

      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />

      {(error || exportError) && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {error || exportError}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label={`Avg Daily Active Users (${range})`}
          value={avgDauValue}
          meta={dauChangeMeta}
          accent="cyan"
        />
        <StatTile
          label="Content Moderation Actions"
          value={moderationTotalValue}
          meta={moderationMeta}
          accent="magenta"
        />
        <StatTile
          label="Platform Usage Events"
          value={platformEventsValue}
          meta="K10 + HIDIE + Plug activity"
          accent="purple"
        />
        <StatTile
          label="K10 6h Privacy Compliance"
          value={k10ComplianceValue}
          meta="Auto-disappearance enforced"
          accent="emerald"
        />
      </div>

      {/* Chart 1: Daily Active User Trends */}
      <div className="konva-panel rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Daily Active User Trends & Registrations
          </h3>
          <p className="text-xs text-slate-400">
            Daily active accounts alongside new user onboarding across the selected window.
          </p>
        </div>
        {loading && !data ? (
          <div className="h-72 rounded-xl bg-white/5 animate-pulse" />
        ) : series.length === 0 ? (
          <EmptyChartState message="Connect live Supabase user and activity tables to visualize daily active user and registration trends." />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="konvaDauFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#20DDFB" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#20DDFB" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="konvaRegFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E52DEB" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#E52DEB" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                <YAxis yAxisId="left" stroke="#94A3B8" fontSize={11} />
                <YAxis yAxisId="right" orientation="right" stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="dailyActiveUsers"
                  name="Daily Active Users"
                  stroke="#20DDFB"
                  strokeWidth={2.2}
                  fillOpacity={1}
                  fill="url(#konvaDauFill)"
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="newRegistrations"
                  name="New Registrations"
                  stroke="#E52DEB"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#konvaRegFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Charts 2 & 3 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="konva-panel rounded-xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Content Moderation Activity
            </h3>
            <p className="text-xs text-slate-400">
              AI Safety flags reviewed, community reports resolved, and total moderation actions.
            </p>
          </div>
          {loading && !data ? (
            <div className="h-72 rounded-xl bg-white/5 animate-pulse" />
          ) : series.length === 0 ? (
            <EmptyChartState message="Moderation activity metrics populate once AI Safety, Reports, or Content tables return live records." />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="aiFlagsReviewed" name="AI Flags Reviewed" fill="#762EFF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="reportsResolved" name="Reports Resolved" fill="#20DDFB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="contentModerated" name="Total Moderated" fill="#E52DEB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="konva-panel rounded-xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Platform Usage Metrics
            </h3>
            <p className="text-xs text-slate-400">
              Daily activity across K10 ephemeral threads, HIDIE deliveries, and Plug creator streams.
            </p>
          </div>
          {loading && !data ? (
            <div className="h-72 rounded-xl bg-white/5 animate-pulse" />
          ) : series.length === 0 ? (
            <EmptyChartState message="Cross-module activity populates once K10 messaging, HIDIE, and Plug content tables return live records." />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="hidieDeliveries" name="HIDIE Deliveries" fill="#762EFF" opacity={0.75} radius={[4, 4, 0, 0]} />
                  <Line
                    type="monotone"
                    dataKey="k10ThreadsActive"
                    name="K10 Active Threads"
                    stroke="#20DDFB"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="plugStreams"
                    name="Plug Creator Streams"
                    stroke="#E52DEB"
                    strokeWidth={2.2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
