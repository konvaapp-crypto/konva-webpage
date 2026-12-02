import { useEffect, useState } from 'react';

export type PortalDeploymentMode = 'all' | 'public' | 'admin';

export interface RuntimePortalConfig {
  portalMode: PortalDeploymentMode;
  adminPortalUrl: string | null;
  publicWebsiteUrl: string | null;
}

function normalizeMode(raw: string | undefined): PortalDeploymentMode {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'public' || val === 'admin') return val;
  return 'all';
}

const INITIAL_CONFIG: RuntimePortalConfig = {
  portalMode: normalizeMode(import.meta.env.VITE_PORTAL_MODE as string | undefined),
  adminPortalUrl: ((import.meta.env.VITE_ADMIN_PORTAL_URL as string | undefined) || '').trim() || null,
  publicWebsiteUrl:
    ((import.meta.env.VITE_PUBLIC_WEBSITE_URL as string | undefined) || '').trim() || null,
};

let cachedRuntimeConfig: RuntimePortalConfig | null = null;
let inflightPromise: Promise<RuntimePortalConfig> | null = null;

async function fetchRuntimeConfig(): Promise<RuntimePortalConfig> {
  if (cachedRuntimeConfig) return cachedRuntimeConfig;
  if (!inflightPromise) {
    inflightPromise = fetch('/api/public/runtime-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: Partial<RuntimePortalConfig> | null) => {
        const merged: RuntimePortalConfig = {
          portalMode: json?.portalMode
            ? normalizeMode(json.portalMode)
            : INITIAL_CONFIG.portalMode,
          adminPortalUrl: json?.adminPortalUrl || INITIAL_CONFIG.adminPortalUrl,
          publicWebsiteUrl: json?.publicWebsiteUrl || INITIAL_CONFIG.publicWebsiteUrl,
        };
        cachedRuntimeConfig = merged;
        return merged;
      })
      .catch(() => {
        cachedRuntimeConfig = INITIAL_CONFIG;
        return INITIAL_CONFIG;
      });
  }
  return inflightPromise;
}

export function useRuntimeConfig(): RuntimePortalConfig {
  const [config, setConfig] = useState<RuntimePortalConfig>(cachedRuntimeConfig || INITIAL_CONFIG);

  useEffect(() => {
    let active = true;
    void fetchRuntimeConfig().then((resolved) => {
      if (active) setConfig(resolved);
    });
    return () => {
      active = false;
    };
  }, []);

  return config;
}
