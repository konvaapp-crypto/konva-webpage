import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Film,
  Lock,
  MessageCircle,
  PhoneCall,
  Radio,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

const DETAILED_FEATURES = [
  {
    name: 'Social Feed',
    status: 'Operational',
    icon: Radio,
    summary:
      'A responsive social stream built for both open identity posts and supported anonymous expression.',
    bullets: [
      'Publish updates, imagery, audio drops, and community commentary.',
      'Supports open profile sharing and anonymous expression modes where enabled.',
      'AI-assisted safety prioritization backed by human moderation enforcement.',
    ],
  },
  {
    name: 'Stories and Moments',
    status: 'Operational',
    icon: Film,
    summary:
      'Share ephemeral visual moments with friends and followers without cluttering your permanent feed.',
    bullets: [
      'Designed for quick everyday visual highlights and behind-the-scenes clips.',
      'Respects audience visibility controls and community safety reporting.',
    ],
  },
  {
    name: 'Private Messaging (K10)',
    status: 'Operational',
    icon: MessageCircle,
    summary:
      'Direct private conversations engineered around an automatic 6-hour disappearance window.',
    bullets: [
      'K10 threads expire automatically 6 hours after last conversation activity.',
      'Preserves privacy by minimizing long-term conversational clutter.',
      'Safety preservation applies strictly under documented legal hold or Super Admin safety investigations.',
    ],
  },
  {
    name: 'HIDIE Anonymous Messaging',
    status: 'Operational',
    icon: Sparkles,
    summary:
      'Receive and deliver anonymous notes with strict recipient boundaries and explicit delivery choice.',
    bullets: [
      'Choose in-app KONVA delivery or explicitly opt in to WhatsApp delivery.',
      'WhatsApp dispatch never fires automatically without explicit sender selection.',
      'Unregistered recipients are blocked from viewing KONVA post comments.',
    ],
  },
  {
    name: 'Plug Creator Experience',
    status: '18+ Restricted · Operational',
    icon: ShieldAlert,
    summary:
      'An adult-only creator space enabling verified 18+ creators to share subscriber-exclusive drops.',
    bullets: [
      'Strictly restricted to verified adults aged 18 and older.',
      'Supports creator verification tiers and subscription monetization.',
      'Backed by payment auditing and trust-and-safety oversight.',
    ],
  },
  {
    name: 'Voice and Video',
    status: 'Media Drops Live · Live Calling Coming Soon',
    icon: PhoneCall,
    summary:
      'Audio drops and video reels are live across KONVA today, with real-time voice and video calling planned.',
    bullets: [
      'Operational today: Creator audio drops and video reels hosted via secure storage.',
      'Coming Soon: Low-latency real-time voice and video calling inside private threads.',
    ],
  },
];

export function FeaturesPage() {
  usePageMeta(
    'Features — KONVA',
    'Explore KONVA Social Feed, Stories & Moments, K10 disappearing messaging, HIDIE anonymous delivery, and 18+ Plug creator experiences.'
  );

  return (
    <PublicLayout>
      <section className="py-16 sm:py-24 px-5 sm:px-8 border-b border-white/10">
        <div className="w-full max-w-6xl mx-auto space-y-6">
          <div className="text-xs font-medium tracking-wider uppercase text-[#E6C667]">
            KONVA Platform Features
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white max-w-3xl text-balance">
            Designed for open expression, private chats, and creator culture.
          </h1>
          <p className="text-base sm:text-lg text-zinc-300 max-w-2xl leading-relaxed">
            Every capability inside KONVA is documented transparently—distinguishing what is
            operational in the current Android release from upcoming additions.
          </p>
        </div>
      </section>

      <section className="py-16 sm:py-20 px-5 sm:px-8">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          {DETAILED_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <article
                key={feat.name}
                className="konva-obsidian-glass rounded-3xl p-7 sm:p-8 space-y-5 hover:border-[#D4AF37]/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F0D788] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-medium text-zinc-400 text-right">
                    {feat.status}
                  </span>
                </div>

                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-semibold text-white">{feat.name}</h2>
                  <p className="text-sm text-zinc-300 leading-relaxed">{feat.summary}</p>
                </div>

                <ul className="space-y-2 pt-3 border-t border-white/10 text-xs sm:text-sm text-zinc-300">
                  {feat.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <Clock className="w-3.5 h-3.5 text-[#E6C667] shrink-0 mt-1" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        <div className="w-full max-w-6xl mx-auto mt-14 konva-obsidian-glass-gold rounded-3xl p-8 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-[#F0D788]">
              <Lock className="w-3.5 h-3.5" />
              <span>Privacy-First Engineering</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-white">
              Ready to experience KONVA on Android?
            </h3>
            <p className="text-xs sm:text-sm text-zinc-300">
              Download the latest verified signed APK directly without creating a website account.
            </p>
          </div>
          <Link
            to="/download"
            className="px-6 py-3 rounded-xl text-xs font-semibold konva-gold-btn inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span>Go to Download Page</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
