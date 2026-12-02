import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { FeatureFlag } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface FeaturesResponse {
  flags: FeatureFlag[];
}

export function FeatureControlPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<FeaturesResponse>('/features');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('features:write');
  const [actionError, setActionError] = useState<string | null>(null);

  const toggleFlag = async (flag: FeatureFlag) => {
    setActionError(null);
    try {
      await apiRequest(`/features/${flag.id}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ enabled: !flag.enabled }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update feature flag.');
    }
  };

  const flags = data?.flags || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Feature Control Centre</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Governs runtime feature switches across HIDIE delivery, K10 ephemeral rules, and Plug
          payouts.
        </p>
      </div>

      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}

      {loading && !data ? (
        <div className="konva-panel rounded-xl p-6 space-y-3">
          <div className="h-4 w-56 bg-white/10 rounded animate-pulse" />
          <div className="h-12 w-full bg-white/10 rounded animate-pulse" />
        </div>
      ) : flags.length === 0 ? (
        <div className="konva-panel rounded-xl p-8 text-center text-xs text-slate-400">
          No feature flags configured.
        </div>
      ) : (
        <div className="space-y-3">
          {flags.map((f) => (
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
      )}
    </div>
  );
}
