import React, { useState } from 'react';
import { KeyRound, UserPlus } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { AdminRole, AdminSession, SafeAdminProfile } from '../types/index.ts';
import { formatDateTime, formatRoleLabel } from '../utils/format.ts';

interface AdminsResponse {
  admins: SafeAdminProfile[];
  roles: Array<{ role: AdminRole; label: string; description: string }>;
  sessions: AdminSession[];
}

export function AdministratorManagementPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<AdminsResponse>('/admins');
  const { hasPermission, sessionId } = useAuth();
  const canWrite = hasPermission('admins:write');
  const canManageSessions = hasPermission('sessions:manage');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('MODERATOR');
  const [password, setPassword] = useState('');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { type: 'suspend'; admin: SafeAdminProfile }
    | { type: 'revoke'; session: AdminSession }
    | null
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatedSecret(null);
    try {
      const res = await apiRequest<{ admin: SafeAdminProfile; totpSecretPreview?: string }>(
        '/admins',
        {
          method: 'POST',
          body: JSON.stringify({ name, email, role, password }),
        }
      );
      setName('');
      setEmail('');
      setPassword('');
      if (res.totpSecretPreview) {
        setCreatedSecret(`2FA TOTP Secret for ${res.admin.email}: ${res.totpSecretPreview}`);
      }
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to provision administrator.');
    }
  };

  const handleToggleStatus = async (admin: SafeAdminProfile) => {
    setError(null);
    try {
      const nextStatus = admin.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      await apiRequest(`/admins/${admin.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update administrator status.');
    }
  };

  const handleRevokeSession = async (id: string) => {
    setError(null);
    try {
      await apiRequest(`/sessions/${id}`, { method: 'DELETE' });
      await refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke session.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">
          Administrator Management & Active Sessions
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Provision administrators across all 7 backend-enforced RBAC roles and revoke active
          sessions immediately.
        </p>
      </div>

      {(loadError || error) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || error}
        </div>
      )}
      {createdSecret && (
        <div className="p-3.5 rounded-lg bg-[#171936] border border-[#20DDFB]/35 text-xs font-mono text-[#20DDFB]">
          {createdSecret}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {canWrite && (
          <form onSubmit={handleCreateAdmin} className="lg:col-span-5 konva-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <UserPlus className="w-4 h-4 text-[#20DDFB]" />
              <span>Provision Administrator Account</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nadia Osei"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nadia@prestech.io"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
              >
                {(data?.roles || []).map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Initial Password (min 10 chars)
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Strong initial password"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0D20] border border-slate-400/20 text-sm text-white focus:outline-none focus:border-[#20DDFB]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white konva-primary-btn"
            >
              Create Administrator & Provision 2FA
            </button>
          </form>
        )}

        <div className={`${canWrite ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
          <div className="konva-panel rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              Registered Administrators
            </h3>
            {loading && !data ? (
              <div className="h-16 rounded-lg bg-white/5 animate-pulse" />
            ) : !(data?.admins || []).length ? (
              <div className="text-xs text-slate-400 py-4">No registered administrators found.</div>
            ) : (
              <div className="divide-y divide-slate-400/10 text-xs">
                {(data?.admins || []).map((a) => (
                  <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-white">
                        {a.name} <span className="font-mono text-xs text-slate-400">{a.email}</span>
                      </div>
                      <div className="text-slate-400 mt-0.5">
                        {formatRoleLabel(a.role)} · 2FA {a.twoFactorEnabled ? 'Enforced' : 'Off'} · Last
                        login {formatDateTime(a.lastLoginAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          a.status === 'ACTIVE' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {a.status}
                      </span>
                      {canWrite && a.id !== 'adm_env_super' && (
                        <button
                          type="button"
                          onClick={() =>
                            a.status === 'ACTIVE'
                              ? setConfirmAction({ type: 'suspend', admin: a })
                              : void handleToggleStatus(a)
                          }
                          className="px-2.5 py-1 rounded bg-[#171936] text-slate-200 border border-slate-400/20"
                        >
                          {a.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="konva-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#E52DEB]" />
              <h3 className="font-display text-base font-semibold text-white">
                Tracked Administrator Sessions
              </h3>
            </div>
            {loading && !data ? (
              <div className="h-16 rounded-lg bg-white/5 animate-pulse" />
            ) : !(data?.sessions || []).length ? (
              <div className="text-xs text-slate-400 py-4">No active sessions recorded.</div>
            ) : (
              <div className="divide-y divide-slate-400/10 text-xs">
                {(data?.sessions || []).map((s) => (
                  <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-white font-medium">
                        {s.adminEmail} ({formatRoleLabel(s.role)})
                        {s.id === sessionId && (
                          <span className="ml-2 text-[#20DDFB] font-mono">Current Session</span>
                        )}
                      </div>
                      <div className="text-slate-400 font-mono mt-0.5">
                        {s.id} · IP {s.ipAddress} · Last active {formatDateTime(s.lastActiveAt)}
                      </div>
                    </div>
                    <div>
                      {s.revoked ? (
                        <span className="text-rose-400 font-semibold">REVOKED</span>
                      ) : canManageSessions ? (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'revoke', session: s })}
                          className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-200 border border-rose-500/30"
                        >
                          Revoke Session
                        </button>
                      ) : (
                        <span className="text-emerald-400 font-semibold">ACTIVE</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Role Reference */}
      <div className="konva-panel rounded-xl p-6 space-y-3">
        <h3 className="font-display text-base font-semibold text-white">
          RBAC Role Permission Summary
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(data?.roles || []).map((r) => (
            <div key={r.role} className="p-3.5 rounded-lg bg-[#0D0D20] border border-slate-400/15">
              <div className="font-semibold text-[#20DDFB]">{r.label}</div>
              <p className="text-slate-400 mt-1 leading-relaxed">{r.description}</p>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'suspend'
            ? 'Suspend Administrator Account'
            : 'Revoke Active Session'
        }
        description={
          confirmAction?.type === 'suspend'
            ? `Suspending ${confirmAction.admin.email} will immediately block login and revoke all active sessions for this administrator.`
            : confirmAction?.type === 'revoke'
              ? `Revoke session ${confirmAction.session.id} for ${confirmAction.session.adminEmail}? The session bearer token will be invalidated immediately.`
              : ''
        }
        confirmLabel={
          confirmAction?.type === 'suspend' ? 'Suspend Administrator' : 'Revoke Session'
        }
        tone="danger"
        busy={confirmBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (!confirmAction) return;
          setConfirmBusy(true);
          try {
            if (confirmAction.type === 'suspend') {
              await handleToggleStatus(confirmAction.admin);
            } else {
              await handleRevokeSession(confirmAction.session.id);
            }
            setConfirmAction(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}
