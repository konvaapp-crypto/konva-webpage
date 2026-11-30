import { BarComparisonChart } from '../components/Charts.tsx';
import { PreviewBanner } from '../components/PreviewBanner.tsx';
import { StatTile } from '../components/StatTile.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { formatNumber } from '../utils/format.ts';

interface BiResponse {
  previewMode: boolean;
  retentionCohorts: Array<{ cohort: string; retentionPct: number; dauMauRatio: number }>;
  regionalDistribution: Array<{ region: string; sharePct: number; users: number }>;
  channelSplit: Array<{ label: string; value: number }>;
}

export function BusinessIntelligencePage() {
  const { data } = useApiQuery<BiResponse>('/bi');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Business Intelligence</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Cohort retention, regional adoption, and HIDIE channel distribution analytics.
        </p>
      </div>

      <PreviewBanner previewMode={data?.previewMode} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(data?.retentionCohorts || []).map((c, idx) => (
          <StatTile
            key={c.cohort}
            label={`${c.cohort} Retention`}
            value={`${c.retentionPct}%`}
            meta={`DAU/MAU ${c.dauMauRatio}`}
            accent={idx % 2 === 0 ? 'cyan' : 'magenta'}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="konva-panel rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-white">
            Regional User Distribution
          </h3>
          <BarComparisonChart
            items={(data?.regionalDistribution || []).map((r) => ({
              label: r.region,
              value: r.sharePct,
              displayValue: `${r.sharePct}% · ${formatNumber(r.users)}`,
            }))}
          />
        </div>

        <div className="konva-panel rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-white">
            HIDIE Delivery Channel Split
          </h3>
          <BarComparisonChart
            items={(data?.channelSplit || []).map((c) => ({
              label: c.label,
              value: c.value,
              displayValue: `${c.value}%`,
            }))}
          />
          <p className="text-xs text-slate-400 leading-relaxed">
            WhatsApp delivery occurs strictly when senders explicitly select WhatsApp outbound
            delivery in the KONVA client.
          </p>
        </div>
      </div>
    </div>
  );
}
