import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Download,
  Film,
  Lock,
  MessageCircle,
  PhoneCall,
  Radio,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { ApplicationPreviewShowcase, PhoneMockupFrame } from '../components/DeviceShowcase.tsx';
import { DownloadSection } from '../components/DownloadSection.tsx';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

const HERO_BG_SRC = '/assets/aistudio/EE1F18CA-A852-41ED-B2AB-22FE24F3C985_be9c8a9d.png';

const CORE_PILLARS = [
  {
    title: 'Social Interaction',
    text: 'Follow conversations, react to community drops, and discover voices across your circle.',
  },
  {
    title: 'Personal Expression',
    text: 'Share openly under your identity or use supported anonymous prompts when words come easier.',
  },
  {
    title: 'Private Communication',
    text: 'Move seamlessly from public threads into K10 private chats built with a 6-hour disappearance rule.',
  },
  {
    title: 'Creator Experiences',
    text: 'Verified 18+ adult creators can host exclusive Plug drops and subscriber communities.',
  },
];

const PLATFORM_FEATURES = [
  {
    id: 'social-feed',
    title: 'Social Feed',
    status: 'Operational',
    icon: Radio,
    description:
      'Discover posts, media drops, and community commentary—supporting both open identity posts and anonymous expression where enabled.',
    span: 'lg:col-span-2',
  },
  {
    id: 'stories-moments',
    title: 'Stories and Moments',
    status: 'Operational',
    icon: Film,
    description:
      'Share temporary visual moments and short bursts from your day without cluttering your permanent profile.',
    span: 'lg:col-span-1',
  },
  {
    id: 'private-messaging',
    title: 'Private Messaging (K10)',
    status: 'Operational',
    icon: MessageCircle,
    description:
      'Connect in direct K10 conversations engineered to disappear automatically 6 hours after last conversation activity.',
    span: 'lg:col-span-1',
  },
  {
    id: 'hidie',
    title: 'HIDIE',
    status: 'Operational',
    icon: Sparkles,
    description:
      'Send anonymous messages inside KONVA or explicitly select WhatsApp delivery. Unregistered recipients cannot view KONVA post comments.',
    span: 'lg:col-span-2',
  },
  {
    id: 'plug',
    title: 'Plug',
    status: '18+ Age-Restricted',
    icon: ShieldAlert,
    description:
      'Dedicated adult creator space strictly restricted to verified 18+ adults, supporting exclusive content drops and subscriptions.',
    span: 'lg:col-span-2',
  },
  {
    id: 'voice-video',
    title: 'Voice and Video',
    status: 'Audio/Video Drops Live · Live Calling Coming Soon',
    icon: PhoneCall,
    description:
      'Recorded audio drops and video reels are active across the feed today. Real-time voice and video calling is currently in development.',
    span: 'lg:col-span-1',
  },
];

const BENEFITS = [
  { title: 'Express yourself', copy: 'Share thoughts, visuals, and anonymous prompts on your own terms.' },
  { title: 'Discover new experiences', copy: 'Explore curated conversations, moments, and creator drops.' },
  { title: 'Connect with people', copy: 'Build real circles around shared interests and authentic dialogue.' },
  { title: 'Share your moments', copy: 'Post Stories and visual moments that capture life as it happens.' },
  { title: 'Explore creator experiences', copy: 'Support verified 18+ Plug creators with direct community access.' },
  { title: 'Communicate your way', copy: 'Choose open feed posts, K10 disappearing chats, or HIDIE delivery.' },
];

