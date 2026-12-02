import { Link } from 'react-router-dom';
import { ArrowRight, Globe2, Layers, ShieldCheck } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

export function AboutPage() {
  usePageMeta(
    'About KONVA — Prestech Innovation',
    'Learn about KONVA and Prestech Innovation, our mission for authentic social expression, and our privacy-first communication principles.'
  );

  return (
    <PublicLayout>
      <section className="py-16 sm:py-24 px-5 sm:px-8 border-b border-white/10">
        <div className="w-full max-w-5xl mx-auto space-y-6">
          <div className="text-xs font-medium tracking-wider uppercase text-[#E6C667]">
            KONVA — A platform by Prestech Innovation
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white text-balance">
            Built to give digital communities space to connect, express, and belong.
          </h1>
          <p className="text-base sm:text-lg text-zinc-300 leading-relaxed max-w-3xl">
            Prestech Innovation created KONVA to unify open social discovery, ephemeral private
            messaging, anonymous expression through HIDIE, and curated adult creator spaces under
            clear safety and privacy standards.
          </p>
        </div>
      </section>

      <section className="py-16 sm:py-20 px-5 sm:px-8">
        <div className="w-full max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="konva-obsidian-glass rounded-3xl p-7 space-y-3">
            <Globe2 className="w-6 h-6 text-[#E6C667]" />
            <h2 className="font-display text-xl font-semibold text-white">International Craft</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Engineered for mobile-first communities with fast media delivery, clean typography,
              and dependable performance across everyday devices.
            </p>
          </div>

          <div className="konva-obsidian-glass rounded-3xl p-7 space-y-3">
            <Layers className="w-6 h-6 text-[#E6C667]" />
            <h2 className="font-display text-xl font-semibold text-white">Clear Boundaries</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              From 6-hour K10 message auto-disappearance to explicit sender consent on HIDIE
              WhatsApp routing and 18+ gating on Plug, product boundaries are built into the
              architecture.
            </p>
          </div>

          <div className="konva-obsidian-glass rounded-3xl p-7 space-y-3">
            <ShieldCheck className="w-6 h-6 text-[#E6C667]" />
            <h2 className="font-display text-xl font-semibold text-white">Accountable Governance</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Safety enforcement combines automated triage with human moderation review, transparent
              disclosures, and strictly audited administrative controls.
            </p>
          </div>
        </div>

        <div className="w-full max-w-5xl mx-auto mt-12 konva-obsidian-glass-gold rounded-3xl p-8 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-1">
            <h3 className="font-display text-xl font-semibold text-white">
              Have questions for Prestech Innovation?
            </h3>
            <p className="text-sm text-zinc-300">
              Reach our team directly via our Contact page or at konva.app@gmail.com.
            </p>
          </div>
          <Link
            to="/contact"
            className="px-6 py-3 rounded-xl text-xs font-semibold konva-gold-btn inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span>Contact Us</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
