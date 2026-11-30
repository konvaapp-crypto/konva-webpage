import { useState } from 'react';

interface SeriesPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export function AreaTrendChart({
  data,
  primaryLabel,
  secondaryLabel,
  height = 220,
}: {
  data: SeriesPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!data.length) return null;

  const width = 640;
  const padX = 24;
  const padY = 20;
  const maxVal = Math.max(...data.flatMap((d) => [d.primary, d.secondary || 0]), 1);

  const toX = (idx: number) =>
    padX + (idx / Math.max(data.length - 1, 1)) * (width - padX * 2);
  const toY = (val: number) =>
    height - padY - (val / maxVal) * (height - padY * 2);

  const primaryPoints = data.map((d, i) => `${toX(i)},${toY(d.primary)}`).join(' ');
  const areaPath = `M ${toX(0)},${height - padY} L ${data
    .map((d, i) => `${toX(i)},${toY(d.primary)}`)
    .join(' L ')} L ${toX(data.length - 1)},${height - padY} Z`;

  const secondaryPoints = data.some((d) => typeof d.secondary === 'number')
    ? data.map((d, i) => `${toX(i)},${toY(d.secondary || 0)}`).join(' ')
    : null;

  const active = hoverIdx !== null ? data[hoverIdx] : data[data.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4 text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#20DDFB]" />
            {primaryLabel}: <strong className="text-white tabular-nums">{active.primary.toLocaleString()}</strong>
          </span>
          {secondaryLabel && typeof active.secondary === 'number' && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#E52DEB]" />
              {secondaryLabel}: <strong className="text-white tabular-nums">{active.secondary.toLocaleString()}</strong>
            </span>
          )}
        </div>
        <span className="text-slate-400 font-mono">{active.label}</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={primaryLabel}
      >
        <defs>
          <linearGradient id="konvaCyanArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#20DDFB" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#762EFF" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((step) => {
          const y = height - padY - step * (height - padY * 2);
          return (
            <line
              key={step}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="rgba(148,163,184,0.12)"
              strokeDasharray="3 4"
            />
          );
        })}

        <path d={areaPath} fill="url(#konvaCyanArea)" />
        <polyline
          fill="none"
          stroke="#20DDFB"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={primaryPoints}
        />

        {secondaryPoints && (
          <polyline
            fill="none"
            stroke="#E52DEB"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={secondaryPoints}
          />
        )}

        {data.map((d, i) => {
          const cx = toX(i);
          const cy = toY(d.primary);
          return (
            <g key={d.label}>
              <circle
                cx={cx}
                cy={cy}
                r={hoverIdx === i ? 5 : 3}
                fill="#20DDFB"
                stroke="#0D0D20"
                strokeWidth="1.5"
              />
              <text
                x={cx}
                y={height - 3}
                textAnchor="middle"
                fontSize="11"
                fill="#94A3B8"
              >
                {d.label}
              </text>
              <rect
                x={cx - 24}
                y={0}
                width={48}
                height={height}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function BarComparisonChart({
  items,
}: {
  items: Array<{ label: string; value: number; displayValue: string; accent?: string }>;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-3.5">
      {items.map((item, idx) => {
        const pct = Math.max(4, Math.round((item.value / max) * 100));
        const gradient =
          item.accent ||
          (idx % 3 === 0
            ? 'from-[#20DDFB] to-[#762EFF]'
            : idx % 3 === 1
              ? 'from-[#762EFF] to-[#E52DEB]'
              : 'from-[#E52DEB] to-[#20DDFB]');
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">{item.label}</span>
              <span className="text-white font-mono tabular-nums">{item.displayValue}</span>
            </div>
            <div className="h-2 rounded-full bg-[#0D0D20] overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${gradient}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
