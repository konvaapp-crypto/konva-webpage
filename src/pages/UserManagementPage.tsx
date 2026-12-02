import { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { PlatformUser } from '../types/index.ts';
import { formatDateTime, formatNumber, formatTimeRemaining } from '../utils/format.ts';

interface UsersResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  recoveryWindowDays: number;
  users: PlatformUser[];
}

export function UserManagementPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<UsersResponse>('/users');
  const { hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmSoftDeleteUser, setConfirmSoftDeleteUser] = useState<PlatformUser | null>(null);

  const canWrite = hasPermission('users:write');
  const canLegalHold = hasPermission('users:legal_hold');

  const filtered = useMemo(() => {
    return (data?.users || []).filter((u) => {
      const matchesStatus = statusFilter === 'ALL' || u.accountStatus === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        u.handle.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data?.users, search, statusFilter]);

  const handleSoftDelete = async (user: PlatformUser) => {
    setBusyId(user.id);
    setActionError(null);
    try {
      await apiRequest(`/users/${user.id}/soft-delete`, { method: 'POST' });
      setConfirmSoftDeleteUser(null);
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to soft-delete account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRecover = async (user: PlatformUser) => {
    setBusyId(user.id);
    setActionError(null);
    try {
      await apiRequest(`/users/${user.id}/recover`, { method: 'POST' });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to recover account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLegalHold = async (user: PlatformUser) => {
    setBusyId(user.id);
    setActionError(null);
    try {
      const release = user.accountStatus === 'LEGAL_HOLD';
      await apiRequest(`/users/${user.id}/legal-hold`, {
        method: 'POST',
        body: JSON.stringify(
          release
            ? { releaseHold: true }
            : { releaseHold: false, reason: 'Preservation directive applied via User Management' }
        ),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update legal hold.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspend = async (user: PlatformUser) => {
    setBusyId(user.id);
    setActionError(null);
    try {
      await apiRequest(`/users/${user.id}/suspend`, {
        method: 'POST',
        body: JSON.stringify({ suspend: user.accountStatus !== 'SUSPENDED' }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update suspension.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyToggle = async (user: PlatformUser) => {
    setBusyId(user.id);
    setActionError(null);
    try {
      await apiRequest(`/users/${user.id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ verified: !user.verified }),
      });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update verification badge.');
    } finally {
      setBusyId(null);
    }
  };

  const columns: ColumnDef<PlatformUser>[] = [
    {
      key: 'identity',
      header: 'Account',
      render: (u) => (
        <div>
          <div className="font-medium text-white">
            {u.displayName} <span className="text-slate-400 font-mono text-xs">{u.handle}</span>
            {u.verified && <span className="ml-2 text-[10px] text-[#20DDFB] font-semibold">VERIFIED</span>}
          </div>
          <div className="text-xs text-slate-400">
            {u.email} · {u.region}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Lifecycle State',
      render: (u) => {
        const tone =
          u.accountStatus === 'ACTIVE'
            ? 'text-emerald-400'
            : u.accountStatus === 'DEACTIVATED_SOFT_DELETE'
              ? 'text-amber-400'
              : 'text-rose-400';
        return (
          <div className="space-y-0.5">
            <div className={`text-xs font-semibold ${tone}`}>{u.accountStatus}</div>
            {u.recoveryDeadline && (
              <div className="text-[11px] text-slate-400 font-mono">
                Recovery: {formatTimeRemaining(u.recoveryDeadline)}
              </div>
            )}
            {u.legalHoldReason && (
              <div className="text-[11px] text-rose-300 max-w-xs truncate" title={u.legalHoldReason}>
                {u.legalHoldReason}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'followers',
      header: 'Followers',
      align: 'right',
      render: (u) => <span className="font-mono">{formatNumber(u.followersCount)}</span>,
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (u) => <span className="text-xs font-mono text-slate-400">{formatDateTime(u.joinedAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Governance Actions',
      align: 'right',
      render: (u) => (
        <div className="inline-flex flex-wrap justify-end items-center gap-2">
          {canWrite && u.accountStatus === 'ACTIVE' && (
            <>
              <button
                type="button"
                disabled={busyId === u.id}
                onClick={() => handleVerifyToggle(u)}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#171936] text-[#20DDFB] hover:text-white border border-[#20DDFB]/30 disabled:opacity-50"
              >
                {u.verified ? 'Unverify' : 'Verify'}
              </button>
              <button
                type="button"
                disabled={busyId === u.id}
                onClick={() => handleSuspend(u)}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 border border-rose-500/30 disabled:opacity-50"
              >
                Suspend
              </button>
              <button
                type="button"
                disabled={busyId === u.id}
                onClick={() => setConfirmSoftDeleteUser(u)}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 border border-amber-500/30 disabled:opacity-50"
              >
                Soft Delete
              </button>
            </>
          )}
          {canWrite && (u.accountStatus === 'DEACTIVATED_SOFT_DELETE' || u.accountStatus === 'SUSPENDED') && (
            <button
              type="button"
              disabled={busyId === u.id}
              onClick={() => handleRecover(u)}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 border border-emerald-500/30 disabled:opacity-50"
            >
              Recover Account
            </button>
          )}
          {canLegalHold && (
            <button
              type="button"
              disabled={busyId === u.id}
              onClick={() => handleLegalHold(u)}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#171936] text-slate-200 hover:text-white border border-slate-400/20 disabled:opacity-50"
            >
              {u.accountStatus === 'LEGAL_HOLD' ? 'Release Hold' : 'Legal Hold'}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">User Management</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Enforces soft deletion first, {data?.recoveryWindowDays ?? 30}-day deactivation recovery
          windows, and legal hold preservation overrides.
        </p>
      </div>

      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />

      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}

      <DataTable
        rows={filtered}
        columns={columns}
        rowKey={(u) => u.id}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search handle, name, or email..."
        filterControls={
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D0D20] border border-slate-400/15">
            {['ALL', 'ACTIVE', 'DEACTIVATED_SOFT_DELETE', 'LEGAL_HOLD', 'SUSPENDED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st ? 'bg-[#762EFF] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {st === 'DEACTIVATED_SOFT_DELETE' ? 'Soft Deleted' : st.replace('_', ' ')}
              </button>
            ))}
          </div>
        }
      />

      <ConfirmDialog
        open={Boolean(confirmSoftDeleteUser)}
        title="Confirm Account Soft Deletion"
        description={
          confirmSoftDeleteUser
            ? `Deactivate ${confirmSoftDeleteUser.displayName} (${confirmSoftDeleteUser.handle})? The account enters a ${data?.recoveryWindowDays ?? 30}-day recovery window prior to permanent erasure.`
            : ''
        }
        confirmLabel="Soft Delete Account"
        tone="warning"
        busy={Boolean(busyId)}
        onCancel={() => setConfirmSoftDeleteUser(null)}
        onConfirm={() => confirmSoftDeleteUser && void handleSoftDelete(confirmSoftDeleteUser)}
      />
    </div>
  );
}
