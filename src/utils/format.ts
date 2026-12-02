import type { AdminRole } from '../types/index.ts';

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatTimeRemaining(targetIso: string): string {
  const diffMs = new Date(targetIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const mins = Math.floor(diffMs / 60_000);
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h left`;
  }
  return `${hours}h ${remMins}m left`;
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) {
    return '—';
  }
  return new Intl.NumberFormat('en-US').format(n);
}

export function formatRoleLabel(role: AdminRole | string): string {
  const map: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    ADMINISTRATOR: 'Administrator',
    MODERATOR: 'Moderator',
    SUPPORT_AGENT: 'Support Agent',
    FINANCE_MANAGER: 'Finance Manager',
    CREATOR_MANAGER: 'Creator Manager',
    ANALYST: 'Analyst',
  };
  return map[role] || role;
}
