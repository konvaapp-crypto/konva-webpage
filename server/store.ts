import crypto from 'crypto';
import { EventEmitter } from 'events';
import type {
  AdminNotification,
  AdminRecord,
  AdminRole,
  AdminSession,
  AiSafetyCase,
  AppRelease,
  AuditLogEntry,
  FeatureFlag,
  HidiePost,
  K10MessageThread,
  ModerationReport,
  ParentalInvestigation,
  PaymentTransaction,
  PlatformAnnouncement,
  PlatformContentItem,
  PlatformSettings,
  PlatformUser,
  PlugCreator,
  PrivacyPolicyRule,
  SafeAdminProfile,
  SupportTicket,
} from './types.ts';
import { generateTotpSecret, hashPassword } from './security.ts';

class PortalStore {
  public admins: AdminRecord[] = [];
  public bootstrapClaimed = false;
  public sessions: AdminSession[] = [];
  public auditLogs: AuditLogEntry[] = [];
  public users: PlatformUser[] = [];
  public hidiePosts: HidiePost[] = [];
  public plugCreators: PlugCreator[] = [];
  public contentItems: PlatformContentItem[] = [];
  public k10Threads: K10MessageThread[] = [];
  public parentalInvestigations: ParentalInvestigation[] = [];
  public aiSafetyCases: AiSafetyCase[] = [];
  public reports: ModerationReport[] = [];
  public payments: PaymentTransaction[] = [];
  public notifications: AdminNotification[] = [];
  public announcements: PlatformAnnouncement[] = [];
  public supportTickets: SupportTicket[] = [];
  public privacyRules: PrivacyPolicyRule[] = [];
  public featureFlags: FeatureFlag[] = [];
  public releases: AppRelease[] = [];
  public settings: PlatformSettings;
  public readExternalNotificationIds = new Set<string>();

  private notificationEvents = new EventEmitter();

  // Deterministic preview TOTP secret for env-passcode mode so 2FA still works cleanly when env var is set
  public envSuperAdminTotpSecret = generateTotpSecret();

  constructor() {
    this.notificationEvents.setMaxListeners(100);
    this.settings = {
      portalName: 'KONVA Admin Portal',
      operatorOrganization: 'Prestech Innovation',
      require2FAForAllAdmins: true,
      sessionTimeoutMinutes: 120,
      authRateLimitPer15Min: 15,
      softDeleteRecoveryDays: 30,
      k10DisappearanceHours: 6,
      upstreamApiBaseUrl: process.env.KONVA_API_BASE_URL || '',
      firebaseProjectId: process.env.FIREBASE_PROJECT_ID || '',
      supabaseUrl: process.env.SUPABASE_URL || '',
      officialLogoUrl: '/assets/konva-logo.svg',
    };

    this.initializePolicyDefaults();
  }

  public needsBootstrap(): boolean {
    const envPasscode = process.env.KONVA_SUPER_ADMIN_PASSCODE?.trim();
    if (envPasscode) return false;
    return !this.bootstrapClaimed && this.admins.length === 0;
  }

