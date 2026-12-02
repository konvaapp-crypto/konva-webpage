import { useState } from 'react';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { AiSafetyCase } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface AiSafetyResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  cases: AiSafetyCase[];
}

export function AiSafetyCentrePage() {
  const { data, loading, error: loadError, refetch } =
    useApiQuery<AiSafetyResponse>('/ai-safety');
  const { hasPermission } = useAuth();
  const canDecide = hasPermission('ai_safety:decide');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const submitDecision = async (
    id: string,
    humanDecision: 'APPROVED_CLEAR' | 'ENFORCED_REMOVED' | 'ESCALATED'
  ) => {
    setError(null);
    try {
      await apiRequest(`/ai-safety/${id}/decide`, {
        method: 'POST',
        body: JSON.stringify({
          humanDecision,
          decisionNotes:
            notesById[id]?.trim() ||
            `Human moderator determination (${humanDecision}) logged via AI Safety Centre.`,
        }),
      });
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save decision.');
    }
  };

  const resolveAppeal = async (id: string, appealStatus: 'APPEAL_UPHELD' | 'APPEAL_OVERTURNED') => {
    setError(null);
    try {
      await apiRequest(`/ai-safety/${id}/appeal`, {
        method: 'POST',
        body: JSON.stringify({ appealStatus }),
      });
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resolve appeal.');
    }
  };

  const cases = data?.cases || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">AI Safety Centre</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          AI identifies and prioritizes potentially harmful content. Human moderators execute all
          final enforcement decisions and appeal reviews.
        </p>
      </div>

      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />

      {(loadError || error) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || error}
        </div>
      )}

      {loading && !data ? (
        <div className="konva-panel rounded-xl p-6 space-y-3">
          <div className="h-4 w-56 bg-white/10 rounded animate-pulse" />
          <div className="h-16 w-full bg-white/10 rounded animate-pulse" />
        </div>
      ) : cases.length === 0 ? (
        <div className="konva-panel rounded-xl p-8 text-center space-y-1.5">
          <div className="text-sm font-medium text-white">No AI Safety Cases Flagged</div>
          <p className="text-xs text-slate-400">
            There are currently no safety review cases in the queue.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {cases.map((c) => (
            <div key={c.id} className="konva-panel rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="text-xs font-mono text-[#20DDFB]">
                    {c.id} · {c.targetType} ({c.targetId}) · Author {c.authorHandle}
                  </div>
                  <div className="text-sm font-semibold text-white">
                    AI Priority Score: <span className="text-[#E52DEB] font-mono">{c.aiPriorityScore}/100</span>{' '}
                    · Category: {c.aiCategory}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{c.aiSummary}</p>
                </div>
                <div className="text-right text-xs">
                  <div
                    className={`font-semibold ${
                      c.humanDecision === 'PENDING_HUMAN_REVIEW'
                        ? 'text-amber-400'
                        : c.humanDecision === 'APPROVED_CLEAR'
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {c.humanDecision}
                  </div>
                  <div className="text-slate-400 font-mono mt-0.5">
                    Flagged {formatDateTime(c.flaggedAt)}
                  </div>
                </div>
              </div>

              {c.decidedByEmail && (
                <div className="p-3 rounded-lg bg-[#0D0D20] border border-slate-400/15 text-xs text-slate-300">
                  <strong className="text-white">Human Enforcement Audit:</strong> {c.decisionNotes} (
                  <span className="font-mono">{c.decidedByEmail}</span> · {formatDateTime(c.decidedAt)})
                </div>
              )}

              {c.appealStatus !== 'NONE' && (
                <div className="p-3 rounded-lg bg-[#171936] border border-[#762EFF]/35 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      Appeal Status: <span className="text-[#20DDFB]">{c.appealStatus}</span>
                    </span>
                    {canDecide && c.appealStatus === 'APPEAL_OPEN' && (
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => resolveAppeal(c.id, 'APPEAL_OVERTURNED')}
                          className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/30"
                        >
                          Overturn & Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveAppeal(c.id, 'APPEAL_UPHELD')}
                          className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-200 border border-rose-500/30"
                        >
                          Uphold Enforcement
                        </button>
                      </div>
                    )}
                  </div>
                  {c.appealReason && <div className="text-slate-300">User Appeal: {c.appealReason}</div>}
                </div>
              )}

              {canDecide && (
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-400/10">
                  <input
                    type="text"
                    value={notesById[c.id] || ''}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    placeholder="Enter human moderator rationale for audit trail..."
                    className="flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-xs text-white focus:outline-none focus:border-[#20DDFB]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => submitDecision(c.id, 'APPROVED_CLEAR')}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 border border-emerald-500/30"
                    >
                      Approve Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => submitDecision(c.id, 'ENFORCED_REMOVED')}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 border border-rose-500/30"
                    >
                      Enforce Removal
                    </button>
                    <button
                      type="button"
                      onClick={() => submitDecision(c.id, 'ESCALATED')}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 border border-amber-500/30"
                    >
                      Escalate
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
