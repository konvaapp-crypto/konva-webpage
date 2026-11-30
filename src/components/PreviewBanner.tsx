import { Info } from 'lucide-react';
import { Link } from 'react-router-dom';

interface PreviewBannerProps {
  previewMode?: boolean;
  contextLabel?: string;
}

export function PreviewBanner({ previewMode = true, contextLabel }: PreviewBannerProps) {
  if (!previewMode) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#171936] border border-[#20DDFB]/20 text-xs text-slate-300">
      <div className="flex items-center gap-2.5">
        <Info className="w-4 h-4 text-[#20DDFB] shrink-0" />
        <span>
          <strong className="font-medium text-white">Development Preview Dataset</strong>
          <span className="mx-1.5 text-slate-500">·</span>
          <span>
            {contextLabel ||
              'Displaying preview platform records until the NestJS, Firestore, and Supabase upstream connectors are configured.'}
          </span>
        </span>
      </div>
      <Link
        to="/settings"
        className="text-[#20DDFB] hover:text-white font-medium transition-colors whitespace-nowrap shrink-0"
      >
        Configure Connectors
      </Link>
    </div>
  );
}
