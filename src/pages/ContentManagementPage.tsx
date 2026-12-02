import { useState } from 'react';
import { ExternalLink, Lock, ShieldCheck } from 'lucide-react';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import {
  useSecureSupabaseMedia,
  type SignedMediaEntry,
} from '../hooks/useSecureSupabaseMedia.ts';
import { apiRequest } from '../services/api.ts';
import type { PlatformContentItem } from '../types/index.ts';
import { formatDateTime, formatNumber } from '../utils/format.ts';

interface ContentResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  items: PlatformContentItem[];
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ContentManagementPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<ContentResponse>('/content');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('content:write');
  const {
    requestSignedUrl,
    isLoadingPath,
    error: mediaError,
    clearError: clearMediaError,
  } = useSecureSupabaseMedia();

  const [plugAgeConfirmed, setPlugAgeConfirmed] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activeMedia, setActiveMedia] = useState<{
    item: PlatformContentItem;
    entry: SignedMediaEntry;
  } | null>(null);

  const setVisibility = async (id: string, visibility: 'PUBLIC' | 'RESTRICTED' | 'REMOVED') => {
    setActionError(null);
    try {
      await apiRequest(`/content/${id}/action`, {
        method: 'POST',
        body: JSON.stringify({ visibility }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update content visibility.');
    }
  };

  const handleRetrieveMedia = async (item: PlatformContentItem) => {
    clearMediaError();
    const bucket = item.storageBucket || 'posts';
    const objectPath = item.storagePath || `content/${item.id}`;
    const entry = await requestSignedUrl({
      bucket,
      objectPath,
      expiresInSeconds: 120,
      context: {
        contentItem: item,
        plugAgeConfirmed: bucket === 'plug' ? plugAgeConfirmed : undefined,
      },
    });
    if (entry) {
      setActiveMedia({ item, entry });
    }
  };

  const columns: ColumnDef<PlatformContentItem>[] = [
    {
      key: 'summary',
      header: 'Content Item',
      render: (c) => (
        <div>
          <div className="font-medium text-white">{c.summary}</div>
          <div className="text-xs text-slate-400">
            {c.authorHandle} · {c.type} · Bucket: <span className="font-mono">{c.storageBucket || 'posts'}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'visibility',
      header: 'Visibility',
      render: (c) => (
        <span
          className={`text-xs font-semibold ${
            c.visibility === 'PUBLIC'
              ? 'text-emerald-400'
              : c.visibility === 'RESTRICTED'
                ? 'text-amber-400'
                : 'text-rose-400'
          }`}
        >
          {c.visibility}
        </span>
      ),
    },
    {
      key: 'views',
      header: 'Views',
      align: 'right',
      render: (c) => <span className="font-mono">{formatNumber(c.viewsCount)}</span>,
    },
    {
      key: 'flags',
      header: 'Flags',
      align: 'right',
      render: (c) => <span className="font-mono">{c.flagsCount}</span>,
    },
    {
      key: 'created',
      header: 'Published',
      render: (c) => <span className="text-xs font-mono text-slate-400">{formatDateTime(c.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => {
        const bucket = c.storageBucket || 'posts';
        const objectPath = c.storagePath || `content/${c.id}`;
        const signing = isLoadingPath(bucket, objectPath);

        return (
          <div className="inline-flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={signing}
              onClick={() => void handleRetrieveMedia(c)}
              className="px-2.5 py-1 rounded text-xs bg-[#171936] hover:bg-[#21244D] text-[#20DDFB] border border-[#20DDFB]/30 inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Lock className="w-3 h-3" />
              <span>{signing ? 'Authorizing...' : 'Signed URL'}</span>
            </button>
            {canWrite ? (
              <>
                {c.visibility !== 'PUBLIC' && (
                  <button
                    type="button"
                    onClick={() => setVisibility(c.id, 'PUBLIC')}
                    className="px-2.5 py-1 rounded text-xs bg-emerald-500/15 text-emerald-200 border border-emerald-500/30"
                  >
                    Publish
                  </button>
                )}
                {c.visibility !== 'RESTRICTED' && (
                  <button
                    type="button"
                    onClick={() => setVisibility(c.id, 'RESTRICTED')}
                    className="px-2.5 py-1 rounded text-xs bg-amber-500/15 text-amber-200 border border-amber-500/30"
                  >
                    Restrict
                  </button>
                )}
                {c.visibility !== 'REMOVED' && (
                  <button
                    type="button"
                    onClick={() => setVisibility(c.id, 'REMOVED')}
                    className="px-2.5 py-1 rounded text-xs bg-rose-500/15 text-rose-200 border border-rose-500/30"
                  >
                    Remove
                  </button>
                )}
              </>
            ) : (
              <span className="text-xs text-slate-500 self-center">Read-only</span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Content Management</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Oversees posts, reels, and audio drops backed by Supabase Storage via authorization-checked signed URLs.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={plugAgeConfirmed}
            onChange={(e) => setPlugAgeConfirmed(e.target.checked)}
            className="accent-[#E52DEB]"
          />
          <span>Confirm 18+ compliance for Plug bucket retrieval</span>
        </label>
      </div>

      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />

      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}

      {mediaError && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 flex items-center justify-between gap-3">
          <span>
            <strong className="font-mono">[{mediaError.code}]</strong> {mediaError.message}
          </span>
          <button
            type="button"
            onClick={clearMediaError}
            className="text-rose-200 hover:text-white underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeMedia && isSafeHttpUrl(activeMedia.entry.signedUrl) && (
        <div className="konva-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 border border-[#20DDFB]/30">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#20DDFB]">
              <ShieldCheck className="w-4 h-4" />
              <span>Authorized Signed Media URL Ready ({activeMedia.entry.expiresInSeconds}s TTL)</span>
            </div>
            <div className="text-xs text-slate-300 truncate">
              {activeMedia.item.summary} ·{' '}
              <span className="font-mono text-slate-400">
                {activeMedia.entry.bucket}/{activeMedia.entry.objectPath}
              </span>
            </div>
          </div>
          <a
            href={activeMedia.entry.signedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#171936] hover:bg-[#21244D] text-white border border-[#20DDFB]/40 inline-flex items-center gap-1.5"
          >
            <span>Open Media</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      <DataTable rows={data?.items || []} columns={columns} rowKey={(c) => c.id} loading={loading} />
    </div>
  );
}
