import React, { useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Download,
  FileArchive,
  HardDrive,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { StatTile } from '../components/StatTile.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { AppRelease } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

interface ReleasesResponse {
  releases: AppRelease[];
  supabaseConfigured: boolean;
  bucketName: string;
  expectedPackageId: string;
  analyticsSummary: {
    totalDownloads: number;
    successfulDownloads: number;
    failedDownloads: number;
  };
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function AppReleaseManagementPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<ReleasesResponse>('/releases');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('releases:write');

  const [showUpload, setShowUpload] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [apkBase64, setApkBase64] = useState('');
  const [computedSha256, setComputedSha256] = useState('');
  const [versionName, setVersionName] = useState('2.15.0');
  const [versionCode, setVersionCode] = useState('21500');
  const [minAndroidVersion, setMinAndroidVersion] = useState('Android 8.0 (API 26)');
  const [packageId, setPackageId] = useState('com.prestech.konva');
  const [signingCertSha256, setSigningCertSha256] = useState('');
  const [channel, setChannel] = useState<'STABLE' | 'BETA'>('STABLE');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [isDebugBuild, setIsDebugBuild] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      setApkBase64('');
      setComputedSha256('');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('APK exceeds 50 MB inline portal upload cap. Upload larger binaries via Supabase bucket sync.');
      return;
    }

    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    setSelectedFile(file);
    setComputedSha256(hex);
    setApkBase64(arrayBufferToBase64(buffer));
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !apkBase64) {
      setError('Select a signed Android .apk file to upload.');
      return;
    }

    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ release: AppRelease; storageTarget: string }>('/releases/upload', {
        method: 'POST',
        body: JSON.stringify({
          fileName: selectedFile.name,
          apkBase64,
          packageId: packageId || data?.expectedPackageId || 'com.prestech.konva',
          versionName,
          versionCode: Number(versionCode),
          minAndroidVersion,
          releaseNotes,
          channel,
          signingCertSha256,
          isDebugBuild,
          publishImmediately,
        }),
      });
      setNotice(
        `Release v${res.release.versionName} (${res.release.versionCode}) validated & saved (${res.storageTarget}).`
      );
      setShowUpload(false);
      setSelectedFile(null);
      setApkBase64('');
      setComputedSha256('');
      setReleaseNotes('');
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Release validation or upload failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id: string, status: 'ACTIVE' | 'UNPUBLISHED' | 'ARCHIVED') => {
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/releases/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setNotice(`Release ${id} updated to ${status}.`);
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update release status.');
    }
  };

  const columns: ColumnDef<AppRelease>[] = [
    {
      key: 'release',
      header: 'Build & Metadata',
      render: (r) => (
        <div className="space-y-1">
          <div className="font-mono text-xs text-white flex flex-wrap items-center gap-2">
            <span>
              v{r.versionName} (Code {r.versionCode})
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-300">{r.packageId}</span>
          </div>
          <div className="text-xs text-slate-300 max-w-md">{r.releaseNotes}</div>
          <div className="font-mono text-[11px] text-slate-400">
            {r.storageBucket}/{r.storagePath} · {formatBytes(r.fileSizeBytes)} · {r.minAndroidVersion}
          </div>
          {r.sha256 && (
            <div className="font-mono text-[11px] text-[#20DDFB] truncate max-w-md" title={r.sha256}>
              SHA-256: {r.sha256}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'channel',
      header: 'Channel & Signature',
      render: (r) => (
        <div className="space-y-1 text-xs">
          <div className="text-[#20DDFB] font-semibold">{r.channel}</div>
          <div className={r.signatureVerified ? 'text-emerald-300' : 'text-amber-300'}>
            {r.signatureVerified ? 'Signed Release Verified' : 'Awaiting Signed Binary'}
          </div>
        </div>
      ),
    },
    {
      key: 'downloads',
      header: 'Downloads',
      align: 'right',
      render: (r) => (
        <div className="font-mono text-xs tabular-nums">
          <div className="text-white">{r.totalDownloads.toLocaleString()}</div>
          <div className="text-[11px] text-slate-400">
            {r.successfulDownloads} ok · {r.failedDownloads} err
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <span
          className={`text-xs font-semibold ${
            r.status === 'ACTIVE'
              ? 'text-emerald-400'
              : r.status === 'UNPUBLISHED'
                ? 'text-amber-400'
                : 'text-slate-400'
          }`}
        >
          {r.status}
        </span>
      ),
    },
    {
      key: 'published',
      header: 'Published',
      render: (r) => (
        <span className="text-xs font-mono text-slate-400">{formatDateTime(r.publishedAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Release Control',
      align: 'right',
      render: (r) =>
        canWrite ? (
          <div className="inline-flex flex-wrap justify-end gap-2">
            {r.status !== 'ACTIVE' && (
              <button
                type="button"
                onClick={() => updateStatus(r.id, 'ACTIVE')}
                className="px-2.5 py-1 rounded text-xs bg-emerald-500/15 text-emerald-200 border border-emerald-500/30 hover:bg-emerald-500/25"
              >
                Publish
              </button>
            )}
            {r.status === 'ACTIVE' && (
              <button
                type="button"
                onClick={() => updateStatus(r.id, 'UNPUBLISHED')}
                className="px-2.5 py-1 rounded text-xs bg-amber-500/15 text-amber-200 border border-amber-500/30 hover:bg-amber-500/25"
              >
                Unpublish
              </button>
            )}
            {r.status !== 'ARCHIVED' && (
              <button
                type="button"
                onClick={() => updateStatus(r.id, 'ARCHIVED')}
                className="px-2.5 py-1 rounded text-xs bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10 inline-flex items-center gap-1"
              >
                <Archive className="w-3 h-3" />
                Archive
              </button>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-500">Read-only</span>
        ),
    },
  ];

  const stats = data?.analyticsSummary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">App Release Management</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Validate signed Android APKs, enforce signing identity & package checks, and publish
            public releases to Supabase Storage ({data?.bucketName || 'konva-releases'}).
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setShowUpload((v) => !v);
              setError(null);
            }}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold text-white konva-primary-btn inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>{showUpload ? 'Close Upload Form' : 'Upload Signed APK'}</span>
          </button>
        )}
      </div>

      {/* Download & Storage Analytics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Total APK Downloads"
          value={loading && !data ? '...' : String(stats?.totalDownloads ?? 0)}
          meta="Tracked on download trigger"
          accent="cyan"
        />
        <StatTile
          label="Successful Downloads"
          value={loading && !data ? '...' : String(stats?.successfulDownloads ?? 0)}
          meta={`${stats?.failedDownloads ?? 0} failed requests`}
          accent="emerald"
        />
        <StatTile
          label="Expected Package ID"
          value={data?.expectedPackageId || 'com.prestech.konva'}
          meta="Verified on every APK upload"
          accent="purple"
        />
        <StatTile
          label="Supabase Release Bucket"
          value={
            loading && !data
              ? '...'
              : data?.supabaseConfigured
                ? 'Connected'
                : 'Not Connected'
          }
          meta={`Bucket: ${data?.bucketName || 'konva-releases'}`}
          accent={data?.supabaseConfigured ? 'emerald' : 'amber'}
        />
      </div>

      {notice && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {(loadError || error) && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{loadError || error}</span>
        </div>
      )}

      {showUpload && canWrite && (
        <form onSubmit={handleUploadSubmit} className="konva-panel rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Upload & Validate Signed Android Release
              </h3>
              <p className="text-xs text-slate-400">
                Debug APKs, mismatched application IDs, missing manifests, or duplicate version
                codes are rejected server-side.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#20DDFB]">
              <ShieldCheck className="w-4 h-4" />
              Server Signing Gate Active
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Signed Android APK File (.apk)
              </label>
              <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0D0D20] border border-dashed border-white/20 hover:border-[#20DDFB]/60 cursor-pointer transition-colors">
                <span className="flex items-center gap-3 text-xs text-slate-200">
                  <FileArchive className="w-5 h-5 text-[#20DDFB] shrink-0" />
                  <span>
                    {selectedFile
                      ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                      : 'Choose release-signed .apk package...'}
                  </span>
                </span>
                <span className="text-xs text-[#20DDFB] font-medium whitespace-nowrap">
                  Browse File
                </span>
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {computedSha256 && (
                <div className="mt-2 text-[11px] font-mono text-emerald-300 break-all">
                  Calculated SHA-256: {computedSha256}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Version Name</label>
              <input
                type="text"
                required
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                placeholder="2.15.0"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-white/15 text-sm text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Version Code</label>
              <input
                type="number"
                min={1}
                required
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                placeholder="21500"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-white/15 text-sm text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Release Channel
              </label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'STABLE' | 'BETA')}
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-white/15 text-sm text-white"
              >
                <option value="STABLE">STABLE (Public Download Page)</option>
                <option value="BETA">BETA (Staged Testing)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Android Package / Application ID
              </label>
              <input
                type="text"
                required
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-white/15 text-sm text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Minimum Android Version
              </label>
              <input
                type="text"
                required
                value={minAndroidVersion}
                onChange={(e) => setMinAndroidVersion(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Signing Certificate SHA-256 (64 hex chars)
              </label>
              <input
                type="text"
                required
                value={signingCertSha256}
                onChange={(e) => setSigningCertSha256(e.target.value)}
                placeholder="Enter 64-character release cert fingerprint"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-white/15 text-xs text-white font-mono"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-300 mb-1">Release Notes</label>
              <textarea
                rows={3}
                required
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="Summarize fixes, performance improvements, and feature updates included in this release..."
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-white/15 text-sm text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                  className="accent-[#762EFF]"
                />
                <span>Publish immediately after server validation</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDebugBuild}
                  onChange={(e) => setIsDebugBuild(e.target.checked)}
                  className="accent-rose-500"
                />
                <span>Mark as debug build (blocked from public release)</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedFile}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white konva-primary-btn disabled:opacity-50"
            >
              {submitting ? 'Validating & Uploading...' : 'Validate & Upload Release'}
            </button>
          </div>
        </form>
      )}

      <div className="konva-panel rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
        <div className="flex items-center gap-3">
          <HardDrive className="w-4 h-4 text-[#20DDFB] shrink-0" />
          <span>
            Bucket hierarchy: <code className="text-white">android/stable/</code> ·{' '}
            <code className="text-white">android/beta/</code> ·{' '}
            <code className="text-white">android/archive/</code>
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-400">
          <Download className="w-3.5 h-3.5 text-[#E52DEB]" />
          <span>Public download page updates automatically when an Active Stable APK is published.</span>
        </div>
      </div>

      <DataTable
        rows={data?.releases || []}
        columns={columns}
        rowKey={(r) => r.id}
        loading={loading}
      />
    </div>
  );
}
