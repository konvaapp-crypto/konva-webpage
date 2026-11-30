import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { FeatureFlag } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface FeaturesResponse {
  flags: FeatureFlag[];
}

export function FeatureControlPage() {
  const { data, refetch } = useApiQuery<FeaturesResponse>('/features');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('features:write');

  const toggleFlag = async (flag: FeatureFlag) => {
    await apiRequest(`/features/${flag.id}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ enabled: !flag.enabled }),
    });
    await refetch();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Feature Control Centre</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Governs runtime feature switches across HIDIE delivery, K10 ephemeral rules, and Plug
          payouts.
        </p>
      </div>

      <div className="space-y-3">
        {(data?.flags || []).map((f) => (
          <div
            key={f.id}
            className="konva-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1 max-w-2xl">
              <div className="text-sm font-semibold text-white">
                {f.name}{' '}
                <span className="font-mono text-xs text-[#20DDFB] ml-1.5">{f.key}</span>
              </div>
              <p className="text-xs text-slate-300">{f.description}</p>
              <div className="text-[11px] text-slate-400 font-mono">
                Rollout {f.rolloutPercentage}% · Updated by {f.updatedBy} ·{' '}
                {formatDateTime(f.updatedAt)}
              </div>
            </div>

            <button
              type="button"
              disabled={!canWrite}
              onClick={() => toggleFlag(f)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-60 ${
                f.enabled
                  ? 'bg-emerald-500/15 text-emerald-200 border-emerald-500/35'
                  : 'bg-[#171936] text-slate-300 border-slate-400/20'
              }`}
            >
              {f.enabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
