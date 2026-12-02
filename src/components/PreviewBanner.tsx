import { Database, Info } from 'lucide-react';
import { Link } from 'react-router-dom';

export type DataSourceStatus = 'SUPABASE_LIVE' | 'UPSTREAM_LIVE' | 'UNCONFIGURED' | 'UNAVAILABLE';

interface PreviewBannerProps {
  previewMode?: boolean;
  dataSource?: DataSourceStatus;
  contextLabel?: string;
}

export function PreviewBanner({
  previewMode = false,
  dataSource,
  contextLabel,
}: PreviewBannerProps) {
  const shouldShow =
    previewMode || dataSource === 'UNCONFIGURED' || dataSource === 'UNAVAILABLE';
  if (!shouldShow) return null;

  const isUnavailable = dataSource === 'UNAVAILABLE';
  const title = isUnavailable
    ? 'Live Database Temporarily Unavailable'
    : 'Live Database Tables Not Connected';

  const defaultMessage = isUnavailable
    ? 'Unable to query live Supabase tables right now. Metrics display — until the connection recovers.'
    : 'Showing verified zero or — until SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or KONVA_API_BASE_URL live database tables are connected.';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#171936] border border-[#20DDFB]/20 text-xs text-slate-300">
      <div className="flex items-center gap-2.5">
        {isUnavailable ? (
          <Info className="w-4 h-4 text-amber-400 shrink-0" />
        ) : (
          <Database className="w-4 h-4 text-[#20DDFB] shrink-0" />
        )}
        <span>
          <strong className="font-medium text-white">{title}</strong>
          <span className="mx-1.5 text-slate-500">·</span>
          <span>{contextLabel || defaultMessage}</span>
        </span>
      </div>
      <Link
        to="/admin/settings"
        className="text-[#20DDFB] hover:text-white font-medium transition-colors whitespace-nowrap shrink-0"
      >
        Configure Connectors
      </Link>
    </div>
  );
}
