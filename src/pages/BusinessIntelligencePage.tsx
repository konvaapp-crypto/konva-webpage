import { RefreshCw } from 'lucide-react';
import { BarComparisonChart } from '../components/Charts.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { StatTile } from '../components/StatTile.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { formatNumber } from '../utils/format.ts';

interface BiResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  retentionCohorts: Array<{ cohort: string; retentionPct: number; dauMauRatio: number }>;
  regionalDistribution: Array<{ region: string; sharePct: number; users: number }>;
  channelSplit: Array<{ label: string; value: number }>;
}

export function BusinessIntelligencePage() {
  const { data, loading, error, refetch } = useApiQuery<BiResponse>('/bi');
  const cohorts = data?.retentionCohorts || [];
  const regions = data?.regionalDistribution || [];
  const channels = data?.channelSplit || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Business Intelligence</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Cohort retention, regional adoption, and HIDIE channel distribution analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17172C] hover:bg-[#1F1F3A] text-white border border-white/10 inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="konva-panel rounded-xl p-5 space-y-3">
              <div className="h-3.5 w-24 bg-white/10 rounded animate-pulse" />
              <div className="h-7 w-16 bg-white/10 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : cohorts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cohorts.map((c, idx) => (
            <StatTile
              key={c.cohort}
              label={`${c.cohort} Retention`}
              value={`${c.retentionPct}%`}
              meta={`DAU/MAU ${c.dauMauRatio}`}
              accent={idx % 2 === 0 ? 'cyan' : 'magenta'}
            />
          ))}
        </div>
      ) : (
        <div className="konva-panel rounded-xl p-5 text-xs text-slate-400">
          <strong className="text-white block mb-1">Cohort Retention (—)</strong>
          No historical session retention cohorts have been computed yet. Longitudinal retention
          requires verified multi-day user activity records from Supabase or your analytics warehouse.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="konva-panel rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-white">
            Regional User Distribution
          </h3>
          {loading && !data ? (
            <div className="h-32 rounded-lg bg-white/5 animate-pulse" />
          ) : regions.length > 0 ? (
            <BarComparisonChart
              items={regions.map((r) => ({
                label: r.region,
                value: r.sharePct,
                displayValue: `${r.sharePct}% · ${formatNumber(r.users)}`,
              }))}
            />
          ) : (
            <div className="py-8 text-center text-xs text-slate-400 border border-white/10 rounded-lg bg-[#0D0D20]/60">
              No live regional distribution data available. Connect Supabase user profiles to
              compute verified regional counts.
            </div>
          )}
        </div>

        <div className="konva-panel rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-white">
            HIDIE Delivery Channel Split
          </h3>
          {loading && !data ? (
            <div className="h-32 rounded-lg bg-white/5 animate-pulse" />
          ) : channels.length > 0 ? (
            <BarComparisonChart
              items={channels.map((c) => ({
                label: c.label,
                value: c.value,
                displayValue: `${c.value}%`,
              }))}
            />
          ) : (
            <div className="py-8 text-center text-xs text-slate-400 border border-white/10 rounded-lg bg-[#0D0D20]/60">
              No HIDIE delivery records found yet. Channel split updates automatically from live
              HIDIE posts.
            </div>
          )}
          <p className="text-xs text-slate-400 leading-relaxed">
            WhatsApp delivery occurs strictly when senders explicitly select WhatsApp outbound
            delivery in the KONVA client.
          </p>
        </div>
      </div>
    </div>
  );
}
