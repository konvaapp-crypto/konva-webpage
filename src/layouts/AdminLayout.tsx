import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Flag,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { KonvaLogo } from '../components/KonvaLogo.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { AdminNotificationsProvider, useAdminNotifications } from '../contexts/NotificationContext.tsx';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { APP_ADMIN_ROUTES, NAV_GROUP_ORDER } from '../routes/adminRoutes.tsx';
import { apiRequest } from '../services/api.ts';
import type { AdminNotification } from '../types/index.ts';
import { formatDateTime, formatRoleLabel } from '../utils/format.ts';

interface SearchResultItem {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  route: string;
}

type BellFilterTab = 'ALL' | 'UNREAD' | 'SECURITY' | 'SYSTEM';

function formatRelativeAlertTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'Just now';
  const secs = Math.floor(diffMs / 1000);
  if (secs < 60) return 'Just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function getAlertCategoryIcon(category: AdminNotification['category']) {
  switch (category) {
    case 'SECURITY':
      return ShieldAlert;
    case 'SYSTEM':
      return Activity;
    case 'MODERATION':
      return Flag;
    case 'FINANCE':
      return CreditCard;
    default:
      return Bell;
  }
}

export function AdminLayout() {
  return (
    <AdminNotificationsProvider>
      <AdminLayoutShell />
    </AdminNotificationsProvider>
  );
}

