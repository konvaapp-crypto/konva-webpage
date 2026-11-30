import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { PrivacyPolicyRule } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface PrivacyResponse {
  rules: PrivacyPolicyRule[];
}

export function PrivacyCompliancePage() {
  const { data, refetch } = useApiQuery<PrivacyResponse>('/privacy');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('privacy:write');
  const [retentionDrafts, setRetentionDrafts] = useState<Record<string, number>>({});

  const updateRule = async (rule: PrivacyPolicyRule) => {
    const retentionWindowDays = retentionDrafts[rule.id] ?? rule.retentionWindowDays;
    await apiRequest(`/privacy/${rule.id}`, {
      method: 'POST',
      body: JSON.stringify({ retentionWindowDays }),
    });
    await refetch();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Privacy & Compliance</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Data retention schedules, soft-deletion grace periods, legal hold overrides, and user
          safety-monitoring disclosures.
        </p>
      </div>

      <div className="space-y-4">
        {(data?.rules || []).map((r) => (
          <div key={r.id} className="konva-panel rounded-xl p-6 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-white">{r.domain}</div>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  {r.disclosureText}
                </p>
              </div>
              <div className="text-right text-xs font-mono text-slate-400">
                <div>Retention: {r.retentionWindowDays}d</div>
                <div>Soft-Delete Grace: {r.softDeleteGraceDays}d</div>
                <div>Legal Hold Override: {r.legalHoldOverride ? 'Yes' : 'No'}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-400/10 text-xs">
              <span className="text-slate-400 font-mono">
                Last Reviewed: {formatDateTime(r.lastReviewedAt)}
              </span>
              {canWrite && (
                <div className="flex items-center gap-2">
                  <label className="text-slate-400">Retention (days):</label>
                  <input
                    type="number"
                    min={1}
                    max={3650}
                    value={retentionDrafts[r.id] ?? r.retentionWindowDays}
                    onChange={(e) =>
                      setRetentionDrafts((prev) => ({
                        ...prev,
                        [r.id]: Number(e.target.value),
                      }))
                    }
                    className="w-24 px-2.5 py-1.5 rounded bg-[#0D0D20] border border-slate-400/20 text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => updateRule(r)}
                    className="px-3 py-1.5 rounded-lg bg-[#171936] hover:bg-[#21244D] text-white border border-slate-400/20"
                  >
                    Save Policy
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