const STEPS = [
  {
    num: '01',
    title: 'Download KONVA',
    text: 'Get the official signed Android APK directly from KONVA—no store middleman or portal sign-up required.',
  },
  {
    num: '02',
    title: 'Create your account',
    text: 'Set up your profile, choose your handle, and configure your privacy and messaging preferences.',
  },
  {
    num: '03',
    title: 'Explore, express yourself and connect',
    text: 'Join the Social Feed, share Moments, send a HIDIE, or start a K10 conversation.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'What is KONVA?',
    a: 'KONVA is a social expression and communication platform developed by Prestech Innovation. It brings together a Social Feed, Stories & Moments, K10 disappearing private messaging, HIDIE anonymous messaging, and the 18+ Plug creator experience.',
  },
  {
    q: 'Is KONVA free to download?',
    a: 'Yes. Downloading and creating a standard KONVA account is free. Optional creator subscriptions inside Plug (18+) are separate and clearly marked.',
  },
  {
    q: 'How do I install KONVA on Android?',
    a: 'Tap DOWNLOAD APK in the Download section to retrieve the latest signed release. Open the downloaded .apk file from your browser or file manager and approve Android’s install-from-source prompt when requested.',
  },
  {
    q: 'Is KONVA available on iPhone?',
    a: 'KONVA for iPhone (iOS) is coming soon. Please do not attempt to install the Android APK on an iOS device.',
  },
  {
    q: 'What is HIDIE?',
    a: 'HIDIE is KONVA’s anonymous messaging experience. Senders can deliver anonymous messages inside KONVA or explicitly choose WhatsApp delivery. Unregistered recipients cannot view KONVA post comments.',
  },
  {
    q: 'What is Plug?',
    a: 'Plug is KONVA’s creator experience where verified adult creators publish exclusive posts, audio drops, and subscriber content.',
  },
  {
    q: 'Is Plug restricted to adults?',
    a: 'Yes. Plug is strictly restricted to verified adults aged 18 and older in accordance with KONVA platform policies.',
  },
  {
    q: 'How do I contact KONVA support?',
    a: 'You can reach our support team through the Contact page or by emailing konva.app@gmail.com.',
  },
  {
    q: 'How do I report inappropriate content?',
    a: 'Use the in-app report action on any post, HIDIE drop, or message thread, or contact our Trust & Safety queue via the Contact page. Reported items are reviewed by human moderators.',
  },
];