function AdminLayoutShell() {
  const {
    admin,
    permissions,
    sessionExpiresAt,
    isSuperAdmin,
    hasPermission,
    extendSession,
    logout,
  } = useAuth();
  const {
    notifications,
    unreadCount,
    highSeverityUnreadCount,
    connectionState,
    loading: loadingNotifications,
    markRead,
    markAllRead,
  } = useAdminNotifications();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [remoteResults, setRemoteResults] = useState<SearchResultItem[]>([]);
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [bellFilter, setBellFilter] = useState<BellFilterTab>('ALL');
  const [profileOpen, setProfileOpen] = useState(false);
  const [minutesRemaining, setMinutesRemaining] = useState<number | null>(null);
  const [extending, setExtending] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const quickMenuRef = useRef<HTMLDivElement | null>(null);
  const notifMenuRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const authorizedRoutes = useMemo(() => {
    if (!admin) return [];
    return APP_ADMIN_ROUTES.filter((item) => {
      if (item.superAdminOnly && !isSuperAdmin) return false;
      if (item.allowedRoles && !item.allowedRoles.includes(admin.role)) return false;
      if (item.permission && !hasPermission(item.permission)) return false;
      return true;
    });
  }, [admin, permissions, isSuperAdmin, hasPermission]);

  const visibleGroups = useMemo(() => {
    return NAV_GROUP_ORDER.map((groupTitle) => ({
      title: groupTitle,
      items: authorizedRoutes.filter((route) => route.group === groupTitle),
    })).filter((group) => group.items.length > 0);
  }, [authorizedRoutes]);

  const currentRoute = useMemo(() => {
    return APP_ADMIN_ROUTES.find((route) => location.pathname.startsWith(route.path)) || null;
  }, [location.pathname]);

  usePageMeta(
    currentRoute
      ? `${currentRoute.label} — KONVA Admin Portal`
      : 'KONVA Admin Portal — Prestech Innovation',
    'Protected administrative workspace for KONVA operations, moderation, and release management.'
  );

  const matchingModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return authorizedRoutes.slice(0, 6);
    return authorizedRoutes.filter(
      (r) => r.label.toLowerCase().includes(q) || r.group.toLowerCase().includes(q)
    );
  }, [authorizedRoutes, searchQuery]);

  // Close header dropdowns on outside pointer down
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (quickOpen && quickMenuRef.current && !quickMenuRef.current.contains(target)) {
        setQuickOpen(false);
      }
      if (notifOpen && notifMenuRef.current && !notifMenuRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileOpen && profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [quickOpen, notifOpen, profileOpen]);

  // Session expiration countdown
  useEffect(() => {
    if (!sessionExpiresAt) {
      setMinutesRemaining(null);
      return undefined;
    }
    const updateCountdown = () => {
      const diffMs = new Date(sessionExpiresAt).getTime() - Date.now();
      setMinutesRemaining(Math.max(0, Math.ceil(diffMs / 60_000)));
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 30_000);
    return () => window.clearInterval(timer);
  }, [sessionExpiresAt]);

  // Global keyboard shortcuts (Cmd/Ctrl+K for search, Escape to close popovers)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === 'Escape') {
        setMobileOpen(false);
        setSearchOpen(false);
        setQuickOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Backend permission-scoped search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!searchOpen || q.length < 2) {
      setRemoteResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      apiRequest<{ results: SearchResultItem[] }>(`/search?q=${encodeURIComponent(q)}`)
        .then((res) => setRemoteResults(res.results))
        .catch(() => setRemoteResults([]));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchOpen, searchQuery]);

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const handleExtendSession = async () => {
    setExtending(true);
    try {
      await extendSession();
    } finally {
      setExtending(false);
    }
  };

  const canWriteNotifications = hasPermission('notifications:write');

  const filteredBellNotifications = useMemo(() => {
    switch (bellFilter) {
      case 'UNREAD':
        return notifications.filter((n) => !n.read);
      case 'SECURITY':
        return notifications.filter((n) => n.category === 'SECURITY');
      case 'SYSTEM':
        return notifications.filter((n) => n.category === 'SYSTEM');
      default:
        return notifications;
    }
  }, [notifications, bellFilter]);

  const resolveNotificationRoute = (n: AdminNotification): string => {
    const candidate =
      n.actionPath ||
      (n.category === 'SECURITY'
        ? '/admin/audit-logs'
        : n.category === 'SYSTEM'
          ? '/admin/system-health'
          : n.category === 'MODERATION'
            ? '/admin/reports'
            : n.category === 'FINANCE'
              ? '/admin/payments'
              : '/admin/notifications');
    const isAuthorized = authorizedRoutes.some((r) => r.path === candidate);
    return isAuthorized ? candidate : '/admin/notifications';
  };

  const handleNotificationSelect = (n: AdminNotification) => {
    if (canWriteNotifications && !n.read) {
      void markRead(n.id).catch(() => null);
    }
    setNotifOpen(false);
    navigate(resolveNotificationRoute(n));
  };

  const quickActions = useMemo(() => {
    const actions: Array<{ label: string; to: string }> = [];
    if (hasPermission('ai_safety:read')) actions.push({ label: 'Review AI Safety Queue', to: '/admin/ai-safety' });
    if (hasPermission('reports:read')) actions.push({ label: 'Open Moderation Reports', to: '/admin/reports' });
    if (hasPermission('announcements:publish')) actions.push({ label: 'Publish Announcement', to: '/admin/announcements' });
    if (hasPermission('users:read')) actions.push({ label: 'Manage User Accounts', to: '/admin/users' });
    if (hasPermission('system_health:read')) actions.push({ label: 'Check System Health', to: '/admin/system-health' });
    return actions;
  }, [hasPermission]);

  const renderSidebar = (isMobileDrawer: boolean) => {
    const isCollapsed = !isMobileDrawer && desktopCollapsed;

    return (
      <div className="flex flex-col h-full bg-[#17172C]/85 backdrop-blur-xl border-r border-white/10 transition-all duration-300 ease-out">
        <div className="px-4 h-16 border-b border-white/10 flex items-center justify-between gap-2 transition-all duration-300 ease-out shrink-0">
          {!isCollapsed ? (
            <div className="min-w-0 flex items-center gap-2.5">
              <KonvaLogo height={28} />
            </div>
          ) : (
            <div className="mx-auto">
              <KonvaLogo height={28} showWordmark={false} />
            </div>
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDesktopCollapsed((prev) => !prev)}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!isCollapsed}
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Portal modules">
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div
                className={`px-3 text-[11px] font-semibold text-slate-500 tracking-wide truncate transition-all duration-300 ease-out overflow-hidden ${
                  isCollapsed ? 'max-h-0 opacity-0 pointer-events-none' : 'max-h-6 opacity-100'
                }`}
              >
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `relative flex items-center ${
                        isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
                      } py-2 rounded-lg text-xs font-medium transition-all duration-200 ease-out whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] ${
                        isActive
                          ? 'bg-[#762EFF]/20 text-white border border-[#E52DEB]/35'
                          : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && !isCollapsed && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#20DDFB]"
                          />
                        )}
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            isActive ? 'text-[#20DDFB]' : 'text-slate-400'
                          }`}
                        />
                        <span
                          className={`truncate transition-all duration-300 ease-out ${
                            isCollapsed ? 'w-0 opacity-0 overflow-hidden' : 'w-auto opacity-100'
                          }`}
                        >
                          {item.label}
                        </span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2.5 bg-[#0D0D20]/60">
          {!isCollapsed && (
            <div className="px-1 min-w-0">
              <div className="text-xs font-semibold text-white truncate">{admin?.name}</div>
              <div className="text-[11px] text-slate-400 truncate">
                {formatRoleLabel(admin?.role || '')} · 2FA Verified
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={isCollapsed ? 'Sign Out' : undefined}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 bg-[#17172C] hover:bg-rose-500/20 hover:text-rose-200 border border-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!isCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0D0D20] text-white flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-300 ease-out ${
          desktopCollapsed ? 'w-[76px]' : 'w-[264px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 transition-transform duration-300 ease-out">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 bg-[#0D0D20]/90 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-4">
          {/* Left: Mobile Trigger + Breadcrumbs */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">KONVA Admin</span>
              {currentRoute && (
                <>
                  <span className="text-slate-600 hidden md:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="text-slate-400 hidden md:inline whitespace-nowrap">
                    {currentRoute.group}
                  </span>
                </>
              )}
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-white truncate">
                {currentRoute?.label || 'KONVA Admin Portal'}
              </h1>
            </nav>
          </div>

          {/* Right: Global Search, System Status, Quick Actions, Notification Bell, Profile Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                setTimeout(() => searchInputRef.current?.focus(), 20);
              }}
              className="px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white bg-[#17172C] hover:bg-[#1F1F3A] border border-white/10 transition-colors inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
              aria-label="Open global search"
            >
              <Search className="w-3.5 h-3.5 text-[#20DDFB]" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden xl:inline text-[10px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-[#0D0D20]">
                Ctrl K
              </kbd>
            </button>

            {/* System Status Indicator (explicit text + icon, not hue-only) */}
            <button
              type="button"
              onClick={() => hasPermission('system_health:read') && navigate('/admin/system-health')}
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-emerald-300 bg-[#17172C] border border-white/10 hover:border-emerald-400/30 transition-colors whitespace-nowrap"
              title="View System Health"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>API Operational</span>
            </button>

            {/* Quick Action Menu */}
            {quickActions.length > 0 && (
              <div className="relative" ref={quickMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setQuickOpen((v) => !v);
                    setNotifOpen(false);
                    setProfileOpen(false);
                  }}
                  aria-expanded={quickOpen}
                  aria-label="Quick actions"
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-[#17172C] hover:bg-[#1F1F3A] border border-white/10 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
                >
                  <Plus className="w-3.5 h-3.5 text-[#E52DEB]" />
                  <span className="hidden sm:inline">Quick Actions</span>
                </button>

                {quickOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl konva-glass p-1.5 shadow-2xl z-40">
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400">
                      Quick Actions
                    </div>
                    {quickActions.map((act) => (
                      <button
                        key={act.to}
                        type="button"
                        onClick={() => {
                          setQuickOpen(false);
                          navigate(act.to);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-white/10 hover:text-white transition-colors"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Persistent Real-Time Notification Bell */}
            {hasPermission('notifications:read') && (
              <div className="relative" ref={notifMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setQuickOpen(false);
                    setProfileOpen(false);
                  }}
                  aria-expanded={notifOpen}
                  aria-label={
                    unreadCount > 0
                      ? `Open system alerts (${unreadCount} unread)`
                      : 'Open system alerts'
                  }
                  className={`relative p-2 rounded-lg bg-[#17172C] hover:bg-[#1F1F3A] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] ${
                    highSeverityUnreadCount > 0
                      ? 'border-rose-400/50 text-white'
                      : 'border-white/10 text-slate-200 hover:text-white'
                  }`}
                >
                  <Bell
                    className={`w-4 h-4 ${
                      highSeverityUnreadCount > 0 ? 'text-rose-400' : 'text-[#20DDFB]'
                    }`}
                  />
                  {unreadCount > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono font-semibold text-white flex items-center justify-center shadow ${
                        highSeverityUnreadCount > 0 ? 'bg-rose-500' : 'bg-[#E52DEB]'
                      }`}
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-[22rem] sm:w-[24rem] max-w-[calc(100vw-2rem)] rounded-xl konva-glass shadow-2xl z-40 overflow-hidden border border-white/15">
                    {/* Header */}
                    <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#111226]/70">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-semibold text-white">System Alerts</span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-[10px] font-medium ${
                            connectionState === 'live'
                              ? 'text-emerald-300'
                              : connectionState === 'reconnecting' || connectionState === 'connecting'
                                ? 'text-amber-300'
                                : 'text-slate-400'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-1.5 h-1.5 rounded-full ${
                              connectionState === 'live'
                                ? 'bg-emerald-400'
                                : connectionState === 'reconnecting' || connectionState === 'connecting'
                                  ? 'bg-amber-400 animate-pulse'
                                  : 'bg-slate-500'
                            }`}
                          />
                          {connectionState === 'live'
                            ? 'Live'
                            : connectionState === 'reconnecting'
                              ? 'Reconnecting'
                              : connectionState === 'connecting'
                                ? 'Syncing'
                                : 'Offline'}
                        </span>
                      </div>

                      {canWriteNotifications && unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllRead()}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#20DDFB] hover:text-white transition-colors"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>Mark all read</span>
                        </button>
                      )}
                    </div>

                    {/* Filter Tabs */}
                    <div className="px-3 pt-2 border-b border-white/10 flex items-center gap-3 text-[11px]">
                      {(
                        [
                          { id: 'ALL', label: `All (${notifications.length})` },
                          { id: 'UNREAD', label: `Unread (${unreadCount})` },
                          { id: 'SECURITY', label: 'Security' },
                          { id: 'SYSTEM', label: 'System' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setBellFilter(tab.id)}
                          className={`pb-2 border-b-2 font-medium transition-colors whitespace-nowrap ${
                            bellFilter === tab.id
                              ? 'border-[#20DDFB] text-white'
                              : 'border-transparent text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Alert List */}
                    <div className="divide-y divide-white/10 max-h-80 overflow-y-auto">
                      {loadingNotifications && notifications.length === 0 ? (
                        <div className="p-4 space-y-2.5">
                          <div className="h-10 w-full bg-white/10 rounded animate-pulse" />
                          <div className="h-10 w-full bg-white/10 rounded animate-pulse" />
                        </div>
                      ) : filteredBellNotifications.length === 0 ? (
                        <div className="py-8 px-4 text-center space-y-1">
                          <div className="text-xs font-medium text-slate-200">
                            {bellFilter === 'UNREAD'
                              ? 'No unread system alerts'
                              : 'No alerts recorded yet'}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Failed logins, traffic spikes, and backend alerts stream here automatically.
                          </p>
                        </div>
                      ) : (
                        filteredBellNotifications.slice(0, 12).map((n) => {
                          const CategoryIcon = getAlertCategoryIcon(n.category);
                          const severityColor =
                            n.severity === 'HIGH'
                              ? 'text-rose-300'
                              : n.severity === 'MEDIUM'
                                ? 'text-amber-300'
                                : 'text-slate-400';

                          return (
                            <div
                              key={n.id}
                              className={`px-3.5 py-3 flex items-start gap-2.5 transition-colors hover:bg-white/[0.05] ${
                                !n.read ? 'bg-[#762EFF]/[0.06]' : 'opacity-75'
                              }`}
                            >
                              <div
                                className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
                                  n.severity === 'HIGH'
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : n.category === 'SECURITY'
                                      ? 'bg-amber-500/15 text-amber-300'
                                      : 'bg-[#20DDFB]/15 text-[#20DDFB]'
                                }`}
                              >
                                <CategoryIcon className="w-3.5 h-3.5" />
                              </div>

                              <button
                                type="button"
                                onClick={() => handleNotificationSelect(n)}
                                className="flex-1 min-w-0 text-left space-y-0.5 focus-visible:outline-none"
                              >
                                <div className="flex items-center justify-between gap-2 text-[10px]">
                                  <span className="font-semibold tracking-wide text-slate-300">
                                    {n.category} · <span className={severityColor}>{n.severity}</span>
                                  </span>
                                  <span
                                    className="text-slate-400 font-mono shrink-0"
                                    title={formatDateTime(n.createdAt)}
                                  >
                                    {formatRelativeAlertTime(n.createdAt)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {!n.read && (
                                    <span
                                      aria-hidden="true"
                                      className="w-1.5 h-1.5 rounded-full bg-[#20DDFB] shrink-0"
                                    />
                                  )}
                                  <span className="text-xs font-semibold text-white truncate">
                                    {n.title}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                                  {n.message}
                                </p>
                              </button>

                              {canWriteNotifications && !n.read && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void markRead(n.id);
                                  }}
                                  title="Mark alert read"
                                  aria-label={`Mark ${n.title} as read`}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#20DDFB] hover:bg-white/10 shrink-0 transition-colors"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Footer */}
                    <div className="px-4 py-2.5 border-t border-white/10 bg-[#111226]/70 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">
                        {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/admin/notifications');
                        }}
                        className="text-[11px] font-medium text-[#20DDFB] hover:text-white transition-colors"
                      >
                        Open Notification Centre
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Administrator Profile Menu */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setQuickOpen(false);
                  setNotifOpen(false);
                }}
                aria-expanded={profileOpen}
                className="px-2.5 py-1.5 rounded-lg bg-[#17172C] hover:bg-[#1F1F3A] border border-white/10 flex items-center gap-2 text-xs text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB]"
              >
                <User className="w-3.5 h-3.5 text-[#762EFF]" />
                <span className="hidden md:inline max-w-[120px] truncate">{admin?.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl konva-glass p-2 shadow-2xl z-40 space-y-1">
                  <div className="px-3 py-2 border-b border-white/10">
                    <div className="text-xs font-semibold text-white truncate">{admin?.name}</div>
                    <div className="text-[11px] text-slate-400 truncate">{admin?.email}</div>
                    <div className="text-[11px] text-[#20DDFB] mt-1">
                      {formatRoleLabel(admin?.role || '')}
                      {minutesRemaining !== null && (
                        <span className="text-slate-400 font-mono"> · {minutesRemaining}m left</span>
                      )}
                    </div>
                  </div>
                  {hasPermission('admins:read') && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/admin/admins');
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-white/10 hover:text-white"
                    >
                      Active Sessions & Admins
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void handleExtendSession();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-200 hover:bg-white/10 hover:text-white"
                  >
                    {extending ? 'Extending Session...' : 'Extend Session Window'}
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-rose-300 hover:bg-rose-500/15"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Session Timeout Warning Banner (displays when <= 10 mins remain) */}
        {minutesRemaining !== null && minutesRemaining <= 10 && (
          <div className="px-4 lg:px-8 py-2.5 bg-amber-500/15 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                Your session expires in <strong className="font-mono">{minutesRemaining} minute(s)</strong>.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={extending}
                onClick={handleExtendSession}
                className="px-3 py-1 rounded-md bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400"
              >
                {extending ? 'Extending...' : 'Extend Session'}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1 rounded-md bg-[#17172C] text-white border border-white/15"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          <Outlet />
        </main>
      </div>

      {/* Global Search Palette Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4" role="dialog" aria-modal="true" aria-label="Global Portal Search">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-xl rounded-2xl konva-glass shadow-2xl overflow-hidden">
            <div className="p-3.5 border-b border-white/10 flex items-center gap-3">
              <Search className="w-4 h-4 text-[#20DDFB] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search modules, users, creators, reports, or audit events..."
                className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white"
                aria-label="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-2 space-y-3">
              <div>
                <div className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                  Authorized Modules
                </div>
                {matchingModules.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-slate-500">No matching modules.</div>
                ) : (
                  matchingModules.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <button
                        key={mod.path}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          navigate(mod.path);
                        }}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-xs hover:bg-white/10 transition-colors"
                      >
                        <span className="flex items-center gap-2.5 text-white font-medium">
                          <Icon className="w-4 h-4 text-[#20DDFB]" />
                          {mod.label}
                        </span>
                        <span className="text-[11px] text-slate-400">{mod.group}</span>
                      </button>
                    );
                  })
                )}
              </div>

              {remoteResults.length > 0 && (
                <div className="border-t border-white/10 pt-2">
                  <div className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                    Platform Records
                  </div>
                  {remoteResults.map((res) => (
                    <button
                      key={`${res.type}-${res.id}`}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        navigate(res.route);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-xs hover:bg-white/10 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate">{res.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">{res.subtitle}</div>
                      </div>
                      <span className="text-[11px] text-[#E52DEB] shrink-0">{res.type}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
