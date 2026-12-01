import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  CreditCard,
  FileText,
  Flag,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  Lock,
  Megaphone,
  MessageSquare,
  PackageCheck,
  PieChart,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  TrendingUp,
  UserCog,
  Users,
} from 'lucide-react';
import { AdministratorManagementPage } from '../pages/AdministratorManagementPage.tsx';
import { AiSafetyCentrePage } from '../pages/AiSafetyCentrePage.tsx';
import { AnalyticsDashboardPage } from '../pages/AnalyticsDashboardPage.tsx';
import { AnnouncementsPage } from '../pages/AnnouncementsPage.tsx';
import { AppReleaseManagementPage } from '../pages/AppReleaseManagementPage.tsx';
import { AuditLogsPage } from '../pages/AuditLogsPage.tsx';
import { BusinessIntelligencePage } from '../pages/BusinessIntelligencePage.tsx';
import { ContentManagementPage } from '../pages/ContentManagementPage.tsx';
import { CustomerSupportPage } from '../pages/CustomerSupportPage.tsx';
import { FeatureControlPage } from '../pages/FeatureControlPage.tsx';
import { HidieManagementPage } from '../pages/HidieManagementPage.tsx';
import { MessagingManagementPage } from '../pages/MessagingManagementPage.tsx';
import { NotificationCentrePage } from '../pages/NotificationCentrePage.tsx';
import { OverviewDashboardPage } from '../pages/OverviewDashboardPage.tsx';
import { ParentalControlPage } from '../pages/ParentalControlPage.tsx';
import { PaymentsTransactionsPage } from '../pages/PaymentsTransactionsPage.tsx';
import { PlatformSettingsPage } from '../pages/PlatformSettingsPage.tsx';
import { PlugCreatorPage } from '../pages/PlugCreatorPage.tsx';
import { PrivacyCompliancePage } from '../pages/PrivacyCompliancePage.tsx';
import { ReportsModerationPage } from '../pages/ReportsModerationPage.tsx';
import { RevenueAnalyticsPage } from '../pages/RevenueAnalyticsPage.tsx';
import { SystemHealthPage } from '../pages/SystemHealthPage.tsx';
import { UserManagementPage } from '../pages/UserManagementPage.tsx';
import type { AdminRole, Permission } from '../types/index.ts';

export type NavGroupTitle =
  | 'Executive & Intelligence'
  | 'Platform Operations'
  | 'Safety & Moderation'
  | 'Commerce & Comms'
  | 'Governance & Infra';

export interface AppRouteNavItem {
  path: string;
  label: string;
  moduleName: string;
  group: NavGroupTitle;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  superAdminOnly?: boolean;
  allowedRoles?: AdminRole[];
  element: React.ReactNode;
}

export const NAV_GROUP_ORDER: NavGroupTitle[] = [
  'Executive & Intelligence',
  'Platform Operations',
  'Safety & Moderation',
  'Commerce & Comms',
  'Governance & Infra',
];

