import crypto from 'crypto';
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

  // Deterministic preview TOTP secret for env-passcode mode so 2FA still works cleanly when env var is set
  public envSuperAdminTotpSecret = generateTotpSecret();

  constructor() {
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

    this.seedDevelopmentPreviewData();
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

  private seedDevelopmentPreviewData() {
    const now = Date.now();
    const isoOffset = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();
    const isoFuture = (hoursAhead: number) => new Date(now + hoursAhead * 3_600_000).toISOString();

    this.users = [
      {
        id: 'usr_10492',
        handle: '@amara.k',
        displayName: 'Amara Kalu',
        email: 'amara.kalu@example.test',
        accountStatus: 'ACTIVE',
        verified: true,
        region: 'NG-LAG',
        joinedAt: '2025-09-14T11:20:00Z',
        softDeletedAt: null,
        recoveryDeadline: null,
        legalHoldReason: null,
        k10ActiveThreads: 4,
        followersCount: 18420,
      },
      {
        id: 'usr_10518',
        handle: '@devon.vale',
        displayName: 'Devon Vale',
        email: 'devon.vale@example.test',
        accountStatus: 'DEACTIVATED_SOFT_DELETE',
        verified: false,
        region: 'UK-LON',
        joinedAt: '2025-11-02T08:45:00Z',
        softDeletedAt: isoOffset(4320),
        recoveryDeadline: isoFuture(27 * 24),
        legalHoldReason: null,
        k10ActiveThreads: 0,
        followersCount: 940,
      },
      {
        id: 'usr_10603',
        handle: '@tara.solis',
        displayName: 'Tara Solis',
        email: 'tara.solis@example.test',
        accountStatus: 'LEGAL_HOLD',
        verified: false,
        region: 'US-NYC',
        joinedAt: '2026-01-19T14:05:00Z',
        softDeletedAt: null,
        recoveryDeadline: null,
        legalHoldReason: 'Preservation directive #LH-2026-089 (Safety compliance review)',
        k10ActiveThreads: 2,
        followersCount: 3180,
      },
      {
        id: 'usr_10644',
        handle: '@kofi.mensah',
        displayName: 'Kofi Mensah',
        email: 'kofi.mensah@example.test',
        accountStatus: 'ACTIVE',
        verified: true,
        region: 'GH-ACC',
        joinedAt: '2025-07-08T17:12:00Z',
        softDeletedAt: null,
        recoveryDeadline: null,
        legalHoldReason: null,
        k10ActiveThreads: 7,
        followersCount: 42910,
      },
      {
        id: 'usr_10711',
        handle: '@lina.cho',
        displayName: 'Lina Cho',
        email: 'lina.cho@example.test',
        accountStatus: 'SUSPENDED',
        verified: false,
        region: 'CA-TOR',
        joinedAt: '2026-02-28T09:30:00Z',
        softDeletedAt: null,
        recoveryDeadline: null,
        legalHoldReason: null,
        k10ActiveThreads: 1,
        followersCount: 512,
      },
    ];

    this.hidiePosts = [
      {
        id: 'hid_8821',
        senderHandle: '@amara.k',
        recipientLabel: 'Unregistered WhatsApp Contact (+234***481)',
        recipientRegistered: false,
        deliveryChannel: 'WHATSAPP_EXPLICIT',
        whatsappConsentConfirmed: true,
        commentsVisibleToRecipient: false,
        status: 'DELIVERED',
        createdAt: isoOffset(38),
        commentCount: 6,
      },
      {
        id: 'hid_8822',
        senderHandle: '@kofi.mensah',
        recipientLabel: '@amara.k',
        recipientRegistered: true,
        deliveryChannel: 'KONVA_IN_APP',
        whatsappConsentConfirmed: false,
        commentsVisibleToRecipient: true,
        status: 'DELIVERED',
        createdAt: isoOffset(95),
        commentCount: 14,
      },
      {
        id: 'hid_8823',
        senderHandle: '@lina.cho',
        recipientLabel: 'Unregistered Contact (+1***902)',
        recipientRegistered: false,
        deliveryChannel: 'KONVA_IN_APP',
        whatsappConsentConfirmed: false,
        commentsVisibleToRecipient: false,
        status: 'FLAGGED',
        createdAt: isoOffset(160),
        commentCount: 3,
      },
      {
        id: 'hid_8824',
        senderHandle: '@devon.vale',
        recipientLabel: '@tara.solis',
        recipientRegistered: true,
        deliveryChannel: 'WHATSAPP_EXPLICIT',
        whatsappConsentConfirmed: true,
        commentsVisibleToRecipient: true,
        status: 'DELIVERED',
        createdAt: isoOffset(420),
        commentCount: 2,
      },
    ];

    this.plugCreators = [
      {
        id: 'plg_301',
        handle: '@kofi.mensah',
        displayName: 'Kofi Mensah Studio',
        category: 'Music & Audio Drops',
        tier: 'PREMIER',
        verificationStatus: 'VERIFIED',
        monthlyEarningsUsd: 8420.5,
        payoutStatus: 'SCHEDULED',
        subscribersCount: 1940,
        joinedAt: '2025-08-01T12:00:00Z',
      },
      {
        id: 'plg_302',
        handle: '@amara.k',
        displayName: 'Amara Visuals',
        category: 'Digital Art & Culture',
        tier: 'VERIFIED',
        verificationStatus: 'VERIFIED',
        monthlyEarningsUsd: 4190.0,
        payoutStatus: 'PAID',
        subscribersCount: 860,
        joinedAt: '2025-10-12T09:15:00Z',
      },
      {
        id: 'plg_303',
        handle: '@zuri.motion',
        displayName: 'Zuri Motion Lab',
        category: 'Short Film & Reels',
        tier: 'EMERGING',
        verificationStatus: 'PENDING_REVIEW',
        monthlyEarningsUsd: 640.25,
        payoutStatus: 'HELD',
        subscribersCount: 148,
        joinedAt: '2026-09-05T16:40:00Z',
      },
    ];

    this.contentItems = [
      {
        id: 'cnt_9012',
        authorHandle: '@kofi.mensah',
        type: 'AUDIO_DROP',
        visibility: 'PUBLIC',
        storageProvider: 'SUPABASE_STORAGE',
        storageBucket: 'plug',
        storagePath: 'creators/kofi.mensah/accra-midnight-session.mp3',
        createdAt: isoOffset(52),
        viewsCount: 24890,
        flagsCount: 0,
        summary: 'Accra Midnight Session · Plug Exclusive Preview',
      },
      {
        id: 'cnt_9013',
        authorHandle: '@amara.k',
        type: 'VIDEO_REEL',
        visibility: 'PUBLIC',
        storageProvider: 'SUPABASE_STORAGE',
        storageBucket: 'posts',
        storagePath: 'users/amara.k/neon-motion-study-14.mp4',
        createdAt: isoOffset(180),
        viewsCount: 11240,
        flagsCount: 1,
        summary: 'Neon Motion Study #14',
      },
      {
        id: 'cnt_9014',
        authorHandle: '@lina.cho',
        type: 'POST',
        visibility: 'RESTRICTED',
        storageProvider: 'SUPABASE_STORAGE',
        storageBucket: 'posts',
        storagePath: 'users/lina.cho/promo-drop-9014.jpg',
        createdAt: isoOffset(310),
        viewsCount: 482,
        flagsCount: 4,
        summary: 'Promotional link drop flagged for spam review',
      },
    ];

    this.k10Threads = [
      {
        id: 'k10_4410',
        participants: ['@amara.k', '@kofi.mensah'],
        inboxTier: 'K10_EPHEMERAL',
        lastActivityAt: isoOffset(45),
        expiresAt: isoFuture(5.25),
        disappearanceRuleHours: 6,
        status: 'ACTIVE_COUNTDOWN',
        messageCount: 19,
      },
      {
        id: 'k10_4411',
        participants: ['@tara.solis', '@devon.vale'],
        inboxTier: 'K10_EPHEMERAL',
        lastActivityAt: isoOffset(290),
        expiresAt: isoFuture(1.16),
        disappearanceRuleHours: 6,
        status: 'SAFETY_PRESERVED',
        messageCount: 8,
      },
      {
        id: 'k10_4402',
        participants: ['@zuri.motion', '@amara.k'],
        inboxTier: 'K10_EPHEMERAL',
        lastActivityAt: isoOffset(410),
        expiresAt: isoOffset(50),
        disappearanceRuleHours: 6,
        status: 'EXPIRED_PURGED',
        messageCount: 12,
      },
    ];

    this.parentalInvestigations = [
      {
        id: 'pinv_01',
        caseReference: 'KPC-2026-014',
        targetUserId: 'usr_10603',
        targetHandle: '@tara.solis',
        guardianReference: 'Verified Guardian Request #GR-9921',
        investigationReason: 'Authorized minor safety escalation regarding unsolicited off-platform contact attempts.',
        authorizedByEmail: 'superadmin@konva.preview',
        createdAt: isoOffset(720),
        status: 'ACTIVE_REVIEW',
        disclosureNotified: true,
        accessEvents: [
          {
            timestamp: isoOffset(720),
            actorEmail: 'superadmin@konva.preview',
            action: 'INVESTIGATION_OPENED',
            notes: 'Opened under guardian verification #GR-9921; safety-monitoring disclosure logged.',
          },
        ],
        previewTranscriptSummary: 'Metadata & safety snapshot preserved prior to 6-hour K10 purge window. 2 inbound contact attempts flagged.',
      },
    ];

    this.aiSafetyCases = [
      {
        id: 'ais_701',
        targetType: 'HIDIE',
        targetId: 'hid_8823',
        authorHandle: '@lina.cho',
        aiPriorityScore: 91,
        aiCategory: 'SPAM_SCAM',
        aiSummary: 'Automated classifier detected repetitive external phishing domain patterns inside HIDIE drop.',
        humanDecision: 'PENDING_HUMAN_REVIEW',
        decidedByEmail: null,
        decidedAt: null,
        decisionNotes: null,
        appealStatus: 'NONE',
        appealReason: null,
        flaggedAt: isoOffset(22),
      },
      {
        id: 'ais_702',
        targetType: 'CONTENT',
        targetId: 'cnt_9014',
        authorHandle: '@lina.cho',
        aiPriorityScore: 76,
        aiCategory: 'HARASSMENT',
        aiSummary: 'Potential targeted callout language flagged at medium-high confidence. Requires human moderator determination.',
        humanDecision: 'ENFORCED_REMOVED',
        decidedByEmail: 'moderator@konva.preview',
        decidedAt: isoOffset(140),
        decisionNotes: 'Removed under Community Safety Policy §4.2; user notified of appeal path.',
        appealStatus: 'APPEAL_OPEN',
        appealReason: 'User states post was satirical commentary on a public event.',
        flaggedAt: isoOffset(200),
      },
    ];

    this.reports = [
      {
        id: 'rep_501',
        reporterHandle: '@amara.k',
        reportedHandle: '@lina.cho',
        category: 'Suspicious Off-Platform Solicitation',
        targetRef: 'hid_8823',
        severity: 'HIGH',
        status: 'OPEN',
        createdAt: isoOffset(30),
        resolutionNote: null,
      },
      {
        id: 'rep_502',
        reporterHandle: '@kofi.mensah',
        reportedHandle: '@zuri.motion',
        category: 'Audio Attribution Dispute',
        targetRef: 'cnt_9012',
        severity: 'MEDIUM',
        status: 'UNDER_REVIEW',
        createdAt: isoOffset(240),
        resolutionNote: null,
      },
    ];

    this.payments = [
      {
        id: 'pay_3001',
        reference: 'KNV-TX-884910',
        userHandle: '@amara.k',
        type: 'PLUG_SUBSCRIPTION',
        amountUsd: 14.99,
        feeUsd: 0.74,
        status: 'SETTLED',
        provider: 'Stripe Connect',
        createdAt: isoOffset(18),
      },
      {
        id: 'pay_3002',
        reference: 'KNV-PO-884904',
        userHandle: '@kofi.mensah',
        type: 'CREATOR_PAYOUT',
        amountUsd: 4200.0,
        feeUsd: 42.0,
        status: 'PENDING',
        provider: 'Stripe Connect',
        createdAt: isoOffset(115),
      },
      {
        id: 'pay_3003',
        reference: 'KNV-TX-884889',
        userHandle: '@devon.vale',
        type: 'HIDIE_BOOST',
        amountUsd: 4.99,
        feeUsd: 0.44,
        status: 'SETTLED',
        provider: 'Google Play Billing',
        createdAt: isoOffset(360),
      },
    ];

    this.notifications = [
      {
        id: 'ntf_01',
        title: 'High-Priority AI Safety Flag (#ais_701)',
        category: 'MODERATION',
        severity: 'HIGH',
        read: false,
        createdAt: isoOffset(22),
        message: 'HIDIE item hid_8823 scored 91 priority and awaits human moderator enforcement.',
      },
      {
        id: 'ntf_02',
        title: 'Creator Payout Batch Ready',
        category: 'FINANCE',
        severity: 'MEDIUM',
        read: false,
        createdAt: isoOffset(115),
        message: 'Plug Creator payout KNV-PO-884904 ($4,200.00) is queued for Finance Manager approval.',
      },
    ];

    this.announcements = [
      {
        id: 'ann_201',
        title: 'KONVA Safety & K10 Disappearing Inbox Notice',
        body: 'Reminder: K10 messages automatically expire 6 hours after last conversation activity. Authorized guardian safety reviews are disclosed in our Safety Charter.',
        channels: { pushNotification: true, inAppBanner: true },
        audience: 'ALL_USERS',
        status: 'PUBLISHED',
        publishedBy: 'Prestech Safety Team',
        createdAt: isoOffset(1440),
        estimatedReach: 142800,
      },
      {
        id: 'ann_202',
        title: 'Plug Creator October Settlement Window',
        body: 'Verified Plug creators can review November payout schedules directly inside the Creator Studio.',
        channels: { pushNotification: false, inAppBanner: true },
        audience: 'PLUG_CREATORS',
        status: 'PUBLISHED',
        publishedBy: 'Finance Operations',
        createdAt: isoOffset(2880),
        estimatedReach: 4120,
      },
    ];

    this.supportTickets = [
      {
        id: 'sup_401',
        ticketNumber: 'KNV-SUP-1920',
        requesterEmail: 'devon.vale@example.test',
        userHandle: '@devon.vale',
        subject: 'Requesting account recovery before 30-day permanent deletion',
        category: 'ACCOUNT_RECOVERY',
        priority: 'HIGH',
        status: 'OPEN',
        updatedAt: isoOffset(40),
        lastReply: null,
      },
      {
        id: 'sup_402',
        ticketNumber: 'KNV-SUP-1914',
        requesterEmail: 'zuri.motion@example.test',
        userHandle: '@zuri.motion',
        subject: 'Plug verification document review status',
        category: 'PLUG_PAYOUT',
        priority: 'NORMAL',
        status: 'IN_PROGRESS',
        updatedAt: isoOffset(190),
        lastReply: 'Identity verification packet forwarded to Creator Manager queue.',
      },
    ];

    this.privacyRules = [
      {
        id: 'prv_01',
        domain: 'Account Soft-Deletion & Recovery',
        retentionWindowDays: 90,
        softDeleteGraceDays: 30,
        legalHoldOverride: true,
        disclosureText: 'Accounts enter a 30-day deactivated recovery window prior to permanent erasure unless a legal hold is active.',
        lastReviewedAt: '2026-10-15T10:00:00Z',
      },
      {
        id: 'prv_02',
        domain: 'K10 Ephemeral Messaging',
        retentionWindowDays: 1,
        softDeleteGraceDays: 0,
        legalHoldOverride: true,
        disclosureText: 'K10 threads disappear 6 hours after last conversation activity unless preserved under an authorized safety investigation.',
        lastReviewedAt: '2026-11-01T12:00:00Z',
      },
      {
        id: 'prv_03',
        domain: 'Parental Safety Monitoring Disclosure',
        retentionWindowDays: 180,
        softDeleteGraceDays: 0,
        legalHoldOverride: true,
        disclosureText: 'Super Admin safety-related inbox investigations require documented cause, full audit trails, and explicit user safety-monitoring disclosure.',
        lastReviewedAt: '2026-11-12T09:00:00Z',
      },
    ];

    this.featureFlags = [
      {
        id: 'flg_01',
        key: 'hidie_whatsapp_explicit_delivery',
        name: 'HIDIE Explicit WhatsApp Delivery',
        description: 'Restricts WhatsApp outbound dispatch strictly to cases where sender explicitly selects WhatsApp delivery.',
        enabled: true,
        rolloutPercentage: 100,
        updatedBy: 'Platform Governance',
        updatedAt: '2026-11-10T08:00:00Z',
      },
      {
        id: 'flg_02',
        key: 'hidie_block_unregistered_comments',
        name: 'HIDIE Unregistered Comment Lock',
        description: 'Prevents unregistered recipients from viewing KONVA post comments.',
        enabled: true,
        rolloutPercentage: 100,
        updatedBy: 'Platform Governance',
        updatedAt: '2026-11-10T08:00:00Z',
      },
      {
        id: 'flg_03',
        key: 'k10_six_hour_disappearance',
        name: 'K10 6-Hour Auto-Disappearance',
        description: 'Automatically expires K10 inbox threads 6 hours after last conversation activity.',
        enabled: true,
        rolloutPercentage: 100,
        updatedBy: 'Platform Governance',
        updatedAt: '2026-11-10T08:00:00Z',
      },
      {
        id: 'flg_04',
        key: 'plug_creator_instant_payouts',
        name: 'Plug Premier Instant Settlement',
        description: 'Enables 24-hour settlement for Premier verified Plug creators.',
        enabled: false,
        rolloutPercentage: 15,
        updatedBy: 'Finance Operations',
        updatedAt: '2026-11-22T14:20:00Z',
      },
    ];

    this.releases = [
      {
        id: 'rel_01',
        platform: 'ANDROID',
        versionName: '2.14.0',
        versionCode: 21400,
        channel: 'STABLE',
        rolloutPercent: 100,
        status: 'ACTIVE',
        releaseNotes: 'K10 inbox latency improvements and HIDIE WhatsApp delivery confirmation guard.',
        publishedAt: '2026-11-18T11:00:00Z',
        packageId: 'com.prestech.konva',
        minAndroidVersion: 'Android 8.0 (API 26)',
        fileName: 'konva-2.14.0.apk',
        fileSizeBytes: 0,
        sha256: '',
        signingCertSha256: '',
        signatureVerified: false,
        isDebugBuild: false,
        storageBucket: 'konva-releases',
        storagePath: 'android/stable/konva-2.14.0.apk',
        downloadReady: false,
        totalDownloads: 0,
        successfulDownloads: 0,
        failedDownloads: 0,
        downloadsByDate: {},
      },
      {
        id: 'rel_02',
        platform: 'ANDROID',
        versionName: '2.15.0-beta.2',
        versionCode: 21502,
        channel: 'BETA',
        rolloutPercent: 25,
        status: 'UNPUBLISHED',
        releaseNotes: 'Plug creator audio spatial preview and enhanced safety disclosure card.',
        publishedAt: '2026-11-27T16:30:00Z',
        packageId: 'com.prestech.konva',
        minAndroidVersion: 'Android 8.0 (API 26)',
        fileName: 'konva-2.15.0-beta.2.apk',
        fileSizeBytes: 0,
        sha256: '',
        signingCertSha256: '',
        signatureVerified: false,
        isDebugBuild: false,
        storageBucket: 'konva-releases',
        storagePath: 'android/beta/konva-2.15.0-beta.2.apk',
        downloadReady: false,
        totalDownloads: 0,
        successfulDownloads: 0,
        failedDownloads: 0,
        downloadsByDate: {},
      },
    ];
  }
}

export const portalStore = new PortalStore();
