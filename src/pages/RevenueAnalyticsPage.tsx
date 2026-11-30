import { AreaTrendChart } from '../components/Charts.tsx';
import { PreviewBanner } from '../components/PreviewBanner.tsx';
import { StatTile } from '../components/StatTile.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { formatCurrency } from '../utils/format.ts';

interface RevenueResponse {
  previewMode: boolean;
  monthlySeries: Array<{
    month: string;
    plugSubscriptions: number;
    hidieBoosts: number;
    netMargin: number;
  }>;
  summary: {
    mrrUsd: number;
    creatorPayoutRatioPct: number;
    arpuUsd: number;
    chargebackRatePct: number;
  };
}

export function RevenueAnalyticsPage() {
  const { data } = useApiQuery<RevenueResponse>('/revenue');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Revenue Analytics</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Subscription MRR, creator payout ratios, and net platform margin trends.
        </p>
      </div>

      <PreviewBanner previewMode={data?.previewMode} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Monthly Recurring Revenue"
          value={data ? formatCurrency(data.summary.mrrUsd) : '—'}
          meta="Plug Subscriptions"
          accent="cyan"
        />
        <StatTile
          label="Creator Payout Ratio"
          value={data ? `${data.summary.creatorPayoutRatioPct}%` : '—'}
          meta="Verified Plug Share"
          accent="purple"
        />
        <StatTile
          label="Average Revenue / User"
          value={data ? formatCurrency(data.summary.arpuUsd) : '—'}
          meta="Blended Active Base"
          accent="magenta"
        />
        <StatTile
          label="Chargeback Rate"
          value={data ? `${data.summary.chargebackRatePct}%` : '—'}
          meta="Nominal (< 0.50%)"
          accent="emerald"
        />
      </div>

      <div className="konva-panel rounded-xl p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-white">
          6-Month Revenue & Net Margin Trajectory
        </h3>
        {data?.monthlySeries && (
          <AreaTrendChart
            data={data.monthlySeries.map((m) => ({
              label: m.month,
              primary: m.plugSubscriptions + m.hidieBoosts,
              secondary: m.netMargin,
            }))}
            primaryLabel="Gross Revenue ($)"
            secondaryLabel="Net Platform Margin ($)"
          />
        )}
      </div>
    </div>
  );
}
