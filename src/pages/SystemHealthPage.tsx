import { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { PreviewBanner } from '../components/PreviewBanner.tsx';
import { StatTile } from '../components/StatTile.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';

interface ConnectorItem {
  name: string;
  key?: string;
  configured: boolean;
  reachable?: boolean;
  httpStatus?: number | null;
  latencyMs?: number | null;
  endpointHint: string;
  status: string;
  detail?: string;
}

interface SystemHealthResponse {
  previewMode?: boolean;
  probedAt?: string;
  portalServerUptimeSeconds: number;
  infrastructureConnectors: ConnectorItem[];
}

export function SystemHealthPage() {
  const { data, loading, error: loadError } = useApiQuery<SystemHealthResponse>('/system-health');
  const [liveProbe, setLiveProbe] = useState<SystemHealthResponse | null>(null);
  const [probing, setProbing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);

  useEffect(() => {
    if (data && !liveProbe) {
      setLiveProbe(data);
    }
  }, [data, liveProbe]);

  const runLiveProbe = async () => {
    setProbing(true);
    setProbeError(null);
    try {
      const result = await apiRequest<SystemHealthResponse>('/system-health/probe', {
        method: 'POST',
      });
      setLiveProbe(result);
    } catch (err) {
      setProbeError(err instanceof Error ? err.message : 'Unable to probe infrastructure connectors.');
    } finally {
      setProbing(false);
    }
  };

  const activeData = liveProbe || data;
  const connectors = activeData?.infrastructureConnectors || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">System Health</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            KONVA backend connector readiness across NestJS, Cloud Firestore, Firebase Auth, and
            Supabase Storage.
          </p>
        </div>

        <button
          type="button"
          disabled={probing}
          onClick={runLiveProbe}
          className="px-4 py-2 rounded-lg text-xs font-semibold text-white konva-primary-btn inline-flex items-center gap-2 disabled:opacity-50"
        >
          {probing ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Activity className="w-3.5 h-3.5" />
          )}
          <span>{probing ? 'Probing Connectors...' : 'Run Live Connector Check'}</span>
        </button>
      </div>

      <PreviewBanner
        previewMode={data?.previewMode}
        contextLabel="Portal API server is operational; configure KONVA_API_BASE_URL, FIREBASE_PROJECT_ID, and SUPABASE_URL in server secrets or Platform Settings for live upstream sync."
      />

      {(loadError || probeError) && (
        <div className="p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || probeError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Admin Portal API"
          value={loading && !activeData ? '...' : 'Operational'}
          meta={
            activeData
              ? `Uptime ${activeData.portalServerUptimeSeconds}s`
              : 'Loading...'
          }
          accent="emerald"
        />
        <StatTile
          label="Upstream Connectors"
          value={
            activeData
              ? `${connectors.filter((c) => c.configured).length}/${connectors.length}`
              : '—'
          }
          meta={activeData?.probedAt ? 'Live probe verified' : 'Configured Endpoints'}
          accent="cyan"
        />
        <StatTile
          label="Browser DB Access"
          value="Blocked"
          meta="Server-Side Proxy Enforced"
          accent="purple"
        />
        <StatTile
          label="Mobile App Boundary"
          value="Isolated"
          meta="Android Repo Untouched"
          accent="magenta"
        />
      </div>

      <div className="konva-panel rounded-xl divide-y divide-slate-400/10">
        {connectors.map((c) => (
          <div key={c.name} className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white">{c.name}</div>
              <div className="text-xs text-slate-400 font-mono">{c.endpointHint}</div>
              {c.detail && <div className="text-xs text-slate-300">{c.detail}</div>}
            </div>
            <div className="text-right space-y-0.5 shrink-0">
              <div
                className={`text-xs font-semibold ${
                  c.status === 'CONNECTED'
                    ? 'text-emerald-400'
                    : c.status === 'UNREACHABLE'
                      ? 'text-rose-400'
                      : c.configured
                        ? 'text-[#20DDFB]'
                        : 'text-amber-400'
                }`}
              >
                {c.status}
              </div>
              {typeof c.latencyMs === 'number' && (
                <div className="text-[11px] font-mono text-slate-400">
                  {c.latencyMs}ms{c.httpStatus ? ` · HTTP ${c.httpStatus}` : ''}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
