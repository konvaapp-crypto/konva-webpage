import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Info,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { PublicReleaseSummary } from '../types/index.ts';

interface LatestReleaseApiResponse {
  available: boolean;
  platform: 'ANDROID';
  channel: string;
  supabaseConfigured?: boolean;
  reason?: string;
  message?: string;
  release: PublicReleaseSummary | null;
}

export type DevicePlatform = 'android' | 'iphone';

export function detectMobilePlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'android';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iphone';
  return 'android';
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatReleaseDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function AndroidLogoIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4483-.9993.9993-.9993c.5511 0 .9993.4483.9993.9993.0001.5511-.4482.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4483.9993.9993 0 .5511-.4483.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5902 8.2439 13.8533 7.8508 12 7.8508s-3.5902.3931-5.1367 1.0989L4.841 5.4467a.4161.4161 0 00-.5677-.1521.4157.4157 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3435-4.1021-2.6892-7.5743-6.1185-9.4396" />
    </svg>
  );
}

export function AppleLogoIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

interface DownloadSectionProps {
  compact?: boolean;
  selectedPlatform?: DevicePlatform;
  onPlatformChange?: (platform: DevicePlatform) => void;
  showStickyMobileBar?: boolean;
}

export function DownloadSection({
  compact = false,
  selectedPlatform,
  onPlatformChange,
  showStickyMobileBar = false,
}: DownloadSectionProps) {
  const [internalPlatform, setInternalPlatform] = useState<DevicePlatform>(() =>
    detectMobilePlatform()
  );
  const activePlatform = selectedPlatform ?? internalPlatform;
  const setActivePlatform = (p: DevicePlatform) => {
    if (onPlatformChange) {
      onPlatformChange(p);
    } else {
      setInternalPlatform(p);
    }
  };

  const [data, setData] = useState<LatestReleaseApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [copiedSha, setCopiedSha] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const loadLatestRelease = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch('/api/public/releases/latest?platform=android&channel=stable');
      if (!res.ok) {
        throw new Error(`Unable to retrieve release metadata (${res.status}).`);
      }
      const json = (await res.json()) as LatestReleaseApiResponse;
      setData(json);
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : 'Unable to reach KONVA release service.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLatestRelease();
  }, [loadLatestRelease]);

  const handleDownloadApk = async () => {
    if (!data?.available || !data.release) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch(
        `/api/public/releases/${encodeURIComponent(data.release.id)}/download`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );
      const json = (await res.json()) as { downloadUrl?: string; error?: string; fileName?: string };
      if (!res.ok || !json.downloadUrl) {
        throw new Error(json.error || 'Unable to generate secure APK download link.');
      }

      const link = document.createElement('a');
      link.href = json.downloadUrl;
      link.download = json.fileName || data.release.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDownloadStarted(true);
      setGuideOpen(true);
      void loadLatestRelease();
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'APK download failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopySha = async (sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const release = data?.release || null;
  const isAvailable = Boolean(data?.available && release);

  const cardBody = (
    <div className="space-y-5 sm:space-y-7">
      {/* Thumb-Friendly Platform Toggle Switcher (Android vs iPhone) */}
      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label="Choose device platform"
          className="w-full max-w-md sm:w-auto grid grid-cols-2 sm:inline-flex p-1.5 rounded-2xl bg-[#13142C] border border-white/10 gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePlatform === 'android'}
            onClick={() => setActivePlatform('android')}
            className={`min-h-[48px] px-3 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] ${
              activePlatform === 'android'
                ? 'bg-gradient-to-r from-[#762EFF] to-[#E52DEB] text-white shadow-lg'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <AndroidLogoIcon className="w-4 h-4 shrink-0" />
            <span>Android</span>
            <span
              className={`text-[10px] font-medium ${
                activePlatform === 'android' ? 'text-white/90' : 'text-emerald-400'
              }`}
            >
              · {isAvailable ? 'Live' : 'APK'}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activePlatform === 'iphone'}
            onClick={() => setActivePlatform('iphone')}
            className={`min-h-[48px] px-3 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] ${
              activePlatform === 'iphone'
                ? 'bg-gradient-to-r from-[#762EFF] to-[#E52DEB] text-white shadow-lg'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <AppleLogoIcon className="w-4 h-4 shrink-0" />
            <span>iPhone</span>
            <span
              className={`text-[10px] font-medium ${
                activePlatform === 'iphone' ? 'text-white/90' : 'text-[#E52DEB]'
              }`}
            >
              · Soon
            </span>
          </button>
        </div>
      </div>

      {/* Active Platform Card */}
      {activePlatform === 'android' ? (
        <div
          role="tabpanel"
          aria-label="Android APK download"
          className="max-w-2xl mx-auto konva-panel rounded-2xl p-5 sm:p-8 flex flex-col justify-between gap-5 sm:gap-6 border border-[#20DDFB]/25"
        >
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#20DDFB]/15 text-[#20DDFB] flex items-center justify-center shrink-0">
                  <AndroidLogoIcon className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                    KONVA for Android
                  </h3>
                  <div className="text-xs font-medium text-slate-400">
                    Official Signed APK · Direct Phone Install
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-semibold tracking-wide self-start sm:self-auto shrink-0 ${
                  isAvailable ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {loading ? 'CHECKING...' : isAvailable ? 'AVAILABLE NOW' : 'RELEASE PENDING'}
              </span>
            </div>

            {loading ? (
              <div className="space-y-3 py-3">
                <div className="h-4 w-44 bg-white/10 rounded animate-pulse" />
                <div className="h-12 w-full bg-white/10 rounded-xl animate-pulse" />
                <div className="h-4 w-3/4 bg-white/10 rounded animate-pulse" />
              </div>
            ) : fetchError ? (
              <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{fetchError}</span>
              </div>
            ) : isAvailable && release ? (
              <div className="space-y-4">
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 text-xs border-y border-white/10 py-4">
                  <div>
                    <dt className="text-slate-400">Version</dt>
                    <dd className="font-mono font-semibold text-white mt-0.5">
                      v{release.versionName} ({release.versionCode})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">File Size</dt>
                    <dd className="font-mono font-semibold text-white mt-0.5">
                      {formatFileSize(release.fileSizeBytes)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Released</dt>
                    <dd className="font-mono text-slate-200 mt-0.5">
                      {formatReleaseDate(release.publishedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Android</dt>
                    <dd className="text-slate-200 mt-0.5">{release.minAndroidVersion}</dd>
                  </div>
                </dl>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#20DDFB]" />
                      <span>SHA-256 Verification</span>
                    </span>
                    {release.sha256 && (
                      <button
                        type="button"
                        onClick={() => handleCopySha(release.sha256)}
                        className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium text-[#20DDFB] hover:text-white hover:bg-white/5 inline-flex items-center gap-1.5"
                      >
                        {copiedSha ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedSha ? 'Copied' : 'Copy Hash'}</span>
                      </button>
                    )}
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0D0D20] border border-white/10 font-mono text-[11px] text-slate-300 break-all">
                    {release.sha256 || 'Verified via Supabase release manifest'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#0D0D20] border border-white/10 space-y-2 text-xs">
                <div className="font-semibold text-amber-300 flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>No Published Stable APK Available Yet</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {data?.message ||
                    'A verified, release-signed Android APK has not been published to Supabase Storage yet. Once published by an authorized KONVA administrator, it will appear here automatically.'}
                </p>
              </div>
            )}

            {downloadError && (
              <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{downloadError}</span>
              </div>
            )}

            {downloadStarted && (
              <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-100 space-y-1.5">
                <div className="font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>APK Download Started</span>
                </div>
                <p className="text-emerald-100/90 leading-relaxed">
                  Tap the downloaded <code className="font-mono">.apk</code> notification on your
                  phone, allow installs from your browser if prompted, and confirm{' '}
                  <strong>Install</strong>.
                </p>
              </div>
            )}
          </div>

          <div className="pt-1 space-y-3">
            {isAvailable ? (
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadApk}
                className="w-full min-h-[54px] py-3.5 px-5 rounded-xl text-sm sm:text-base font-semibold text-white konva-primary-btn inline-flex items-center justify-center gap-2.5 disabled:opacity-50"
              >
                <Download className="w-5 h-5" />
                <span>
                  {downloading
                    ? 'Preparing APK Download...'
                    : `DOWNLOAD APK (${formatFileSize(release!.fileSizeBytes)})`}
                </span>
              </button>
            ) : (
              <div className="w-full min-h-[50px] py-3.5 px-4 rounded-xl text-xs font-medium text-slate-400 bg-[#0D0D20] border border-white/10 flex items-center justify-center text-center">
                Android APK Download Unavailable Until Signed Release Is Published
              </div>
            )}

            {/* Inline Quick Install Guide for Phone Users */}
            <div className="rounded-xl bg-[#0D0D20]/70 border border-white/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setGuideOpen((v) => !v)}
                aria-expanded={guideOpen}
                className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-xs font-medium text-slate-300 hover:text-white transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Smartphone className="w-3.5 h-3.5 text-[#20DDFB]" />
                  <span>Quick Phone Install Guide (3 steps)</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    guideOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {guideOpen && (
                <ol className="px-4 pb-3.5 pt-1 space-y-2 text-xs text-slate-300 border-t border-white/10">
                  <li>
                    <strong className="text-[#20DDFB] font-mono mr-1.5">1.</strong>
                    Tap <strong>DOWNLOAD APK</strong> above to save the signed package to your phone.
                  </li>
                  <li>
                    <strong className="text-[#20DDFB] font-mono mr-1.5">2.</strong>
                    Open the file from your browser notification or <strong>Downloads</strong> app.
                  </li>
                  <li>
                    <strong className="text-[#20DDFB] font-mono mr-1.5">3.</strong>
                    Allow installs from this browser if Android asks, then tap{' '}
                    <strong>Install</strong>.
                  </li>
                </ol>
              )}
            </div>

            <p className="text-[11px] text-slate-400 text-center">
              Free download · No account required · Verified signed APK
            </p>
          </div>
        </div>
      ) : (
        <div
          role="tabpanel"
          aria-label="iPhone iOS status"
          className="max-w-2xl mx-auto konva-panel rounded-2xl p-5 sm:p-8 flex flex-col justify-between gap-5 sm:gap-6 border border-[#E52DEB]/25"
        >
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                  <AppleLogoIcon className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                    KONVA for iPhone
                  </h3>
                  <div className="text-xs font-medium text-slate-400">Apple iOS Application</div>
                </div>
              </div>
              <span className="text-xs font-semibold tracking-wide text-[#E52DEB] self-start sm:self-auto shrink-0">
                COMING SOON
              </span>
            </div>

            <div className="space-y-3.5 border-y border-white/10 py-5">
              <p className="text-base font-medium text-white">KONVA for iPhone is on its way.</p>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Our team at Prestech Innovation is preparing the native iOS experience for Apple
                devices. Using an Android phone? Switch the toggle above to <strong>Android</strong>{' '}
                to download today.
              </p>
              <div className="flex items-center gap-2.5 text-xs text-slate-400 pt-1">
                <Smartphone className="w-4 h-4 text-[#762EFF] shrink-0" />
                <span>Native iOS App Store release planned — no sideload package required.</span>
              </div>
            </div>
          </div>

          <div className="pt-1 space-y-3">
            <div
              aria-disabled="true"
              className="w-full min-h-[52px] py-3.5 px-5 rounded-xl text-sm font-semibold text-slate-300 bg-[#0D0D20] border border-white/15 flex items-center justify-center text-center select-none"
            >
              Coming Soon for iPhone
            </div>
            <button
              type="button"
              onClick={() => setActivePlatform('android')}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-semibold text-[#20DDFB] bg-[#13142C] hover:bg-white/5 border border-white/10 transition-colors"
            >
              Switch to Android APK Download
            </button>
          </div>
        </div>
      )}

      {/* Sticky Bottom Thumb Bar on Phones when Android APK is Ready */}
      {showStickyMobileBar && activePlatform === 'android' && isAvailable && release && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D0D20]/95 backdrop-blur-xl border-t border-white/15 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                KONVA v{release.versionName}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                Android APK · {formatFileSize(release.fileSizeBytes)}
              </div>
            </div>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadApk}
              className="min-h-[46px] px-5 py-2.5 rounded-xl text-xs font-semibold text-white konva-primary-btn inline-flex items-center gap-2 shrink-0 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'Preparing...' : 'Download APK'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (compact) {
    return cardBody;
  }

  return (
    <section id="download" className="py-14 sm:py-24 px-4 sm:px-8">
      <div className="w-full max-w-6xl mx-auto space-y-7 sm:space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2.5 sm:space-y-3">
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white text-balance">
            YOUR NEXT CONNECTION STARTS HERE.
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Select Android or iPhone below to download KONVA on your device.
          </p>
        </div>

        {cardBody}
      </div>
    </section>
  );
}
