import { useState } from 'react';

interface KonvaLogoProps {
  className?: string;
  height?: number;
  showWordmark?: boolean;
}

const SUPPLIED_LOGO_SRC = '/assets/aistudio/IMG_5924_aa79845b.png';
const FALLBACK_LOGO_SRC = '/assets/konva-logo.svg';

/**
 * Renders the supplied KONVA brand logo inside a square 1:1 emblem frame so the
 * glowing orbital "K" mark displays intact without recoloring or aspect distortion.
 */
export function KonvaLogo({
  className = '',
  height = 34,
  showWordmark = true,
}: KonvaLogoProps) {
  const [src, setSrc] = useState(SUPPLIED_LOGO_SRC);
  const usingFallback = src === FALLBACK_LOGO_SRC;

  if (usingFallback) {
    return (
      <img
        src={src}
        alt="KONVA"
        style={{ height: `${height}px`, width: 'auto' }}
        className={`block object-contain select-none shrink-0 ${className}`}
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}>
      <span
        style={{ width: `${height}px`, height: `${height}px` }}
        className="relative inline-flex items-center justify-center rounded-xl overflow-hidden bg-[#080816] ring-1 ring-white/15 shrink-0"
      >
        <img
          src={src}
          alt={showWordmark ? '' : 'KONVA'}
          aria-hidden={showWordmark ? true : undefined}
          className="w-full h-full object-cover object-center scale-[1.22] pointer-events-none"
          referrerPolicy="no-referrer"
          onError={() => setSrc(FALLBACK_LOGO_SRC)}
        />
      </span>
      {showWordmark && (
        <span
          className="font-display font-bold tracking-[0.14em] text-white leading-none"
          style={{ fontSize: `${Math.max(15, Math.round(height * 0.52))}px` }}
        >
          KONVA
        </span>
      )}
    </span>
  );
}
