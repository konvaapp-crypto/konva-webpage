import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Download, Menu, X } from 'lucide-react';
import { KonvaLogo } from '../components/KonvaLogo.tsx';

const PUBLIC_NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/features', label: 'Features', end: false },
  { to: '/about', label: 'About', end: false },
  { to: '/download', label: 'Download', end: false },
  { to: '/contact', label: 'Contact', end: false },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#0D0D20] text-white flex flex-col overflow-x-clip">
      {/* Top Navigation (3-zone contract: Logo — 5 clean nav links — Primary Download CTA) */}
      <header className="sticky top-0 z-40 h-16 sm:h-20 bg-[#0D0D20]/90 backdrop-blur-xl border-b border-white/10">
        <div className="w-full max-w-6xl mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-3 sm:gap-8">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] rounded-lg shrink-0"
            aria-label="KONVA Home"
          >
            <KonvaLogo height={30} />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] rounded-sm ${
                    isActive
                      ? 'text-white border-[#20DDFB]'
                      : 'text-slate-300 border-transparent hover:text-white hover:border-white/25'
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
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 min-h-[40px] rounded-lg text-xs font-semibold text-white konva-primary-btn whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="sm:hidden">Download</span>
              <span className="hidden sm:inline">Download KONVA</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-[#17172C] border border-white/10 text-slate-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#0D0D20]/98 backdrop-blur-xl border-b border-white/10 px-4 py-4 space-y-2.5 shadow-2xl">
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
                        ? 'bg-[#762EFF]/20 text-white border border-[#E52DEB]/35'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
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
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white konva-primary-btn"
              >
                <Download className="w-4 h-4" />
                <span>Download KONVA</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Public Website Footer */}
      <footer className="border-t border-white/10 bg-[#0A0A1A]">
        <div className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-14 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
            <div className="md:col-span-5 space-y-4">
              <KonvaLogo height={34} />
              <p className="font-display text-sm font-semibold tracking-wider text-slate-200">
                KONVA — CONNECT. EXPRESS. BELONG.
              </p>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                A social expression and communication platform crafted by Prestech Innovation for
                meaningful connections, private conversations, and creator experiences.
              </p>
            </div>

            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-xs">
              <div className="space-y-3">
                <div className="font-semibold text-white">Platform</div>
                <ul className="space-y-2.5 text-slate-400">
                  <li>
                    <Link to="/features" className="hover:text-white transition-colors">
                      Features
                    </Link>
                  </li>
                  <li>
                    <Link to="/download" className="hover:text-white transition-colors">
                      Download
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="hover:text-white transition-colors">
                      About
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <div className="font-semibold text-white">Legal & Support</div>
                <ul className="space-y-2.5 text-slate-400">
                  <li>
                    <Link to="/assistant" className="hover:text-white transition-colors">
                      KONVA Assistant
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="hover:text-white transition-colors">
                      Contact
                    </Link>
                  </li>
                  <li>
                    <Link to="/privacy" className="hover:text-white transition-colors">
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link to="/terms" className="hover:text-white transition-colors">
                      Terms and Conditions
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-3 col-span-2 sm:col-span-1">
                <div className="font-semibold text-white">Contact</div>
                <ul className="space-y-2.5 text-slate-400">
                  <li>Prestech Innovation</li>
                  <li>
                    <a
                      href="mailto:konva.app@gmail.com"
                      className="text-[#20DDFB] hover:text-white transition-colors"
                    >
                      konva.app@gmail.com
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <div>
              © {new Date().getFullYear()} Prestech Innovation. KONVA — A platform by Prestech
              Innovation. All rights reserved.
            </div>
            <Link
              to="/admin/login"
              className="text-[11px] font-medium tracking-wider text-slate-500 hover:text-slate-300 border border-white/10 hover:border-white/25 rounded-md px-2.5 py-1 transition-colors whitespace-nowrap"
            >
              ADMIN PORTAL
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
