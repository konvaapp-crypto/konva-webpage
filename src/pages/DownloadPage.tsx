import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, FileCheck2, ShieldCheck, Smartphone } from 'lucide-react';
import {
  detectMobilePlatform,
  DownloadSection,
  type DevicePlatform,
} from '../components/DownloadSection.tsx';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';
import type { PublicReleaseSummary } from '../types/index.ts';

interface HistoryItem extends PublicReleaseSummary {
  status: 'ACTIVE' | 'ARCHIVED';
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DownloadPage() {
  usePageMeta(
    'Download KONVA — Android & iPhone',
    'Choose Android or iPhone to download the official signed KONVA APK from Prestech Innovation, inspect SHA-256 checksums, and view release history.'
  );

  const [platform, setPlatform] = useState<DevicePlatform>(() => detectMobilePlatform());
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/public/releases/history?platform=android')
      .then((res) => (res.ok ? res.json() : { releases: [] }))
      .then((json: { releases?: HistoryItem[] }) => {
        setHistory(json.releases || []);
      })
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  }, []);

  const handleCopyHash = async (id: string, hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in frame
    }
  };

  return (
    <PublicLayout>
      {/* Unified Single-Page Phone-First Download Experience */}
      <section className="pt-8 pb-28 sm:py-16 px-4 sm:px-8">
        <div className="w-full max-w-5xl mx-auto space-y-8 sm:space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2.5 sm:space-y-3">
            <div className="text-xs font-medium tracking-wider uppercase text-[#E6C667]">
              Official KONVA Distribution
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
              Download KONVA
            </h1>
            <p className="text-xs sm:text-base text-zinc-300 leading-relaxed">
              Toggle between Android and iPhone to install the verified Android APK or check iOS
              launch status.
            </p>
          </div>

          <DownloadSection
            compact
            selectedPlatform={platform}
            onPlatformChange={setPlatform}
            showStickyMobileBar
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 pt-6 border-t border-white/10">
            <div className="lg:col-span-6 konva-obsidian-glass rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <Smartphone className="w-4 h-4 text-[#E6C667]" />
                <span>How to Install on Your Phone</span>
              </div>
              <ol className="space-y-3 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[#E6C667] font-semibold">01.</span>
                  <span>
                    Tap <strong>Android</strong> above and press <strong>DOWNLOAD APK</strong> to
                    save the signed <code className="text-white font-mono">.apk</code> file.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[#E6C667] font-semibold">02.</span>
                  <span>
                    Tap the downloaded file in your browser bar or open your phone’s{' '}
                    <strong>Downloads</strong> folder.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[#E6C667] font-semibold">03.</span>
                  <span>
                    Allow installs from your browser if prompted, then tap <strong>Install</strong>.
                  </span>
                </li>
              </ol>
            </div>

            <div className="lg:col-span-6 konva-obsidian-glass rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-[#E6C667]" />
                <span>Package Verification &amp; Security</span>
              </div>
              <div className="space-y-2.5 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Only release-signed KONVA APKs are served; debug or tampered packages are
                    blocked automatically.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <FileCheck2 className="w-4 h-4 text-[#E6C667] shrink-0 mt-0.5" />
                  <span>
                    Verify the SHA-256 digest shown on the Android card against your downloaded
                    file.
                  </span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-black/55 border border-white/10 font-mono text-[11px] text-zinc-300 overflow-x-auto">
                sha256sum konva-release.apk
              </div>
            </div>

            <div className="lg:col-span-12 konva-obsidian-glass rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Android Release History
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Verified signed Android releases published via the KONVA release pipeline.
                  </p>
                </div>
                <span className="text-xs text-zinc-400 font-mono">
                  {history.length} release(s)
                </span>
              </div>

              {loadingHistory ? (
                <div className="py-3 text-xs text-zinc-400">Loading release history...</div>
              ) : history.length === 0 ? (
                <div className="py-3 text-xs text-zinc-400">
                  No archived or published Android releases are currently listed in storage.
                </div>
              ) : (
                <>
                  <div className="md:hidden space-y-3 border-t border-white/10 pt-3">
                    {history.map((rel) => (
                      <div
                        key={rel.id}
                        className="p-3.5 rounded-xl bg-black/50 border border-white/10 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-white">
                            v{rel.versionName} ({rel.versionCode})
                          </span>
                          <span className="text-[#E6C667] font-medium">
                            {rel.channel} · {rel.status}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-zinc-400 font-mono">
                          <span>Size: {formatSize(rel.fileSizeBytes)}</span>
                          {rel.sha256 && (
                            <button
                              type="button"
                              onClick={() => handleCopyHash(rel.id, rel.sha256)}
                              className="inline-flex items-center gap-1 text-[#F0D788] py-1 px-2 rounded hover:bg-white/5"
                            >
                              {copiedId === rel.id ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedId === rel.id ? 'Copied' : 'SHA-256'}</span>
                            </button>
                          )}
                        </div>
                        {rel.releaseNotes && (
                          <p className="text-zinc-300 leading-relaxed">{rel.releaseNotes}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="hidden md:block overflow-x-auto border-t border-white/10 pt-2">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 text-zinc-400">
                        <tr>
                          <th className="py-3 pr-4 font-medium">Version</th>
                          <th className="py-3 px-4 font-medium">Channel</th>
                          <th className="py-3 px-4 font-medium">Size</th>
                          <th className="py-3 px-4 font-medium">SHA-256</th>
                          <th className="py-3 pl-4 font-medium">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/8">
                        {history.map((rel) => (
                          <tr key={rel.id}>
                            <td className="py-3 pr-4 font-mono text-white whitespace-nowrap">
                              v{rel.versionName} ({rel.versionCode})
                            </td>
                            <td className="py-3 px-4 text-[#E6C667] font-medium whitespace-nowrap">
                              {rel.channel} · {rel.status}
                            </td>
                            <td className="py-3 px-4 font-mono text-zinc-300 whitespace-nowrap">
                              {formatSize(rel.fileSizeBytes)}
                            </td>
                            <td className="py-3 px-4 font-mono text-zinc-400 max-w-[180px] truncate">
                              {rel.sha256}
                            </td>
                            <td className="py-3 pl-4 text-zinc-300">{rel.releaseNotes}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
