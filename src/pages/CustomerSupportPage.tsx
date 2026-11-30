import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { SupportTicket } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface SupportResponse {
  tickets: SupportTicket[];
}

export function CustomerSupportPage() {
  const { data, refetch } = useApiQuery<SupportResponse>('/support');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('support:write');
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});

  const updateTicket = async (
    id: string,
    status: 'IN_PROGRESS' | 'RESOLVED',
    reply?: string
  ) => {
    await apiRequest(`/support/${id}/update`, {
      method: 'POST',
      body: JSON.stringify({ status, reply }),
    });
    await refetch();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Customer Support</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Account recovery requests, HIDIE delivery inquiries, and creator payout support tickets.
        </p>
      </div>

      <div className="space-y-4">
        {(data?.tickets || []).map((t) => (
          <div key={t.id} className="konva-panel rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-[#20DDFB]">
                  {t.ticketNumber} · {t.userHandle} ({t.requesterEmail})
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">{t.subject}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {t.category} · Priority {t.priority}
                </div>
              </div>
              <div className="text-right text-xs">
                <div
                  className={`font-semibold ${
                    t.status === 'RESOLVED' ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {t.status}
                </div>
                <div className="font-mono text-slate-400 mt-0.5">{formatDateTime(t.updatedAt)}</div>
              </div>
            </div>

            {t.lastReply && (
              <div className="p-3 rounded-lg bg-[#0D0D20] border border-slate-400/15 text-xs text-slate-300">
                <strong className="text-white">Latest Response:</strong> {t.lastReply}
              </div>
            )}

            {canWrite && (
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-400/10">
                <input
                  type="text"
                  value={replyDraft[t.id] || ''}
                  onChange={(e) => setReplyDraft((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  placeholder="Write agent reply or recovery confirmation..."
                  className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-xs text-white focus:outline-none focus:border-[#20DDFB]"
                />
                <button
                  type="button"
                  onClick={() => updateTicket(t.id, 'IN_PROGRESS', replyDraft[t.id])}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-[#171936] text-white border border-slate-400/20"
                >
                  Send Update
                </button>
                {t.status !== 'RESOLVED' && (
                  <button
                    type="button"
                    onClick={() => updateTicket(t.id, 'RESOLVED', replyDraft[t.id])}
                    className="px-3 py-2 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-200 border border-emerald-500/30"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
