import { useState } from 'react';
import { DataTable, type ColumnDef } from '../components/DataTable.tsx';
import { PreviewBanner, type DataSourceStatus } from '../components/PreviewBanner.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useApiQuery } from '../hooks/useApiQuery.ts';
import { apiRequest } from '../services/api.ts';
import type { PaymentTransaction } from '../types/index.ts';
import { formatCurrency, formatDateTime } from '../utils/format.ts';

interface PaymentsResponse {
  previewMode: boolean;
  dataSource?: DataSourceStatus;
  transactions: PaymentTransaction[];
}

export function PaymentsTransactionsPage() {
  const { data, loading, error: loadError, refetch } = useApiQuery<PaymentsResponse>('/payments');
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('payments:write');
  const [actionError, setActionError] = useState<string | null>(null);

  const settle = async (id: string) => {
    setActionError(null);
    try {
      await apiRequest(`/payments/${id}/settle`, { method: 'POST' });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to settle transaction.');
    }
  };

  const issueRefund = async (id: string) => {
    setActionError(null);
    try {
      await apiRequest(`/payments/${id}/refund`, { method: 'POST' });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to issue refund.');
    }
  };

  const flagDispute = async (id: string) => {
    setActionError(null);
    try {
      await apiRequest(`/payments/${id}/dispute`, { method: 'POST' });
      await refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to flag dispute.');
    }
  };

  const columns: ColumnDef<PaymentTransaction>[] = [
    {
      key: 'ref',
      header: 'Reference',
      render: (t) => (
        <div>
          <div className="font-mono text-xs text-white">{t.reference}</div>
          <div className="text-xs text-slate-400">
            {t.userHandle} · {t.provider}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (t) => <span className="text-xs text-slate-200">{t.type}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (t) => <span className="font-mono text-white">{formatCurrency(t.amountUsd)}</span>,
    },
    {
      key: 'fee',
      header: 'Fee',
      align: 'right',
      render: (t) => <span className="font-mono text-slate-400">{formatCurrency(t.feeUsd)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <span
          className={`text-xs font-semibold ${
            t.status === 'SETTLED' ? 'text-emerald-400' : t.status === 'PENDING' ? 'text-amber-400' : 'text-rose-400'
          }`}
        >
          {t.status}
        </span>
      ),
    },
    {
      key: 'created',
      header: 'Created',
      render: (t) => <span className="text-xs font-mono text-slate-400">{formatDateTime(t.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Settlement',
      align: 'right',
      render: (t) =>
        canWrite ? (
          <div className="inline-flex flex-wrap justify-end gap-2">
            {t.status === 'PENDING' && (
              <button
                type="button"
                onClick={() => settle(t.id)}
                className="px-2.5 py-1 rounded text-xs bg-emerald-500/15 text-emerald-200 border border-emerald-500/30"
              >
                Approve Settlement
              </button>
            )}
            {t.status === 'SETTLED' && t.type !== 'REFUND' && (
              <>
                <button
                  type="button"
                  onClick={() => issueRefund(t.id)}
                  className="px-2.5 py-1 rounded text-xs bg-[#171936] text-slate-200 border border-slate-400/20"
                >
                  Refund
                </button>
                <button
                  type="button"
                  onClick={() => flagDispute(t.id)}
                  className="px-2.5 py-1 rounded text-xs bg-rose-500/15 text-rose-200 border border-rose-500/30"
                >
                  Flag Dispute
                </button>
              </>
            )}
            {t.status !== 'PENDING' && (t.status !== 'SETTLED' || t.type === 'REFUND') && (
              <span className="text-xs text-slate-500">—</span>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-500">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Payments & Transactions</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Plug subscriptions, HIDIE boosts, and creator payout settlement ledger.
        </p>
      </div>
      <PreviewBanner previewMode={data?.previewMode} dataSource={data?.dataSource} />
      {(loadError || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {loadError || actionError}
        </div>
      )}
      <DataTable
        rows={data?.transactions || []}
        columns={columns}
        rowKey={(t) => t.id}
        loading={loading}
      />
    </div>
  );
}