  public claimSuperAdmin(name: string, email: string, password: string): AdminRecord {
    const normalizedEmail = email.trim().toLowerCase();
    const { hash, salt } = hashPassword(password);
    const admin: AdminRecord = {
      id: `adm_${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      email: normalizedEmail,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      passwordHash: hash,
      passwordSalt: salt,
      totpSecret: generateTotpSecret(),
      twoFactorEnabled: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };
    this.admins.push(admin);
    this.bootstrapClaimed = true;

    this.appendAudit({
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'SUPER_ADMIN_BOOTSTRAP_CLAIMED',
      module: 'Authentication',
      targetId: admin.id,
      outcome: 'SUCCESS',
      ipAddress: 'server-local',
      details: 'Initial Super Admin credential claimed and 2FA TOTP secret provisioned.',
    });

    return admin;
  }

  public toSafeAdmin(admin: AdminRecord): SafeAdminProfile {
    return {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      status: admin.status,
      twoFactorEnabled: admin.twoFactorEnabled,
      createdAt: admin.createdAt,
      lastLoginAt: admin.lastLoginAt,
    };
  }

  public appendAudit(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
    const record: AuditLogEntry = {
      id: `aud_${crypto.randomUUID().slice(0, 10)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.auditLogs.unshift(record);
    if (this.auditLogs.length > 500) {
      this.auditLogs.length = 500;
    }
    return record;
  }

  public pushNotification(
    entry: Omit<AdminNotification, 'id' | 'createdAt' | 'read'> & {
      id?: string;
      createdAt?: string;
      read?: boolean;
    }
  ): AdminNotification {
    const notification: AdminNotification = {
      id: entry.id || `ntf_${crypto.randomUUID().slice(0, 10)}`,
      title: entry.title,
      category: entry.category,
      severity: entry.severity,
      read: entry.read ?? false,
      createdAt: entry.createdAt || new Date().toISOString(),
      message: entry.message,
      source: entry.source,
      actionPath: entry.actionPath,
    };
    this.notifications.unshift(notification);
    if (this.notifications.length > 200) {
      this.notifications.length = 200;
    }
    this.notificationEvents.emit('stream', {
      type: 'notification:created',
      notification,
    });
    return notification;
  }

  public markNotificationRead(id: string, knownExternalIds: string[] = []): AdminNotification | null {
    const local = this.notifications.find((n) => n.id === id);
    if (local) {
      if (!local.read) {
        local.read = true;
        this.notificationEvents.emit('stream', {
          type: 'notification:updated',
          id: local.id,
          read: true,
        });
      }
      return local;
    }
    if (knownExternalIds.includes(id)) {
      this.readExternalNotificationIds.add(id);
      this.notificationEvents.emit('stream', {
        type: 'notification:updated',
        id,
        read: true,
      });
      return {
        id,
        title: 'Notification',
        category: 'SYSTEM',
        severity: 'MEDIUM',
        read: true,
        createdAt: new Date().toISOString(),
        message: '',
      };
    }
    return null;
  }

  public markAllNotificationsRead(externalIds: string[] = []): number {
    let updated = 0;
    for (const item of this.notifications) {
      if (!item.read) {
        item.read = true;
        updated += 1;
      }
    }
    for (const extId of externalIds) {
      if (!this.readExternalNotificationIds.has(extId)) {
        this.readExternalNotificationIds.add(extId);
        updated += 1;
      }
    }
    if (updated > 0) {
      this.notificationEvents.emit('stream', {
        type: 'notification:read_all',
        readAt: new Date().toISOString(),
      });
    }
    return updated;
  }

  public subscribeNotifications(
    listener: (
      event:
        | { type: 'notification:created'; notification: AdminNotification }
        | { type: 'notification:updated'; id: string; read: boolean }
        | { type: 'notification:read_all'; readAt: string }
    ) => void
  ): () => void {
    this.notificationEvents.on('stream', listener);
    return () => {
      this.notificationEvents.off('stream', listener);
    };
  }

  public getRolePreviewSummary(): Array<{ role: AdminRole; label: string; description: string }> {
    return [
      { role: 'SUPER_ADMIN', label: 'Super Admin', description: 'Full platform control including Parental Control investigations and security policy.' },
      { role: 'ADMINISTRATOR', label: 'Administrator', description: 'Broad platform operations, user recovery, moderation, and release oversight.' },
      { role: 'MODERATOR', label: 'Moderator', description: 'AI Safety human enforcement, content moderation, and report resolution.' },
      { role: 'SUPPORT_AGENT', label: 'Support Agent', description: 'Customer support tickets, soft-delete recovery assistance, and delivery checks.' },
      { role: 'FINANCE_MANAGER', label: 'Finance Manager', description: 'Transactions, Plug creator payouts, and revenue reporting.' },
      { role: 'CREATOR_MANAGER', label: 'Creator Manager', description: 'Plug creator verification, tier upgrades, and creator announcements.' },
      { role: 'ANALYST', label: 'Analyst', description: 'Read-only access to Overview, Business Intelligence, Revenue, and Audit Logs.' },
    ];
  }

  private initializePolicyDefaults() {
    const bootTimestamp = new Date().toISOString();

    this.privacyRules = [
      {
        id: 'prv_01',
        domain: 'Account Soft-Deletion & Recovery',
        retentionWindowDays: 90,
        softDeleteGraceDays: 30,
        legalHoldOverride: true,
        disclosureText:
          'Accounts enter a 30-day deactivated recovery window prior to permanent erasure unless a legal hold is active.',
        lastReviewedAt: bootTimestamp,
      },
      {
        id: 'prv_02',
        domain: 'K10 Ephemeral Messaging',
        retentionWindowDays: 1,
        softDeleteGraceDays: 0,
        legalHoldOverride: true,
        disclosureText:
          'K10 threads disappear 6 hours after last conversation activity unless preserved under an authorized safety investigation.',
        lastReviewedAt: bootTimestamp,
      },
      {
        id: 'prv_03',
        domain: 'Parental Safety Monitoring Disclosure',
        retentionWindowDays: 180,
        softDeleteGraceDays: 0,
        legalHoldOverride: true,
        disclosureText:
          'Super Admin safety-related inbox investigations require documented cause, full audit trails, and explicit user safety-monitoring disclosure.',
        lastReviewedAt: bootTimestamp,
      },
    ];

    this.featureFlags = [
      {
        id: 'flg_01',
        key: 'hidie_whatsapp_explicit_delivery',
        name: 'HIDIE Explicit WhatsApp Delivery',
        description:
          'Restricts WhatsApp outbound dispatch strictly to cases where sender explicitly selects WhatsApp delivery.',
        enabled: true,
        rolloutPercentage: 100,
        updatedBy: 'System Policy',
        updatedAt: bootTimestamp,
      },
      {
        id: 'flg_02',
        key: 'hidie_block_unregistered_comments',
        name: 'HIDIE Unregistered Comment Lock',
        description: 'Prevents unregistered recipients from viewing KONVA post comments.',
        enabled: true,
        rolloutPercentage: 100,
        updatedBy: 'System Policy',
        updatedAt: bootTimestamp,
      },
      {
        id: 'flg_03',
        key: 'k10_six_hour_disappearance',
        name: 'K10 6-Hour Auto-Disappearance',
        description: 'Automatically expires K10 inbox threads 6 hours after last conversation activity.',
        enabled: true,
        rolloutPercentage: 100,
        updatedBy: 'System Policy',
        updatedAt: bootTimestamp,
      },
      {
        id: 'flg_04',
        key: 'plug_creator_instant_payouts',
        name: 'Plug Premier Instant Settlement',
        description: 'Enables 24-hour settlement for Premier verified Plug creators.',
        enabled: false,
        rolloutPercentage: 0,
        updatedBy: 'System Policy',
        updatedAt: bootTimestamp,
      },
    ];
  }
}

export const portalStore = new PortalStore();
