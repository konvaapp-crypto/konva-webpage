import { useEffect, useState } from 'react';
import { KonvaLogo } from './KonvaLogo.tsx';

interface SplashScreenProps {
  ready: boolean;
}

export function SplashScreen({ ready }: SplashScreenProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [forceRelease, setForceRelease] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [unmounted, setUnmounted] = useState(false);

  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinElapsed(true), 450);
    // Hard safety cap so splash screen never blocks indefinitely
    const maxTimer = window.setTimeout(() => setForceRelease(true), 1500);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  useEffect(() => {
    if ((ready && minElapsed) || forceRelease) {
      setFadingOut(true);
      const fadeTimer = window.setTimeout(() => setUnmounted(true), 280);
      return () => window.clearTimeout(fadeTimer);
    }
    return undefined;
  }, [ready, minElapsed, forceRelease]);

  if (unmounted) return null;

  return (
    <div
      role="status"
      aria-label="Loading KONVA"
      className={`fixed inset-0 z-[100] bg-[#0D0D20] flex flex-col items-center justify-center px-6 transition-opacity duration-300 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center gap-7">
        {/* Restrained ambient glow behind the unmodified logo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-12 rounded-full opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(118,46,255,0.45) 0%, rgba(229,45,235,0.28) 45%, rgba(32,221,251,0.18) 75%, transparent 100%)',
          }}
        />

        <div className="relative z-10">
          <KonvaLogo height={72} showWordmark={false} />
        </div>

        <div className="relative z-10 w-44 h-[2px] rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full w-20 rounded-full konva-splash-progress"
            style={{
              background: 'linear-gradient(90deg, #20DDFB 0%, #762EFF 50%, #E52DEB 100%)',
            }}
          />
        </div>

        <div className="relative z-10 text-[11px] font-medium tracking-[0.26em] text-slate-400">
          KONVA · CONNECT. EXPRESS. BELONG.
        </div>
      </div>
    </div>
  );
}
