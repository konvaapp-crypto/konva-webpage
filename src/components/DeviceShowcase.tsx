import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Maximize2,
  Pause,
  Play,
  X,
} from 'lucide-react';

export interface PreviewScreen {
  id: string;
  slideNumber: string;
  title: string;
  category: string;
  subtitle: string;
  description: string;
  availabilityLabel: string;
  screenshotSrc: string;
}

export const KONVA_SHOWCASE_SCREENS: PreviewScreen[] = [
  {
    id: 'feed',
    slideNumber: '01',
    title: 'Home & Social Feed',
    category: 'Social Stream',
    subtitle: 'Open posts, Stories & community moments',
    description:
      'Browse the KONVA feed with Stories across the top, visual creator updates, and community reactions in a dark obsidian interface.',
    availabilityLabel: 'Operational · Android App Showcase',
    screenshotSrc: '/assets/aistudio/01_home_feed_95c7ba14.png',
  },
  {
    id: 'profile',
    slideNumber: '02',
    title: 'User Profiles',
    category: 'Identity & Spaces',
    subtitle: 'Personal handle, posts, media & liked drops',
    description:
      'Customize your KONVA identity with a verified profile frame, organized media tabs, and follower connections.',
    availabilityLabel: 'Operational · Android App Showcase',
    screenshotSrc: '/assets/aistudio/02_user_profile_17515866.png',
  },
  {
    id: 'k10',
    slideNumber: '03',
    title: 'Private Messaging (K10)',
    category: 'Ephemeral Chat',
    subtitle: 'Direct inbox with 6-hour disappearance rule',
    description:
      'Connect privately in direct K10 message threads engineered to automatically disappear 6 hours after last conversation activity.',
    availabilityLabel: 'Operational · 6h Auto-Disappearance',
    screenshotSrc: '/assets/aistudio/03_private_messages_125619d2.png',
  },
  {
    id: 'voice-video',
    slideNumber: '04',
    title: 'Video & Voice Interactions',
    category: 'Media & Calling',
    subtitle: 'Audio/video drops live · Live calls in development',
    description:
      'Recorded audio drops and video reels are active across KONVA today; real-time voice and video calling inside private threads is coming soon.',
    availabilityLabel: 'Media Drops Live · Live Calling Coming Soon',
    screenshotSrc: '/assets/aistudio/04_video_call_a8e31c23.png',
  },
  {
    id: 'creator-mode',
    slideNumber: '05',
    title: 'Creator Mode (18+)',
    category: 'Verified Creators',
    subtitle: 'Strictly verified 18+ creator access',
    description:
      'Unlock adult-only creator tools with verified 18+ eligibility controls, live creator drops, and community governance.',
    availabilityLabel: '18+ Age-Restricted · Operational',
    screenshotSrc: '/assets/aistudio/05_creator_mode_18_plus_3e885577.png',
  },
  {
    id: 'plug',
    slideNumber: '06',
    title: 'Plug & Creator Content',
    category: 'Plug Media',
    subtitle: 'Curated photos, videos & subscriber drops',
    description:
      'Explore dedicated Plug creator galleries filtered across photos and videos for verified adult subscribers.',
    availabilityLabel: '18+ Age-Restricted · Operational',
    screenshotSrc: '/assets/aistudio/06_plug_and_creator_ed0523b0.png',
  },
  {
    id: 'hidie',
    slideNumber: '07',
    title: 'Anonymous Mode (HIDIE)',
    category: 'Anonymous Prompts',
    subtitle: 'Chat, share & route prompts your way',
    description:
      'Deliver anonymous HIDIE notes inside KONVA or explicitly opt in to WhatsApp delivery. Unregistered recipients cannot view post comments.',
    availabilityLabel: 'Operational · Explicit Delivery Choice',
    screenshotSrc: '/assets/aistudio/07_anonymous_mode_363ee1f7.png',
  },
  {
    id: 'communities',
    slideNumber: '08',
    title: 'Communities & Discovery',
    category: 'Discovery Circles',
    subtitle: 'Search & join shared interest rooms',
    description:
      'Discover music, gaming, travel, and cultural circles built around open expression and shared conversations.',
    availabilityLabel: 'Operational · Android App Showcase',
    screenshotSrc: '/assets/aistudio/08_communities_3db194f4.png',
  },
  {
    id: 'splash',
    slideNumber: '09',
    title: 'KONVA Launch Experience',
    category: 'Connect · Belong',
    subtitle: 'A platform by Prestech Innovation',
    description:
      'Welcome to KONVA—crafted in deep obsidian and brushed gold for modern social connection and private expression.',
    availabilityLabel: 'KONVA Brand Showcase',
    screenshotSrc: '/assets/aistudio/09_konva_splash_screen_a7120961.png',
  },
];

