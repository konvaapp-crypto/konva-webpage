import React, { useState } from 'react';
import { Eye, Lock, ShieldCheck } from 'lucide-react';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { ParentalInvestigation } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface ParentalResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  investigations: ParentalInvestigation[];
  policyDisclosure: string;
}

export function ParentalControlPage() {
  const { data, loading, error: loadError, refetch } =
    useApiQuery<ParentalResponse>('/parental-control');
  const [targetHandle, setTargetHandle] = useState('');
  const [guardianReference, setGuardianReference] = useState('');
  const [investigationReason, setInvestigationReason] = useState('');
  const [disclosureConfirmed, setDisclosureConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspectedCase, setInspectedCase] = useState<ParentalInvestigation | null>(null);

  const handleOpenInvestigation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/parental-control/investigations', {
        method: 'POST',
        body: JSON.stringify({
          targetHandle,
          guardianReference,
          investigationReason,
          disclosureConfirmed,
        }),
      });
      setTargetHandle('');
      setGuardianReference('');
      setInvestigationReason('');
      setDisclosureConfirmed(false);
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open investigation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInspect = async (inv: ParentalInvestigation) => {
    setError(null);
    try {
      const res = await apiRequest<{ investigation: ParentalInvestigation }>(
        `/parental-control/investigations/${inv.id}/inspect`,
        {
          method: 'POST',
          body: JSON.stringify({ note: 'Super Admin inspected preserved safety inbox snapshot.' }),
        }
      );
      setInspectedCase(res.investigation);
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect record.');
    }
  };

  const handleCloseInvestigation = async (inv: ParentalInvestigation) => {
    setError(null);
    try {
      await apiRequest(`/parental-control/investigations/${inv.id}/close`, {
        method: 'POST',
        body: JSON.stringify({ closureNote: 'Review completed and archived by Super Admin.' }),
      });
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to close investigation.');
    }
  };

  const investigations = data?.investigations || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E52DEB]">
            <Lock className="w-3.5 h-3.5" />
            <span>Super Admin Exclusive Governance</span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-white mt-0.5">
            Parental Control & Safety Investigations
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {data?.policyDisclosure ||
              'Authorized safety-related inbox investigations require mandatory documented cause and full audit logging.'}
          </p>
        </div>
      </div>

      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />

      {(loadError || error) && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* New Investigation Form */}
        <form
          onSubmit={handleOpenInvestigation}
          className="lg:col-span-5 konva-panel rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="w-4 h-4 text-[#20DDFB]" />
            <span>Open Authorized Investigation</span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Target Account Handle</label>
            <input
              type="text"
              required
              value={targetHandle}
              onChange={(e) => setTargetHandle(e.target.value)}
              placeholder="@handle"
              className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Verified Guardian / Legal Directive Reference
            </label>
            <input
              type="text"
              required
              value={guardianReference}
              onChange={(e) => setGuardianReference(e.target.value)}
              placeholder="e.g. Verified Guardian Request #GR-2026-41"
              className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Mandatory Investigation Reason (min 15 characters)
            </label>
            <textarea
              required
              rows={3}
              value={investigationReason}
              onChange={(e) => setInvestigationReason(e.target.value)}
              placeholder="Document specific minor-safety justification..."
              className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={disclosureConfirmed}
              onChange={(e) => setDisclosureConfirmed(e.target.checked)}
              className="mt-0.5 accent-[#E52DEB]"
            />
            <span>
              Confirm applicable safety-monitoring practice disclosure is active for this account
              under KONVA Privacy Policy.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white konva-primary-btn disabled:opacity-50"
          >
            {submitting ? 'Logging Authorization...' : 'Authorize & Log Investigation'}
          </button>
        </form>

        {/* Investigations Registry & Complete Access History */}
        <div className="lg:col-span-7 space-y-4">
          {loading && !data ? (
            <div className="konva-panel rounded-xl p-6 space-y-3">
              <div className="h-4 w-56 bg-white/10 rounded animate-pulse" />
              <div className="h-14 w-full bg-white/10 rounded animate-pulse" />
            </div>
          ) : investigations.length === 0 ? (
            <div className="konva-panel rounded-xl p-8 text-center space-y-1.5">
              <div className="text-sm font-medium text-white">No Active Investigations</div>
              <p className="text-xs text-slate-400">
                Authorized Super Admin parental safety cases logged via this form or Supabase will
                appear here with immutable access history.
              </p>
            </div>
          ) : (
            investigations.map((inv) => (
              <div key={inv.id} className="konva-panel rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#20DDFB]">
                      {inv.caseReference} · {inv.targetHandle} · {inv.status}
                    </div>
                    <div className="text-sm font-semibold text-white mt-0.5">
                      {inv.guardianReference}
                    </div>
                    <p className="text-xs text-slate-300 mt-1">{inv.investigationReason}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleInspect(inv)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#171936] hover:bg-[#21244D] text-white border border-slate-400/20 inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#E52DEB]" />
                      <span>Inspect Snapshot (Audited)</span>
                    </button>
                    {inv.status === 'ACTIVE_REVIEW' && (
                      <button
                        type="button"
                        onClick={() => handleCloseInvestigation(inv)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/30"
                      >
                        Close Case
                      </button>
                    )}
                  </div>
                </div>

                {inspectedCase?.id === inv.id && (
                  <div className="p-3.5 rounded-lg bg-[#0D0D20] border border-[#E52DEB]/30 text-xs text-slate-200 space-y-1">
                    <div className="font-semibold text-[#E52DEB]">Preserved Safety Snapshot</div>
                    <div>{inspectedCase.previewTranscriptSummary}</div>
                  </div>
                )}

                <div className="border-t border-slate-400/10 pt-3 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400">
                    Complete Access History ({inv.accessEvents.length})
                  </div>
                  {inv.accessEvents.map((ev, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300"
                    >
                      <span>
                        <strong className="text-white">{ev.action}</strong> · {ev.notes}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {ev.actorEmail} · {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