export function HomePage() {
  usePageMeta(
    'KONVA — Connect. Express. Belong.',
    'KONVA brings people together through social expression, K10 private messaging, HIDIE anonymous delivery, and Plug creator experiences.'
  );
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <PublicLayout>
      {/* SECTION 2: CINEMATIC HERO */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
          <img
            src={HERO_BG_SRC}
            alt=""
            className="w-full h-full object-cover object-[50%_20%] opacity-45"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0D0D20]/85 via-[#0D0D20]/65 to-[#0D0D20]" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 32% 45%, rgba(13,13,32,0.85) 0%, rgba(13,13,32,0.55) 60%, rgba(13,13,32,0.94) 100%)',
            }}
          />
        </div>

        {/* Restrained Ambient Lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 left-1/4 w-[680px] h-[380px] rounded-full blur-3xl konva-ambient-motion z-0"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(118,46,255,0.24) 0%, rgba(229,45,235,0.14) 45%, transparent 72%)',
          }}
        />

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5 sm:space-y-7 text-center lg:text-left">
              <div className="text-xs font-medium tracking-wider text-[#20DDFB]">
                KONVA · A Platform by Prestech Innovation
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-white text-balance leading-[1.08] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
                YOUR WORLD. YOUR CONNECTIONS.
              </h1>

              <p className="text-sm sm:text-lg text-slate-200 leading-relaxed max-w-xl mx-auto lg:mx-0 drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
                KONVA brings people together through social expression, meaningful conversations and
                new ways to connect.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4 pt-1">
                <Link
                  to="/download"
                  className="w-full sm:w-auto min-h-[50px] px-7 py-3.5 rounded-xl text-sm font-semibold text-white konva-primary-btn inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>DOWNLOAD KONVA</span>
                </Link>
                <Link
                  to="/features"
                  className="w-full sm:w-auto min-h-[48px] px-6 py-3.5 rounded-xl text-sm font-semibold text-white bg-[#17172C]/90 hover:bg-[#1F1F3A] border border-white/15 backdrop-blur-md inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <span>EXPLORE FEATURES</span>
                  <ArrowRight className="w-4 h-4 text-[#20DDFB]" />
                </Link>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1.5 text-xs text-slate-300">
                <span>Social Feed & Stories</span>
                <span aria-hidden="true">·</span>
                <span>HIDIE Anonymous Delivery</span>
                <span aria-hidden="true">·</span>
                <span>K10 Private Chats</span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <PhoneMockupFrame screenId="feed" />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: WHAT IS KONVA? */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-xs font-medium text-[#20DDFB]">What is KONVA?</div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Social expression designed around how people actually talk.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Built by Prestech Innovation, KONVA unites community feeds, ephemeral private chats,
              anonymous HIDIE drops, and verified creator spaces inside one cohesive mobile
              experience.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {CORE_PILLARS.map((item) => (
              <div
                key={item.title}
                className="konva-panel rounded-xl p-6 space-y-2 hover:border-white/20 transition-colors"
              >
                <h3 className="font-display text-lg font-semibold text-white">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: FEATURES SHOWCASE */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10 bg-[#0A0A1A]">
        <div className="w-full max-w-6xl mx-auto space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-medium text-[#E52DEB]">Platform Capabilities</div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Every space you need to share, connect, and belong.
              </h2>
            </div>
            <Link
              to="/features"
              className="text-xs font-semibold text-[#20DDFB] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>View Full Feature Guide</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {PLATFORM_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.id}
                  className={`${feat.span} konva-panel rounded-2xl p-7 flex flex-col justify-between gap-5 hover:border-white/20 transition-colors`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#762EFF]/20 text-[#20DDFB] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-400 text-right">
                        {feat.status}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-white">{feat.title}</h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{feat.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: WHY KONVA? */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10">
        <div className="w-full max-w-6xl mx-auto space-y-12">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-medium text-[#20DDFB]">Why KONVA?</div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Built for authentic voices, private circles, and creator culture.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {BENEFITS.map((b, idx) => (
              <div key={b.title} className="space-y-2 border-t border-white/10 pt-5">
                <div className="font-mono text-xs text-[#E52DEB]">0{idx + 1}</div>
                <h3 className="font-display text-lg font-semibold text-white">{b.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{b.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 6: HOW KONVA WORKS */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10 bg-[#0A0A1A]">
        <div className="w-full max-w-6xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <div className="text-xs font-medium text-[#20DDFB]">How KONVA Works</div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              From download to connection in three steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((step) => (
              <div key={step.num} className="konva-panel rounded-2xl p-7 space-y-4">
                <div className="font-mono text-2xl font-bold konva-gradient-text">{step.num}</div>
                <h3 className="font-display text-xl font-semibold text-white">{step.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 7: APPLICATION PREVIEW */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10">
        <div className="w-full max-w-6xl mx-auto space-y-12">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-medium text-[#E52DEB]">Application Preview</div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Explore the KONVA experience before you install.
            </h2>
            <p className="text-sm text-slate-300">
              Select a module below to inspect illustrative mobile layouts or open a larger
              preview.
            </p>
          </div>

          <ApplicationPreviewShowcase />
        </div>
      </section>

      {/* SECTION 8: DOWNLOAD SECTION (ANDROID LIVE + iOS COMING SOON) */}
      <div className="border-b border-white/10 bg-[#0A0A1A]">
        <DownloadSection />
      </div>

      {/* SECTION 9: FAQ */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10">
        <div className="w-full max-w-4xl mx-auto space-y-10">
          <div className="text-center space-y-3">
            <div className="text-xs font-medium text-[#20DDFB]">Frequently Asked Questions</div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Answers about KONVA, safety, and installation.
            </h2>
          </div>

          <div className="divide-y divide-white/10 border-y border-white/10">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 text-left py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] rounded-md"
                  >
                    <span className="font-display text-base sm:text-lg font-medium text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#20DDFB] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pt-2 pb-2 text-sm text-slate-300 leading-relaxed max-w-3xl">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 10: FINAL CALL TO ACTION */}
      <section className="relative py-24 px-5 sm:px-8 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(118,46,255,0.35) 0%, rgba(229,45,235,0.15) 45%, transparent 72%)',
          }}
        />
        <div className="relative z-10 w-full max-w-3xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#20DDFB]">
            <Users className="w-4 h-4" />
            <span>KONVA — CONNECT. EXPRESS. BELONG.</span>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
            BE PART OF THE KONVA EXPERIENCE.
          </h2>
          <p className="text-base sm:text-lg text-slate-300">
            Discover new ways to express yourself and connect.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/download"
              className="px-8 py-4 rounded-xl text-sm font-semibold text-white konva-primary-btn inline-flex items-center gap-2.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>DOWNLOAD KONVA</span>
            </Link>
            <Link
              to="/about"
              className="px-6 py-4 rounded-xl text-sm font-semibold text-slate-200 bg-[#17172C] hover:bg-[#1F1F3A] border border-white/10 inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Lock className="w-4 h-4 text-[#E52DEB]" />
              <span>About Prestech Innovation</span>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