export const APP_ADMIN_ROUTES: AppRouteNavItem[] = [
  {
    path: '/admin/dashboard',
    label: 'Overview Dashboard',
    moduleName: 'Overview Dashboard',
    group: 'Executive & Intelligence',
    icon: LayoutDashboard,
    permission: 'overview:read',
    element: <OverviewDashboardPage />,
  },
  {
    path: '/admin/analytics',
    label: 'Platform Analytics',
    moduleName: 'Platform Analytics',
    group: 'Executive & Intelligence',
    icon: TrendingUp,
    permission: 'overview:read',
    element: <AnalyticsDashboardPage />,
  },
  {
    path: '/admin/business-intelligence',
    label: 'Business Intelligence',
    moduleName: 'Business Intelligence',
    group: 'Executive & Intelligence',
    icon: BarChart3,
    permission: 'bi:read',
    element: <BusinessIntelligencePage />,
  },
  {
    path: '/admin/revenue',
    label: 'Revenue Analytics',
    moduleName: 'Revenue Analytics',
    group: 'Executive & Intelligence',
    icon: PieChart,
    permission: 'revenue:read',
    element: <RevenueAnalyticsPage />,
  },
  {
    path: '/admin/users',
    label: 'User Management',
    moduleName: 'User Management',
    group: 'Platform Operations',
    icon: Users,
    permission: 'users:read',
    element: <UserManagementPage />,
  },
  {
    path: '/admin/hidie',
    label: 'HIDIE Management',
    moduleName: 'HIDIE Management',
    group: 'Platform Operations',
    icon: Sparkles,
    permission: 'hidie:read',
    element: <HidieManagementPage />,
  },
  {
    path: '/admin/plug',
    label: 'Plug Creators',
    moduleName: 'Plug Creator Management',
    group: 'Platform Operations',
    icon: UserCog,
    permission: 'plug:read',
    element: <PlugCreatorPage />,
  },
  {
    path: '/admin/content',
    label: 'Content Management',
    moduleName: 'Content Management',
    group: 'Platform Operations',
    icon: FileText,
    permission: 'content:read',
    element: <ContentManagementPage />,
  },
  {
    path: '/admin/messaging',
    label: 'Messaging (K10)',
    moduleName: 'Messaging Management',
    group: 'Platform Operations',
    icon: MessageSquare,
    permission: 'messaging:read',
    element: <MessagingManagementPage />,
  },
  {
    path: '/admin/parental-control',
    label: 'Parental Control',
    moduleName: 'Parental Control',
    group: 'Safety & Moderation',
    icon: Lock,
    superAdminOnly: true,
    allowedRoles: ['SUPER_ADMIN'],
    permission: 'parental_control:access',
    element: <ParentalControlPage />,
  },
  {
    path: '/admin/ai-safety',
    label: 'AI Safety Centre',
    moduleName: 'AI Safety Centre',
    group: 'Safety & Moderation',
    icon: Bot,
    permission: 'ai_safety:read',
    element: <AiSafetyCentrePage />,
  },
  {
    path: '/admin/reports',
    label: 'Reports & Moderation',
    moduleName: 'Reports and Moderation',
    group: 'Safety & Moderation',
    icon: Flag,
    permission: 'reports:read',
    element: <ReportsModerationPage />,
  },
  {
    path: '/admin/privacy',
    label: 'Privacy & Compliance',
    moduleName: 'Privacy and Compliance',
    group: 'Safety & Moderation',
    icon: Shield,
    permission: 'privacy:read',
    element: <PrivacyCompliancePage />,
  },
  {
    path: '/admin/payments',
    label: 'Payments & Transactions',
    moduleName: 'Payments and Transactions',
    group: 'Commerce & Comms',
    icon: CreditCard,
    permission: 'payments:read',
    element: <PaymentsTransactionsPage />,
  },
  {
    path: '/admin/notifications',
    label: 'Notification Centre',
    moduleName: 'Notification Centre',
    group: 'Commerce & Comms',
    icon: Bell,
    permission: 'notifications:read',
    element: <NotificationCentrePage />,
  },
  {
    path: '/admin/announcements',
    label: 'Announcements',
    moduleName: 'Announcements',
    group: 'Commerce & Comms',
    icon: Megaphone,
    permission: 'announcements:read',
    element: <AnnouncementsPage />,
  },
  {
    path: '/admin/support',
    label: 'Customer Support',
    moduleName: 'Customer Support',
    group: 'Commerce & Comms',
    icon: HelpCircle,
    permission: 'support:read',
    element: <CustomerSupportPage />,
  },
  {
    path: '/admin/system-health',
    label: 'System Health',
    moduleName: 'System Health',
    group: 'Governance & Infra',
    icon: Activity,
    permission: 'system_health:read',
    element: <SystemHealthPage />,
  },
  {
    path: '/admin/features',
    label: 'Feature Control',
    moduleName: 'Feature Control Centre',
    group: 'Governance & Infra',
    icon: Sliders,
    permission: 'features:read',
    element: <FeatureControlPage />,
  },
  {
    path: '/admin/releases',
    label: 'App Releases',
    moduleName: 'App Release Management',
    group: 'Governance & Infra',
    icon: PackageCheck,
    permission: 'releases:read',
    element: <AppReleaseManagementPage />,
  },
  {
    path: '/admin/audit-logs',
    label: 'Audit Logs',
    moduleName: 'Audit Logs',
    group: 'Governance & Infra',
    icon: FileText,
    permission: 'audit:read',
    element: <AuditLogsPage />,
  },
  {
    path: '/admin/admins',
    label: 'Admin & Sessions',
    moduleName: 'Administrator Management',
    group: 'Governance & Infra',
    icon: KeyRound,
    permission: 'admins:read',
    element: <AdministratorManagementPage />,
  },
  {
    path: '/admin/settings',
    label: 'Platform Settings',
    moduleName: 'Platform Settings',
    group: 'Governance & Infra',
    icon: Settings,
    permission: 'settings:read',
    element: <PlatformSettingsPage />,
  },
];
