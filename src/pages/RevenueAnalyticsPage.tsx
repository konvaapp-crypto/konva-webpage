import { Database, RefreshCw } from 'lucide-react';
import { AreaTrendChart } from '../components/Charts.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { StatTile } from '../components/StatTile.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { formatCurrency } from '../utils/format.ts';

interface RevenueResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  monthlySeries: Array<{
    month: string;
    plugSubscriptions: number;
    hidieBoosts: number;
    netMargin: number;
  }>;
  summary: {
    mrrUsd: number | null;
    creatorPayoutRatioPct: number | null;
    arpuUsd: number | null;
    chargebackRatePct: number | null;
  };
}

export function RevenueAnalyticsPage() {
  const { data, loading, error, refetch } = useApiQuery<RevenueResponse>('/revenue');
  const summary = data?.summary;
  const series = data?.monthlySeries || [];

  const formatPct = (val: number | null | undefined) => {
    if (loading && !data) return '...';
    if (val === null || val === undefined || !Number.isFinite(val)) return '—';
    return `${val}%`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Revenue Analytics</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Subscription MRR, creator payout ratios, and net platform margin derived strictly from
            live payment records.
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Monthly Recurring Revenue"
          value={loading && !data ? '...' : formatCurrency(summary?.mrrUsd)}
          meta="Plug Subscriptions"
          accent="cyan"
        />
        <StatTile
          label="Creator Payout Ratio"
          value={formatPct(summary?.creatorPayoutRatioPct)}
          meta="Verified Plug Share"
          accent="purple"
        />
        <StatTile
          label="Average Revenue / User"
          value={loading && !data ? '...' : formatCurrency(summary?.arpuUsd)}
          meta="Blended Active Base"
          accent="magenta"
        />
        <StatTile
          label="Chargeback Rate"
          value={formatPct(summary?.chargebackRatePct)}
          meta="Disputed / Total Transactions"
          accent="emerald"
        />
      </div>

      <div className="konva-panel rounded-xl p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-white">
          6-Month Revenue & Net Margin Trajectory
        </h3>
        {loading && !data ? (
          <div className="h-56 rounded-xl bg-white/5 animate-pulse" />
        ) : series.length > 0 ? (
          <AreaTrendChart
            data={series.map((m) => ({
              label: m.month,
              primary: m.plugSubscriptions + m.hidieBoosts,
              secondary: m.netMargin,
            }))}
            primaryLabel="Gross Revenue ($)"
            secondaryLabel="Net Platform Margin ($)"
          />
        ) : (
          <div className="h-56 rounded-xl bg-[#0D0D20]/60 border border-white/10 flex flex-col items-center justify-center text-center px-6 gap-2">
            <Database className="w-5 h-5 text-slate-500" />
            <div className="text-sm font-medium text-white">No Live Payment Ledger Data</div>
            <p className="text-xs text-slate-400 max-w-md">
              Monthly gross revenue and net margin trends will appear automatically when settled
              payment records exist in Supabase.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