export const ILLUSTRATIVE_SCREENS = KONVA_SHOWCASE_SCREENS;

export function PhoneMockupFrame({
  screenId,
  screenshotSrc,
  title,
  onExpand,
}: {
  screenId: string;
  screenshotSrc?: string | null;
  title?: string;
  onExpand?: () => void;
}) {
  const matched = KONVA_SHOWCASE_SCREENS.find((s) => s.id === screenId);
  const resolvedSrc = screenshotSrc ?? matched?.screenshotSrc ?? KONVA_SHOWCASE_SCREENS[0].screenshotSrc;
  const resolvedTitle = title || matched?.title || 'KONVA Mobile Screen';

  return (
    <div className="relative mx-auto w-full max-w-[270px] sm:max-w-[290px] rounded-[2rem] p-2 konva-obsidian-glass-gold shadow-[0_28px_64px_-22px_rgba(0,0,0,0.95)] group">
      <div className="relative rounded-[1.55rem] overflow-hidden bg-[#040406] border border-white/10 aspect-[9/16]">
        <img
          src={resolvedSrc}
          alt={resolvedTitle}
          className="w-full h-full object-contain bg-[#040406] select-none transition-transform duration-500 group-hover:scale-[1.02]"
        />

        {/* Subtle inner specular reflection at top edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[1.55rem] ring-1 ring-inset ring-white/10"
        />

        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            className="absolute top-3 right-3 p-2 rounded-xl bg-black/65 backdrop-blur-md border border-[#D4AF37]/35 text-zinc-200 hover:text-[#F0D788] hover:border-[#D4AF37] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            aria-label={`Enlarge ${resolvedTitle}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

export function KonvaShowcaseGallery() {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const goToSlide = useCallback((index: number) => {
    const wrapped =
      ((index % KONVA_SHOWCASE_SCREENS.length) + KONVA_SHOWCASE_SCREENS.length) %
      KONVA_SHOWCASE_SCREENS.length;
    setActiveIndex(wrapped);
    const el = scrollRef.current;
    if (!el) return;
    const child = el.children[wrapped] as HTMLElement | undefined;
    if (child) {
      el.scrollTo({
        left: child.offsetLeft - Math.max(0, (el.clientWidth - child.clientWidth) / 2),
        behavior: 'smooth',
      });
    }
  }, []);

  useEffect(() => {
    if (!isAutoPlaying || isHoverPaused || lightboxIndex !== null) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % KONVA_SHOWCASE_SCREENS.length;
        const el = scrollRef.current;
        const child = el?.children[next] as HTMLElement | undefined;
        if (el && child) {
          el.scrollTo({
            left: child.offsetLeft - Math.max(0, (el.clientWidth - child.clientWidth) / 2),
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 4500);

    return () => window.clearInterval(timer);
  }, [isAutoPlaying, isHoverPaused, lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % KONVA_SHOWCASE_SCREENS.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + KONVA_SHOWCASE_SCREENS.length) % KONVA_SHOWCASE_SCREENS.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex]);

  const activeScreen = KONVA_SHOWCASE_SCREENS[activeIndex];
  const lightboxScreen =
    lightboxIndex !== null ? KONVA_SHOWCASE_SCREENS[lightboxIndex] : null;

  return (
    <div
      className="space-y-7"
      onMouseEnter={() => setIsHoverPaused(true)}
      onMouseLeave={() => setIsHoverPaused(false)}
    >
      {/* Interactive Slideshow Controls & Quick Screen Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="KONVA experience screens"
          className="flex flex-wrap items-center gap-2"
        >
          {KONVA_SHOWCASE_SCREENS.map((screen, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={screen.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setIsAutoPlaying(false);
                  goToSlide(idx);
                }}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                  active
                    ? 'konva-gold-btn font-semibold'
                    : 'konva-obsidian-glass text-zinc-300 hover:text-white hover:border-[#D4AF37]/40'
                }`}
              >
                <span className="font-mono mr-1.5 opacity-75">{screen.slideNumber}</span>
                {screen.title}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setIsAutoPlaying((v) => !v)}
            className="h-10 px-3.5 rounded-xl konva-glass-btn text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            aria-label={isAutoPlaying ? 'Pause slideshow' : 'Play slideshow'}
          >
            {isAutoPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 text-[#E6C667]" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-[#E6C667]" />
                <span>Auto-Slide</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsAutoPlaying(false);
              goToSlide(activeIndex - 1);
            }}
            className="w-10 h-10 rounded-xl konva-glass-btn text-zinc-200 hover:text-white flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsAutoPlaying(false);
              goToSlide(activeIndex + 1);
            }}
            className="w-10 h-10 rounded-xl konva-glass-btn text-zinc-200 hover:text-white flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            aria-label="Next slide"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Scrolling Glassmorphism Slideshow Track */}
      <div
        ref={scrollRef}
        className="konva-gallery-scroll flex gap-5 sm:gap-6 overflow-x-auto snap-x snap-mandatory pb-4 -mx-1 px-1"
      >
        {KONVA_SHOWCASE_SCREENS.map((screen, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <article
              key={screen.id}
              className={`snap-center shrink-0 w-[84vw] max-w-[325px] sm:w-[335px] rounded-3xl p-5 flex flex-col justify-between gap-4 transition-all duration-300 group ${
                isSelected
                  ? 'konva-obsidian-glass-gold'
                  : 'konva-obsidian-glass hover:border-[#D4AF37]/40 opacity-90 hover:opacity-100'
              }`}
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-[#E6C667]">
                    <span className="font-mono mr-1.5">{screen.slideNumber}.</span>
                    {screen.category}
                  </span>
                  <span className="text-zinc-400">Tap to preview</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    setLightboxIndex(idx);
                  }}
                  className="w-full block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-[2rem] transition-transform duration-300 group-hover:-translate-y-1"
                  aria-label={`Open full preview of ${screen.title}`}
                >
                  <PhoneMockupFrame
                    screenId={screen.id}
                    screenshotSrc={screen.screenshotSrc}
                    title={screen.title}
                  />
                </button>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-semibold text-white">{screen.title}</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIndex(idx);
                      setLightboxIndex(idx);
                    }}
                    className="p-2 rounded-lg konva-glass-btn text-zinc-200 hover:text-[#F0D788] shrink-0"
                    aria-label={`Enlarge ${screen.title}`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-[#E6C667] font-medium">{screen.subtitle}</p>
                <p className="text-xs text-zinc-300 leading-relaxed">{screen.description}</p>
                <div className="pt-1 text-[10px] text-zinc-500">{screen.availabilityLabel}</div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom Slide Progress Bar & Active Slide Caption Strip */}
      <div className="konva-obsidian-glass rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono font-semibold text-[#E6C667]">
            {activeScreen.slideNumber} / 0{KONVA_SHOWCASE_SCREENS.length}
          </span>
          <span className="text-white font-medium truncate">{activeScreen.title}</span>
          <span className="hidden sm:inline text-zinc-400 truncate">
            — {activeScreen.subtitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5" aria-label="Slide indicators">
          {KONVA_SHOWCASE_SCREENS.map((screen, idx) => (
            <button
              key={screen.id}
              type="button"
              onClick={() => {
                setIsAutoPlaying(false);
                goToSlide(idx);
              }}
              aria-label={`Go to slide ${idx + 1}: ${screen.title}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === activeIndex
                  ? 'w-7 bg-[#E6C667]'
                  : 'w-2 bg-white/20 hover:bg-white/40'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Fullscreen Glassmorphism Lightbox Modal */}
      {lightboxScreen && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${lightboxScreen.title} Preview`}
        >
          <div
            className="fixed inset-0 bg-black/88 backdrop-blur-md"
            onClick={() => setLightboxIndex(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-2xl konva-obsidian-glass-strong rounded-3xl p-6 sm:p-8 space-y-6 border border-[#D4AF37]/35">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[#E6C667] font-medium">
                  {lightboxScreen.slideNumber} · {lightboxScreen.category} ·{' '}
                  {lightboxScreen.availabilityLabel}
                </div>
                <h3 className="font-display text-2xl font-bold text-white mt-1">
                  {lightboxScreen.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                className="p-2.5 rounded-xl konva-glass-btn text-zinc-300 hover:text-white"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-6">
                <PhoneMockupFrame
                  screenId={lightboxScreen.id}
                  screenshotSrc={lightboxScreen.screenshotSrc}
                  title={lightboxScreen.title}
                />
              </div>
              <div className="md:col-span-6 space-y-4">
                <div className="text-sm font-semibold text-[#F0D788]">
                  {lightboxScreen.subtitle}
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  {lightboxScreen.description}
                </p>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + KONVA_SHOWCASE_SCREENS.length) %
                          KONVA_SHOWCASE_SCREENS.length
                      )
                    }
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium konva-glass-btn text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % KONVA_SHOWCASE_SCREENS.length)
                    }
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium konva-glass-btn text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const ApplicationPreviewShowcase = KonvaShowcaseGallery;
