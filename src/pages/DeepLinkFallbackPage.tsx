import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Download, ExternalLink, Lock, Megaphone, ShieldCheck, Smartphone } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

type DeepLinkKind = 'profile' | 'post' | 'plug' | 'hidie' | 'announcement';

interface PublicAnnouncementData {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

export function DeepLinkFallbackPage({ kind }: { kind: DeepLinkKind }) {
  const params = useParams();
  const targetId = params.handle || params.id || '';
  const [announcement, setAnnouncement] = useState<PublicAnnouncementData | null>(null);

  usePageMeta(
    'Open in KONVA App — Prestech Innovation',
    'Open shared KONVA links directly in the KONVA Android application or download the official signed APK.'
  );

  useEffect(() => {
    if (kind !== 'announcement' || !targetId) return;
    fetch('/api/public/announcements')
      .then((res) => (res.ok ? res.json() : { announcements: [] }))
      .then((json: { announcements?: PublicAnnouncementData[] }) => {
        const match = (json.announcements || []).find((a) => a.id === targetId) || null;
        setAnnouncement(match);
      })
      .catch(() => setAnnouncement(null));
  }, [kind, targetId]);

  const titles: Record<DeepLinkKind, string> = {
    profile: `KONVA Profile ${targetId ? `@${targetId.replace(/^@/, '')}` : ''}`,
    post: 'Shared KONVA Post',
    plug: `Plug Creator ${targetId ? `@${targetId.replace(/^@/, '')}` : ''}`,
    hidie: 'HIDIE Anonymous Message',
    announcement: announcement?.title || 'KONVA Platform Announcement',
  };

  const descriptions: Record<DeepLinkKind, string> = {
    profile: 'View this KONVA profile, Stories, and updates directly inside the KONVA Android app.',
    post: 'Open this shared post in the KONVA Android app to react and reply.',
    plug: 'Plug creator experiences require verified 18+ account access inside the KONVA Android app.',
    hidie:
      'HIDIE anonymous drops open safely inside KONVA. Unregistered recipients cannot access KONVA post comments.',
    announcement:
      announcement?.body ||
      'Platform notice from Prestech Innovation. Open KONVA on Android for full interactive details.',
  };

  return (
    <PublicLayout>
      <section className="py-10 sm:py-20 px-4 sm:px-8">
        <div className="max-w-lg mx-auto konva-panel rounded-2xl p-6 sm:p-8 space-y-6 border border-[#20DDFB]/25">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#762EFF]/20 text-[#20DDFB] flex items-center justify-center shrink-0">
              {kind === 'announcement' ? (
                <Megaphone className="w-5 h-5" />
              ) : kind === 'hidie' || kind === 'plug' ? (
                <Lock className="w-5 h-5 text-[#E52DEB]" />
              ) : (
                <Smartphone className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#20DDFB]">KONVA App Link</div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                {titles[kind]}
              </h1>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{descriptions[kind]}</p>

          {targetId && (
            <div className="p-3 rounded-xl bg-[#0D0D20] border border-white/10 text-xs font-mono text-slate-300 break-all">
              Link Target: {targetId}
            </div>
          )}

          <div className="space-y-3 pt-1">
            <Link
              to="/download"
              className="w-full min-h-[50px] px-5 py-3.5 rounded-xl text-sm font-semibold text-white konva-primary-btn inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Download KONVA for Android</span>
            </Link>

            <a
              href={typeof window !== 'undefined' ? window.location.href : '/'}
              className="w-full min-h-[46px] px-5 py-3 rounded-xl text-xs font-semibold text-slate-200 bg-[#0D0D20] hover:bg-white/5 border border-white/15 inline-flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#20DDFB]" />
              <span>Retry Opening in Installed KONVA App</span>
            </a>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#20DDFB]" />
              <span>Android App Links Ready</span>
            </span>
            <Link to="/" className="text-[#20DDFB] hover:text-white inline-flex items-center gap-1">
              <span>Home</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
