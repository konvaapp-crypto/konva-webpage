import React, { useState } from 'react';
import { Megaphone } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { PlatformAnnouncement } from '../types/index.ts';
import { formatDateTime, formatNumber } from '../utils/format.ts';

interface AnnouncementsResponse {
  announcements: PlatformAnnouncement[];
}

export function AnnouncementsPage() {
  const { data, refetch } = useApiQuery<AnnouncementsResponse>('/announcements');
  const { hasPermission } = useAuth();
  const canPublish = hasPermission('announcements:publish');

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pushNotification, setPushNotification] = useState(true);
  const [inAppBanner, setInAppBanner] = useState(true);
  const [audience, setAudience] = useState('ALL_USERS');
  const [error, setError] = useState<string | null>(null);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/announcements', {
        method: 'POST',
        body: JSON.stringify({ title, body, pushNotification, inAppBanner, audience }),
      });
      setTitle('');
      setBody('');
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish announcement.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Announcements</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Broadcast platform notices across both Push Notifications and In-App Announcements.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {canPublish && (
          <form onSubmit={handlePublish} className="lg:col-span-5 konva-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Megaphone className="w-4 h-4 text-[#E52DEB]" />
              <span>Compose Platform Announcement</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Announcement headline"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Audience Segment</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
              >
                <option value="ALL_USERS">All KONVA Users</option>
                <option value="PLUG_CREATORS">Plug Creators</option>
                <option value="GUARDIANS_AND_MINORS_DISCLOSURE">Safety Disclosure Audience</option>
                <option value="STAFF">Internal Staff</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-slate-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pushNotification}
                  onChange={(e) => setPushNotification(e.target.checked)}
                  className="accent-[#E52DEB]"
                />
                <span>Push Notification</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inAppBanner}
                  onChange={(e) => setInAppBanner(e.target.checked)}
                  className="accent-[#20DDFB]"
                />
                <span>In-App Announcement</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Message Body</label>
              <textarea
                required
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write announcement details..."
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white konva-primary-btn"
            >
              Publish Announcement
            </button>
          </form>
        )}

        <div className={`${canPublish ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
          {(data?.announcements || []).map((a) => (
            <div key={a.id} className="konva-panel rounded-xl p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>
                  <strong className="text-[#20DDFB]">{a.audience}</strong> · Push:{' '}
                  {a.channels.pushNotification ? 'Yes' : 'No'} · In-App:{' '}
                  {a.channels.inAppBanner ? 'Yes' : 'No'}
                </span>
                <span className="font-mono">{formatDateTime(a.createdAt)}</span>
              </div>
              <div className="text-sm font-semibold text-white">{a.title}</div>
              <p className="text-xs text-slate-300 leading-relaxed">{a.body}</p>
              <div className="text-[11px] text-slate-400 pt-1">
                Published by {a.publishedBy} · Est. Reach {formatNumber(a.estimatedReach)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
