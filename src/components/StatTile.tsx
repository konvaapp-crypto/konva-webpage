interface StatTileProps {
  label: string;
  value: string | number;
  meta?: string;
  accent?: 'cyan' | 'magenta' | 'purple' | 'emerald' | 'amber';
}

export function StatTile({ label, value, meta, accent = 'cyan' }: StatTileProps) {
  const accentText =
    accent === 'magenta'
      ? 'text-[#E52DEB]'
      : accent === 'purple'
        ? 'text-[#9F6BFF]'
        : accent === 'emerald'
          ? 'text-emerald-400'
          : accent === 'amber'
            ? 'text-amber-400'
            : 'text-[#20DDFB]';

  return (
    <div className="konva-panel rounded-xl p-5 flex flex-col justify-between gap-3">
      <div className="text-xs font-medium text-slate-400 truncate">{label}</div>
      <div className="font-display text-2xl font-semibold tracking-tight text-white tabular-nums">
        {value}
      </div>
      {meta && <div className={`text-xs font-medium tabular-nums ${accentText}`}>{meta}</div>}
    </div>
  );
}
