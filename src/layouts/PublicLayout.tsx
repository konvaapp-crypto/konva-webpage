import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Download, Menu, X } from 'lucide-react';
import { KonvaLogo } from '../components/KonvaLogo.tsx';
import { useRuntimeConfig } from '../hooks/useRuntimeConfig.ts';

const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/features', label: 'Features', end: false },
  { to: '/about', label: 'About', end: false },
  { to: '/download', label: 'Download', end: false },
  { to: '/contact', label: 'Contact', end: false },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { portalMode, adminPortalUrl } = useRuntimeConfig();

  return (
    <div className="relative min-h-screen bg-[#040406] text-white flex flex-col overflow-x-clip selection:bg-[#F3C64F]/30 selection:text-white">
      {/* Reference-Matched Obsidian Atmosphere: Electric Violet/Cyan Left Aura + Warm Gold Right Beams */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute -top-32 -left-24 w-[680px] h-[520px] rounded-full blur-3xl opacity-35"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(139,44,255,0.28) 0%, rgba(32,221,251,0.08) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute -top-28 right-[-8%] w-[760px] h-[540px] rounded-full blur-3xl opacity-35"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(243,198,79,0.22) 0%, rgba(169,121,20,0.09) 48%, transparent 72%)',
          }}
        />
        <div
          className="absolute bottom-[-16%] left-1/2 -translate-x-1/2 w-[960px] h-[360px] rounded-full blur-3xl opacity-25"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(243,198,79,0.18) 0%, transparent 72%)',
          }}
        />
      </div>

      {/* Floating Glass Top Navigation Bar (3-zone contract: Logo — 5 Nav Links — Download CTA) */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-2.5 sm:pt-3.5 pb-1">
        <div className="w-full max-w-6xl mx-auto h-14 sm:h-16 px-4 sm:px-6 rounded-2xl bg-[#07070B]/78 backdrop-blur-2xl border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_14px_40px_-14px_rgba(0,0,0,0.92),0_0_24px_-14px_rgba(243,198,79,0.28)] flex items-center justify-between gap-3 sm:gap-6">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3C64F] rounded-lg shrink-0"
            aria-label="KONVA Home"
          >
            <KonvaLogo height={28} />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-2 text-sm font-medium text-zinc-300"
          >
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 px-4 py-1.5 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3C64F] ${
                    isActive
                      ? 'text-[#FFE89E] border-[#F3C64F]/65 bg-[#F3C64F]/10 shadow-[0_0_16px_-6px_rgba(243,198,79,0.5)]'
                      : 'text-zinc-300 border-transparent hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/download"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold text-[#FFE89E] konva-android-glass-btn whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3C64F]"
            >
              <Download className="w-3.5 h-3.5 text-[#F3C64F]" />
              <span className="sm:hidden">Download</span>
              <span className="hidden sm:inline">Download App</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl konva-obsidian-glass text-zinc-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3C64F]"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Frosted Glass Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-2 max-w-6xl mx-auto rounded-2xl bg-[#07070A]/94 backdrop-blur-2xl border border-[#F3C64F]/30 px-4 py-4 space-y-2.5 shadow-2xl">
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {PUBLIC_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `px-4 py-3 min-h-[44px] flex items-center rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#F3C64F]/15 text-[#FFE89E] border border-[#F3C64F]/50'
                        : 'text-zinc-300 hover:text-white hover:bg-white/5'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="pt-1">
              <Link
                to="/download"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-[#FFE89E] konva-android-glass-btn"
              >
                <Download className="w-4 h-4 text-[#F3C64F]" />
                <span>Download App</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      {/* Glassmorphism Public Website Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#040406]/90 backdrop-blur-2xl">
        <div className="konva-gold-horizon w-full" aria-hidden="true" />
        <div className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-14 space-y-10">
          <div className="konva-obsidian-glass rounded-3xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
            <div className="md:col-span-5 space-y-4">
              <KonvaLogo height={34} />
              <p className="font-display text-sm font-semibold tracking-wider text-white">
                KONVA — <span className="konva-gold-text">CONNECT. EXPRESS. BELONG.</span>
              </p>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-sm">
                A social expression and communication platform crafted by Prestech Innovation for
                meaningful connections, private conversations, and creator experiences.
              </p>
            </div>

            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-xs">
              <div className="space-y-3">
                <div className="font-semibold text-white">Platform</div>
                <ul className="space-y-2.5 text-zinc-400">
                  <li>
                    <Link to="/features" className="hover:text-[#FFE89E] transition-colors">
                      Features
                    </Link>
                  </li>
                  <li>
                    <Link to="/download" className="hover:text-[#FFE89E] transition-colors">
                      Download
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="hover:text-[#FFE89E] transition-colors">
                      About
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <div className="font-semibold text-white">Legal &amp; Support</div>
                <ul className="space-y-2.5 text-zinc-400">
                  <li>
                    <Link to="/assistant" className="hover:text-[#FFE89E] transition-colors">
                      KONVA Assistant
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="hover:text-[#FFE89E] transition-colors">
                      Contact
                    </Link>
                  </li>
                  <li>
                    <Link to="/privacy" className="hover:text-[#FFE89E] transition-colors">
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link to="/terms" className="hover:text-[#FFE89E] transition-colors">
                      Terms and Conditions
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-3 col-span-2 sm:col-span-1">
                <div className="font-semibold text-white">Contact</div>
                <ul className="space-y-2.5 text-zinc-400">
                  <li>Prestech Innovation</li>
                  <li>
                    <a
                      href="mailto:konva.app@gmail.com"
                      className="text-[#F3C64F] hover:text-white transition-colors"
                    >
                      konva.app@gmail.com
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
            <div>
              © {new Date().getFullYear()} Prestech Innovation. KONVA — A platform by Prestech
              Innovation. All rights reserved.
            </div>
            {portalMode === 'public' ? (
              adminPortalUrl ? (
                <a
                  href={adminPortalUrl}
                  rel="noopener noreferrer"
                  className="text-[11px] font-medium tracking-wider text-zinc-400 hover:text-white konva-glass-btn rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap"
                >
                  ADMIN PORTAL
                </a>
              ) : null
            ) : (
              <Link
                to="/admin/login"
                className="text-[11px] font-medium tracking-wider text-zinc-400 hover:text-white konva-glass-btn rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap"
              >
                ADMIN PORTAL
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
