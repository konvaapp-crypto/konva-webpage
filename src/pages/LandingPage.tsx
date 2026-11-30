import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { KonvaLogo } from '../components/KonvaLogo.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';

const LANDING_BG_SRC = '/assets/aistudio/EE1F18CA-A852-41ED-B2AB-22FE24F3C985_be9c8a9d.png';

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#0D0D20] text-white flex flex-col relative overflow-hidden">
      {/* Supplied KONVA Key Visual Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <img
          src={LANDING_BG_SRC}
          alt=""
          className="w-full h-full object-cover object-[50%_20%] opacity-55"
          referrerPolicy="no-referrer"
        />
        {/* Multi-stop midnight navy scrims to preserve WCAG contrast across viewports */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0D0D20]/85 via-[#0D0D20]/55 to-[#0D0D20]/95" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(13,13,32,0.78) 0%, rgba(13,13,32,0.45) 58%, rgba(13,13,32,0.9) 100%)',
          }}
        />
      </div>

      {/* Restrained geometric & gradient ambient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 left-1/2 -translate-x-1/2 w-[820px] h-[440px] rounded-full blur-3xl konva-ambient-motion z-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(118,46,255,0.24) 0%, rgba(229,45,235,0.14) 45%, transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-56 right-[-10%] w-[540px] h-[540px] rounded-full blur-3xl opacity-20 z-0"
        style={{
          background: 'radial-gradient(circle, rgba(32,221,251,0.28) 0%, transparent 70%)',
        }}
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 lg:px-10 h-20 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] rounded-lg"
          aria-label="KONVA Admin Portal Home"
        >
          <KonvaLogo height={36} />
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-200">
          <span className="text-slate-300 whitespace-nowrap">Prestech Innovation</span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-200 whitespace-nowrap">Secure Platform Management</span>
        </nav>

        <Link
          to={isAuthenticated ? '/overview' : '/login'}
          className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#17172C]/90 hover:bg-[#1F1F3A] border border-white/15 backdrop-blur-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
        >
          {isAuthenticated ? 'Open Console' : 'Administrator Login'}
        </Link>
      </header>

      {/* Centered Minimalist Enterprise Hero */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 lg:px-10 py-16">
        <div className="w-full max-w-3xl text-center space-y-8">
          <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#20DDFB]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Secure Platform Management</span>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white text-balance leading-[1.08] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
              KONVA ADMINISTRATION
            </h1>
            <p className="font-display text-xl sm:text-2xl font-medium konva-gradient-text text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]">
              One platform. Complete control.
            </p>
          </div>

          <p className="max-w-xl mx-auto text-base sm:text-lg text-slate-200 leading-relaxed font-normal drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)]">
            Manage, monitor and secure the KONVA ecosystem through one central administration
            platform.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to={isAuthenticated ? '/overview' : '/login'}
              className="px-7 py-3.5 rounded-xl text-sm font-semibold text-white konva-primary-btn inline-flex items-center gap-2.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
            >
              <span>{isAuthenticated ? 'Return to Dashboard' : 'Administrator Login'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="pt-8 border-t border-white/15 max-w-lg mx-auto flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-300">
            <span>Role-Based Governance</span>
            <span aria-hidden="true">·</span>
            <span>Two-Factor Authentication</span>
            <span aria-hidden="true">·</span>
            <span>Immutable Audit Trail</span>
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 lg:px-10 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <span>KONVA Admin Portal · Operated by Prestech Innovation</span>
        <span>Authorized Administrative Personnel Only</span>
      </footer>
    </div>
  );
}
