import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { KonvaLogo } from '../components/KonvaLogo.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { PlatformSettings } from '../types/index.ts';

interface SettingsResponse {
  settings: PlatformSettings;
}

export function PlatformSettingsPage() {
  const { data, error: loadError, refetch } = useApiQuery<SettingsResponse>('/settings');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('settings:write');

  const [form, setForm] = useState<PlatformSettings | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (data?.settings) {
      setForm(data.settings);
    }
  }, [data?.settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setError(null);
    setSavedNotice(false);
    try {
      await apiRequest('/settings', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setSavedNotice(true);
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  if (loadError && !form) {
    return (
      <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
        {loadError}
      </div>
    );
  }

  if (!form) {
    return <div className="konva-panel rounded-xl p-8 text-sm text-slate-400">Loading settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Platform Settings</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Configure backend infrastructure endpoints, security limits, and official brand asset
          integrity.
        </p>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4" />
          <span>Platform settings saved and audited.</span>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-8 konva-panel rounded-xl p-6 space-y-5">
          <h3 className="font-display text-base font-semibold text-white">
            Infrastructure & Security Policy
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Session Timeout (min)
              </label>
              <input
                type="number"
                min={15}
                max={1440}
                disabled={!canWrite}
                value={form.sessionTimeoutMinutes}
                onChange={(e) =>
                  setForm({ ...form, sessionTimeoutMinutes: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Auth Rate Limit / 15m
              </label>
              <input
                type="number"
                min={5}
                max={100}
                disabled={!canWrite}
                value={form.authRateLimitPer15Min}
                onChange={(e) =>
                  setForm({ ...form, authRateLimitPer15Min: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Soft-Delete Recovery (days)
              </label>
              <input
                type="number"
                min={7}
                max={365}
                disabled={!canWrite}
                value={form.softDeleteRecoveryDays}
                onChange={(e) =>
                  setForm({ ...form, softDeleteRecoveryDays: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white font-mono"
              />
            </div>
          </div>

          <div className="space-y-3.5 pt-2 border-t border-slate-400/10">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                KONVA NestJS Backend Base URL (server-side proxy only)
              </label>
              <input
                type="url"
                disabled={!canWrite}
                value={form.upstreamApiBaseUrl}
                onChange={(e) => setForm({ ...form, upstreamApiBaseUrl: e.target.value })}
                placeholder="https://api.konva.example.com"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Firebase Project ID (Backend Reference)
                </label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={form.firebaseProjectId}
                  onChange={(e) => setForm({ ...form, firebaseProjectId: e.target.value })}
                  placeholder="konva-production-id"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Supabase Storage URL (Backend Reference)
                </label>
                <input
                  type="url"
                  disabled={!canWrite}
                  value={form.supabaseUrl}
                  onChange={(e) => setForm({ ...form, supabaseUrl: e.target.value })}
                  placeholder="https://xyz.supabase.co"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white font-mono"
                />
              </div>
            </div>
          </div>

          {canWrite && (
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white konva-primary-btn"
            >
              Save Platform Settings
            </button>
          )}
        </form>

        <div className="lg:col-span-4 konva-panel rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-white">
            Official Logo Asset Lock
          </h3>
          <div className="p-6 rounded-lg bg-[#0D0D20] border border-slate-400/15 flex items-center justify-center">
            <KonvaLogo height={52} />
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Rendered directly from the supplied official asset{' '}
            <code className="text-[#20DDFB]">public/assets/aistudio/IMG_5924_aa79845b.png</code>{' '}
            with zero recoloring or distortion.
          </p>
        </div>
      </div>
    </div>
  );
}
