import { useState } from 'react';
import {
  Clock,
  Eye,
  Lock,
  Maximize2,
  MessageCircle,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';

export interface PreviewScreen {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  badgeText: string;
  accent: string;
}

export const ILLUSTRATIVE_SCREENS: PreviewScreen[] = [
  {
    id: 'feed',
    title: 'Social Feed & Expression',
    subtitle: 'Open & anonymous community expression',
    description:
      'Share updates, media posts, and reactions with your network—supporting both verified profile posts and anonymous expression where supported.',
    badgeText: 'Illustrative UI Mockup',
    accent: '#20DDFB',
  },
  {
    id: 'hidie',
    title: 'HIDIE Anonymous Drop',
    subtitle: 'KONVA in-app or explicit WhatsApp delivery',
    description:
      'Send anonymous prompts inside KONVA or explicitly choose WhatsApp delivery. Unregistered recipients cannot access KONVA post comments.',
    badgeText: 'Illustrative UI Mockup',
    accent: '#E52DEB',
  },
  {
    id: 'k10',
    title: 'K10 Private Messaging',
    subtitle: '6-hour disappearance window',
    description:
      'Private one-to-one threads engineered with an automatic 6-hour disappearance window after the last conversation activity.',
    badgeText: 'Illustrative UI Mockup',
    accent: '#762EFF',
  },
  {
    id: 'plug',
    title: 'Plug (18+ Creators)',
    subtitle: 'Verified adult creator experiences',
    description:
      'Dedicated creator showcase strictly restricted to verified 18+ adults, supporting exclusive drops and subscriptions.',
    badgeText: 'Illustrative UI Mockup · 18+ Only',
    accent: '#E52DEB',
  },
];

function MockupScreenCanvas({ screenId }: { screenId: string }) {
  if (screenId === 'hidie') {
    return (
      <div className="space-y-3 text-left">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#E52DEB]" />
            HIDIE Composer
          </span>
          <span>Anonymous Mode</span>
        </div>
        <div className="p-3.5 rounded-xl bg-gradient-to-br from-[#762EFF]/25 to-[#E52DEB]/20 border border-[#E52DEB]/35 space-y-2">
          <div className="text-[11px] text-slate-300">Prompt to @amara.k</div>
          <div className="text-xs text-white font-medium leading-relaxed">
            “Your late-night studio visual series is inspiring—keep sharing!”
          </div>
        </div>
        <div className="space-y-2 pt-1">
          <div className="text-[11px] text-slate-400">Select Delivery Channel</div>
          <div className="p-2.5 rounded-lg bg-[#0D0D20] border border-[#20DDFB]/40 flex items-center justify-between text-[11px]">
            <span className="text-white font-medium">KONVA In-App Inbox</span>
            <span className="text-[#20DDFB]">Selected</span>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0D0D20]/60 border border-white/10 flex items-center justify-between text-[11px]">
            <span className="text-slate-300">WhatsApp (Explicit Choice)</span>
            <span className="text-slate-400">Opt-in only</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 pt-1">
          <Lock className="w-3 h-3 text-[#20DDFB]" />
          <span>Comments hidden from unregistered recipients</span>
        </div>
      </div>
    );
  }

  if (screenId === 'k10') {
    return (
      <div className="space-y-3 text-left">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5 text-[#762EFF]" />
            K10 Private Chat
          </span>
          <span className="font-mono text-[#20DDFB] flex items-center gap-1">
            <Clock className="w-3 h-3" />
            05:42:18
          </span>
        </div>
        <div className="space-y-2">
          <div className="max-w-[82%] p-2.5 rounded-xl rounded-tl-sm bg-[#1F2142] text-xs text-slate-100">
            Are you joining the Accra visual drop tonight?
          </div>
          <div className="ml-auto max-w-[82%] p-2.5 rounded-xl rounded-tr-sm bg-gradient-to-r from-[#762EFF] to-[#E52DEB] text-xs text-white">
            Yes! Sending the preview clip right now.
          </div>
          <div className="max-w-[82%] p-2.5 rounded-xl rounded-tl-sm bg-[#1F2142] text-xs text-slate-100">
            Timer resets 6 hours after our last message.
          </div>
        </div>
        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
          <span>6h auto-disappearance active</span>
          <Send className="w-3.5 h-3.5 text-[#20DDFB]" />
        </div>
      </div>
    );
  }

  if (screenId === 'plug') {
    return (
      <div className="space-y-3 text-left">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#E52DEB]" />
            Plug Creator Studio
          </span>
          <span className="text-[#E52DEB] font-semibold">18+ Verified</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0D0D20] border border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-white">Verified Creator Drop</div>
              <div className="text-[11px] text-slate-400">Age-restricted 18+ experience</div>
            </div>
            <ShieldAlert className="w-4 h-4 text-[#E52DEB]" />
          </div>
          <div className="h-16 rounded-lg bg-gradient-to-br from-[#762EFF]/35 via-[#17172C] to-[#E52DEB]/30 border border-white/10 flex items-center justify-center text-[11px] text-slate-200">
            Subscriber-Exclusive Media Showcase
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
            <span>Adult Verification Required</span>
            <span className="text-[#20DDFB]">Explore</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-left">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span className="font-semibold text-white">KONVA Social Feed</span>
        <span className="text-[#20DDFB]">Stories · Moments</span>
      </div>
      <div className="flex items-center gap-2.5 overflow-hidden py-1">
        {['Your Story', 'Amara', 'Kofi', 'Zuri'].map((name, i) => (
          <div key={name} className="flex flex-col items-center gap-1 shrink-0">
            <div
              className={`w-9 h-9 rounded-full p-[2px] ${
                i === 0
                  ? 'bg-white/20'
                  : 'bg-gradient-to-tr from-[#20DDFB] via-[#762EFF] to-[#E52DEB]'
              }`}
            >
              <div className="w-full h-full rounded-full bg-[#17172C] flex items-center justify-center text-[10px] font-semibold text-white">
                {name[0]}
              </div>
            </div>
            <span className="text-[10px] text-slate-400">{name}</span>
          </div>
        ))}
      </div>
      <div className="p-3 rounded-xl bg-[#0D0D20] border border-white/10 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-white">@kofi.mensah</span>
          <span className="text-slate-500">Moments</span>
        </div>
        <p className="text-xs text-slate-200 leading-relaxed">
          Midnight sound design session going live on KONVA Feed and Stories.
        </p>
        <div className="flex items-center gap-4 text-[10px] text-slate-400 pt-1">
          <span>React</span>
          <span>Reply</span>
          <span className="text-[#20DDFB]">Share Moment</span>
        </div>
      </div>
    </div>
  );
}

export function PhoneMockupFrame({
  screenId,
  onExpand,
}: {
  screenId: string;
  onExpand?: () => void;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[300px] rounded-[2.2rem] p-2.5 bg-gradient-to-b from-white/18 via-white/8 to-white/5 shadow-2xl">
      <div className="rounded-[1.8rem] bg-[#13142C] border border-white/10 overflow-hidden">
        {/* Top Phone Notch */}
        <div className="pt-3 pb-2 px-5 flex items-center justify-between border-b border-white/5">
          <span className="text-[10px] font-mono text-slate-400">KONVA</span>
          <div className="w-16 h-1.5 rounded-full bg-white/15" />
          {onExpand ? (
            <button
              type="button"
              onClick={onExpand}
              className="text-slate-400 hover:text-white transition-colors"
              aria-label="Expand preview"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="w-3.5" />
          )}
        </div>

        {/* Screen Body */}
        <div className="p-4 min-h-[275px] flex flex-col justify-between">
          <MockupScreenCanvas screenId={screenId} />
          <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-500">
            <span>Illustrative Interface Preview</span>
            <span className="text-[#20DDFB]">KONVA App</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ApplicationPreviewShowcase() {
  const [selectedId, setSelectedId] = useState<string>('feed');
  const [lightboxScreen, setLightboxScreen] = useState<PreviewScreen | null>(null);

  const selected =
    ILLUSTRATIVE_SCREENS.find((s) => s.id === selectedId) || ILLUSTRATIVE_SCREENS[0];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
        {/* Screen Selector List (Compact 2x2 on phones, detailed cards on desktop) */}
        <div className="lg:col-span-6 grid grid-cols-2 lg:grid-cols-1 gap-2.5 sm:gap-3">
          {ILLUSTRATIVE_SCREENS.map((screen) => {
            const active = screen.id === selected.id;
            return (
              <button
                key={screen.id}
                type="button"
                onClick={() => setSelectedId(screen.id)}
                className={`w-full text-left p-3.5 sm:p-5 rounded-xl border transition-all ${
                  active
                    ? 'bg-[#17172C] border-[#20DDFB]/50 shadow-lg'
                    : 'bg-[#13142C]/70 border-white/8 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-sm sm:text-base font-semibold text-white">
                    {screen.title}
                  </div>
                  <span className="hidden sm:inline text-[11px] text-slate-400">
                    {screen.badgeText}
                  </span>
                </div>
                <div className="text-[11px] sm:text-xs text-[#20DDFB] mt-0.5 line-clamp-1">
                  {screen.subtitle}
                </div>
                <p className="hidden lg:block text-xs text-slate-300 mt-2 leading-relaxed">
                  {screen.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Interactive Phone Mockup + Lightbox Trigger */}
        <div className="lg:col-span-6 flex flex-col items-center gap-4">
          <PhoneMockupFrame
            screenId={selected.id}
            onExpand={() => setLightboxScreen(selected)}
          />
          <button
            type="button"
            onClick={() => setLightboxScreen(selected)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-slate-200 bg-[#17172C] hover:bg-[#1F1F3A] border border-white/10 transition-colors"
          >
            <Eye className="w-3.5 h-3.5 text-[#20DDFB]" />
            <span>Open Larger Preview</span>
          </button>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxScreen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${lightboxScreen.title} Preview`}
        >
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setLightboxScreen(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg konva-glass rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#20DDFB] font-medium">
                  {lightboxScreen.badgeText}
                </div>
                <h3 className="font-display text-xl font-semibold text-white mt-0.5">
                  {lightboxScreen.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxScreen(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <PhoneMockupFrame screenId={lightboxScreen.id} />

            <p className="text-xs text-slate-300 text-center leading-relaxed">
              {lightboxScreen.description}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
