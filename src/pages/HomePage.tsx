import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Film,
  Heart,
  Lock,
  MessageCircle,
  PhoneCall,
  Play,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { KonvaShowcaseGallery, PhoneMockupFrame } from '../components/DeviceShowcase.tsx';
import {
  AndroidLogoIcon,
  AppleLogoIcon,
  DownloadSection,
} from '../components/DownloadSection.tsx';
import { KonvaLogo } from '../components/KonvaLogo.tsx';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

const HERO_BG_SRC = '/assets/aistudio/EE1F18CA-A852-41ED-B2AB-22FE24F3C985_be9c8a9d.png';

const SHOWCASE_VALUE_BAR = [
  { label: 'Fast & Smooth', icon: Zap },
  { label: 'Secure & Private', icon: ShieldCheck },
  { label: 'Build Communities', icon: Users },
  { label: 'Share Content', icon: Play },
  { label: 'Express Yourself', icon: Heart },
];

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
    text: 'Move smoothly from public threads into K10 private chats built with a 6-hour disappearance rule.',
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
    status: '18+ Age-Restricted · Operational',
    icon: ShieldAlert,
    description:
      'Dedicated adult creator space strictly restricted to verified 18+ adults, supporting exclusive content drops and subscriptions.',
    span: 'lg:col-span-2',
  },
  {
    id: 'voice-video',
    title: 'Voice and Video',
    status: 'Media Drops Live · Live Calling Coming Soon',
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
    a: 'Tap Download for Android or DOWNLOAD APK in the Download section to retrieve the latest signed release. Open the downloaded .apk file from your browser or file manager and approve Android’s install-from-source prompt when requested.',
  },
  {
    q: 'Is KONVA available on iPhone?',
    a: 'KONVA for iPhone (iOS) is Coming Soon. Please do not attempt to install the Android APK on an iOS device.',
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
      {/* HERO SECTION: MATCHING REFERENCE PALETTE (OBSIDIAN + VIOLET LEFT AURA + WARM GOLD LIGHT RAYS) */}
      <section className="relative overflow-hidden">
        {/* Background composition: vibrant portrait & purple K glow on left fading cleanly into jet black + gold rays */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
          <div className="absolute inset-y-0 left-0 w-full lg:w-[58%] overflow-hidden">
            <img
              src={HERO_BG_SRC}
              alt=""
              className="w-full h-full object-cover object-[42%_16%] opacity-55 sm:opacity-65"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#040406]/35 via-[#040406]/72 to-[#040406]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#040406] via-transparent to-[#040406]/75" />
          </div>

          {/* Left Electric Purple-Violet Rim Light */}
          <div
            className="absolute -left-24 top-1/4 w-[520px] h-[460px] rounded-full blur-3xl opacity-45"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(139,44,255,0.34) 0%, rgba(32,221,251,0.1) 48%, transparent 74%)',
            }}
          />

          {/* Right Warm Gold Sweeping Rays & Halo Behind Focal Device */}
          <div
            className="absolute right-[-6%] top-[6%] w-[640px] h-[540px] rounded-full blur-3xl opacity-55"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(243,198,79,0.28) 0%, rgba(169,121,20,0.12) 48%, transparent 74%)',
            }}
          />
          <div
            className="hidden lg:block absolute right-[12%] -top-24 w-[420px] h-[140%] rotate-[22deg] opacity-25 blur-2xl"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(243,198,79,0.4) 50%, transparent 100%)',
            }}
          />
        </div>

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-8 pb-16 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              {/* Brand Mark + Chrome Wordmark Lockup */}
              <div className="inline-flex flex-col sm:flex-row items-center gap-3.5 justify-center lg:justify-start">
                <KonvaLogo height={42} />
                <span className="text-xs font-medium tracking-[0.22em] uppercase text-[#F3C64F]">
                  Prestech Innovation
                </span>
              </div>

              <div className="space-y-3">
                <h1
                  className="font-display font-bold tracking-tight text-balance leading-[1.03] drop-shadow-[0_6px_32px_rgba(0,0,0,0.85)]"
                  style={{ fontSize: 'clamp(2.5rem, 5vw, 4.1rem)' }}
                >
                  <span className="konva-chrome-text">KONVA</span>{' '}
                  <span className="block text-2xl sm:text-3xl lg:text-[2.15rem] mt-2 tracking-[0.14em] uppercase text-white/95 font-semibold">
                    CONNECT · CREATE ·{' '}
                    <span className="konva-gold-text">BELONG</span>
                  </span>
                </h1>
              </div>

              <p className="text-sm sm:text-lg text-zinc-200 leading-relaxed max-w-xl mx-auto lg:mx-0 drop-shadow-[0_2px_16px_rgba(0,0,0,0.85)]">
                More than a social platform. A new way to connect, express yourself and discover
                people.
              </p>

              {/* Dual Glass Platform CTA Buttons matching Reference */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-1">
                <Link
                  to="/download"
                  className="w-full sm:w-auto min-h-[54px] px-6 py-3 rounded-2xl konva-android-glass-btn inline-flex items-center justify-center gap-3 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3C64F]"
                >
                  <AndroidLogoIcon className="w-5 h-5 text-[#F6D365] shrink-0" />
                  <span className="text-left leading-tight">
                    <span className="block text-[11px] font-medium text-zinc-300">
                      Download for
                    </span>
                    <span className="block text-sm font-bold text-[#FFE89E]">Android</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#F3C64F] ml-1 shrink-0" />
                </Link>

                <a
                  href="#download"
                  className="w-full sm:w-auto min-h-[54px] px-6 py-3 rounded-2xl konva-ios-glass-btn inline-flex items-center justify-center gap-3 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <AppleLogoIcon className="w-5 h-5 text-white shrink-0" />
                  <span className="text-left leading-tight">
                    <span className="block text-sm font-bold text-white">iOS</span>
                    <span className="block text-[11px] font-medium text-zinc-400">
                      Coming Soon
                    </span>
                  </span>
                </a>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1.5 text-xs text-zinc-300">
                <a
                  href="#showcase"
                  className="text-[#F6D365] hover:text-white font-medium transition-colors"
                >
                  Explore App Screens
                </a>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span>K10 6h Disappearing Chats</span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span>HIDIE Anonymous Delivery</span>
              </div>
            </div>

            {/* Hero Focal Smartphone with Orbital Gold Light Accents */}
            <div className="lg:col-span-5 relative flex justify-center">
              {/* Subtle Glowing Gold Orbital Arc */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-4 rounded-full border border-[#F3C64F]/25 rotate-[-14deg] scale-110 shadow-[0_0_40px_-10px_rgba(243,198,79,0.28)]"
              />

              {/* Floating Frosted Glass Accent 1 */}
              <div
                aria-hidden="true"
                className="hidden xl:flex items-center gap-2.5 px-4 py-3 rounded-2xl konva-obsidian-glass-gold absolute -left-8 top-14 z-20 konva-float-slow max-w-[205px]"
              >
                <Clock className="w-4 h-4 text-[#F6D365] shrink-0" />
                <div>
                  <div className="text-[11px] font-semibold text-white">K10 Private Chat</div>
                  <div className="text-[10px] text-zinc-400">6h auto-disappearance</div>
                </div>
              </div>

              <div className="relative z-10 w-full max-w-[300px]">
                <PhoneMockupFrame screenId="feed" />
              </div>

              {/* Floating Frosted Glass Accent 2 */}
              <div
                aria-hidden="true"
                className="hidden xl:flex items-center gap-2.5 px-4 py-3 rounded-2xl konva-obsidian-glass absolute -right-6 bottom-12 z-20 konva-float-delayed max-w-[215px]"
              >
                <Sparkles className="w-4 h-4 text-[#F3C64F] shrink-0" />
                <div>
                  <div className="text-[11px] font-semibold text-white">HIDIE Anonymous</div>
                  <div className="text-[10px] text-zinc-400">In-app or WhatsApp opt-in</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Glowing Gold Horizon Separator */}
        <div className="konva-gold-horizon w-full" aria-hidden="true" />
      </section>

      {/* DEDICATED APP SHOWCASE GALLERY SECTION + GOLD PEDESTAL GLOW */}
      <section
        id="showcase"
        className="relative py-16 sm:py-24 px-4 sm:px-8 border-b border-white/10 bg-[#040406]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-40"
          style={{
            background:
              'radial-gradient(ellipse at 50% 0%, rgba(243,198,79,0.22) 0%, transparent 70%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-24 h-36 opacity-45"
          style={{
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(243,198,79,0.16) 0%, transparent 72%)',
          }}
        />

        <div className="relative z-10 w-full max-w-6xl mx-auto space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
              EXPLORE THE <span className="konva-gold-text">KONVA EXPERIENCE</span>
            </h2>
            <p className="text-sm sm:text-lg text-zinc-300 leading-relaxed">
              More than a social platform. A new way to connect, express yourself and discover
              people.
            </p>
          </div>

          <KonvaShowcaseGallery />

          {/* Reference-Inspired Bottom Glass Highlights Bar */}
          <div className="konva-obsidian-glass-gold rounded-2xl px-4 sm:px-8 py-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
              {SHOWCASE_VALUE_BAR.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex items-center justify-center lg:justify-start gap-2.5 text-xs sm:text-sm font-medium text-zinc-200"
                  >
                    <div className="w-8 h-8 rounded-full border border-[#F3C64F]/55 bg-[#F3C64F]/10 text-[#F6D365] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="whitespace-nowrap">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* CLEAR APP DOWNLOAD SECTION (ANDROID APK + iOS COMING SOON) */}
      <div className="border-b border-white/10 bg-[#050508]">
        <DownloadSection />
      </div>

      {/* WHAT IS KONVA? GLASS PILLARS */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10 bg-[#040406]">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-xs font-medium tracking-wider uppercase text-[#F3C64F]">
              What is KONVA?
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Social expression designed around how people actually talk.
            </h2>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              Built by Prestech Innovation, KONVA unites community feeds, ephemeral private chats,
              anonymous HIDIE drops, and verified creator spaces inside one cohesive mobile
              experience.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {CORE_PILLARS.map((item) => (
              <div
                key={item.title}
                className="konva-obsidian-glass rounded-2xl p-6 space-y-2 hover:border-[#F3C64F]/45 transition-colors"
              >
                <h3 className="font-display text-lg font-semibold text-white">{item.title}</h3>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES BENTO HIGHLIGHTS */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10 bg-[#050508]">
        <div className="w-full max-w-6xl mx-auto space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-medium tracking-wider uppercase text-[#F3C64F]">
                Platform Capabilities
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Every space you need to share, connect, and belong.
              </h2>
            </div>
            <Link
              to="/features"
              className="text-xs font-semibold text-[#FFE89E] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>View Full Feature Guide</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {PLATFORM_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.id}
                  className={`${feat.span} konva-obsidian-glass rounded-3xl p-7 flex flex-col justify-between gap-5 hover:border-[#F3C64F]/45 transition-colors`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#F3C64F]/12 border border-[#F3C64F]/35 text-[#FFE89E] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-medium text-zinc-400 text-right">
                        {feat.status}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-white">{feat.title}</h3>
                    <p className="text-sm text-zinc-300 leading-relaxed">{feat.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* WHY KONVA + HOW IT WORKS */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10 bg-[#040406]">
        <div className="w-full max-w-6xl mx-auto space-y-20">
          <div className="space-y-10">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-medium tracking-wider uppercase text-[#F3C64F]">
                Why KONVA
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Built for authentic voices, private circles, and creator culture.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
              {BENEFITS.map((b, idx) => (
                <div key={b.title} className="space-y-2 border-t border-white/10 pt-5">
                  <div className="font-mono text-xs text-[#F3C64F]">0{idx + 1}.</div>
                  <h3 className="font-display text-lg font-semibold text-white">{b.title}</h3>
                  <p className="text-sm text-zinc-300 leading-relaxed">{b.copy}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <div className="text-xs font-medium tracking-wider uppercase text-[#F3C64F]">
                Getting Started
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                From download to connection in three steps.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {STEPS.map((step) => (
                <div key={step.num} className="konva-obsidian-glass rounded-3xl p-7 space-y-4">
                  <div className="font-mono text-2xl font-bold konva-gold-text">{step.num}.</div>
                  <h3 className="font-display text-xl font-semibold text-white">{step.title}</h3>
                  <p className="text-sm text-zinc-300 leading-relaxed">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 sm:py-24 px-5 sm:px-8 border-b border-white/10 bg-[#050508]">
        <div className="w-full max-w-4xl mx-auto space-y-10">
          <div className="text-center space-y-3">
            <div className="text-xs font-medium tracking-wider uppercase text-[#F3C64F]">
              Frequently Asked Questions
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Answers about KONVA, safety, and installation.
            </h2>
          </div>

          <div className="konva-obsidian-glass rounded-3xl px-6 sm:px-8 divide-y divide-white/10">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 text-left py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3C64F] rounded-md"
                  >
                    <span className="font-display text-base sm:text-lg font-medium text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#F3C64F] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pt-2 pb-2 text-sm text-zinc-300 leading-relaxed max-w-3xl">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL GLASS CALL TO ACTION */}
      <section className="relative py-24 px-5 sm:px-8 overflow-hidden bg-[#040406]">
        <div className="relative z-10 w-full max-w-4xl mx-auto konva-obsidian-glass-gold rounded-3xl p-8 sm:p-14 text-center space-y-6">
          <div className="text-xs font-medium tracking-wider uppercase text-[#FFE89E]">
            KONVA — Connect · Create · Belong
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
            BE PART OF THE KONVA EXPERIENCE.
          </h2>
          <p className="text-base sm:text-lg text-zinc-300 max-w-xl mx-auto">
            Download the signed Android release directly today, or learn more about Prestech
            Innovation.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/download"
              className="px-8 py-4 rounded-2xl text-sm font-semibold text-[#FFE89E] konva-android-glass-btn inline-flex items-center gap-2.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[#F3C64F]" />
              <span>DOWNLOAD KONVA</span>
            </Link>
            <Link
              to="/about"
              className="px-6 py-4 rounded-2xl text-sm font-semibold text-zinc-100 konva-ios-glass-btn inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Lock className="w-4 h-4 text-[#F3C64F]" />
              <span>About Prestech Innovation</span>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
