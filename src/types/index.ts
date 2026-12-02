export type AdminRole =
  | 'SUPER_ADMIN'
  | 'ADMINISTRATOR'
  | 'MODERATOR'
  | 'SUPPORT_AGENT'
  | 'FINANCE_MANAGER'
  | 'CREATOR_MANAGER'
  | 'ANALYST';

export type Permission =
  | 'overview:read'
  | 'bi:read'
  | 'users:read'
  | 'users:write'
  | 'users:legal_hold'
  | 'hidie:read'
  | 'hidie:write'
  | 'plug:read'
  | 'plug:write'
  | 'content:read'
  | 'content:write'
  | 'messaging:read'
  | 'messaging:write'
  | 'parental_control:access'
  | 'ai_safety:read'
  | 'ai_safety:decide'
  | 'reports:read'
  | 'reports:resolve'
  | 'payments:read'
  | 'payments:write'
  | 'revenue:read'
  | 'notifications:read'
  | 'notifications:write'
  | 'announcements:read'
  | 'announcements:publish'
  | 'support:read'
  | 'support:write'
  | 'system_health:read'
  | 'privacy:read'
  | 'privacy:write'
  | 'features:read'
  | 'features:write'
  | 'releases:read'
  | 'releases:write'
  | 'audit:read'
  | 'admins:read'
  | 'admins:write'
  | 'sessions:manage'
  | 'settings:read'
  | 'settings:write';

export interface SafeAdminProfile {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: 'ACTIVE' | 'SUSPENDED';
  twoFactorEnabled: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminSession {
  id: string;
  adminId: string;
  adminEmail: string;
  adminName: string;
  role: AdminRole;
  ipAddress: string;
  userAgent: string;
  issuedAt: string;
  lastActiveAt: string;
  expiresAt: string;
  revoked: boolean;
  revokedAt?: string;
  revokedBy?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorEmail: string;
  actorRole: AdminRole | 'SYSTEM' | 'UNAUTHENTICATED';
  action: string;
  module: string;
  targetId?: string;
  outcome: 'SUCCESS' | 'DENIED' | 'FAILED';
  ipAddress: string;
  details: string;
}

export interface PlatformUser {
  id: string;
  handle: string;
  displayName: string;
  email: string;
  accountStatus: 'ACTIVE' | 'DEACTIVATED_SOFT_DELETE' | 'LEGAL_HOLD' | 'SUSPENDED';
  verified: boolean;
  region: string;
  joinedAt: string;
  softDeletedAt: string | null;
  recoveryDeadline: string | null;
  legalHoldReason: string | null;
  k10ActiveThreads: number;
  followersCount: number;
}

export interface HidiePost {
  id: string;
  senderHandle: string;
  recipientLabel: string;
  recipientRegistered: boolean;
  deliveryChannel: 'KONVA_IN_APP' | 'WHATSAPP_EXPLICIT';
  whatsappConsentConfirmed: boolean;
  commentsVisibleToRecipient: boolean;
  status: 'DELIVERED' | 'PENDING_DELIVERY' | 'FLAGGED' | 'REMOVED';
  createdAt: string;
  commentCount: number;
}

export interface PlugCreator {
  id: string;
  handle: string;
  displayName: string;
  category: string;
  tier: 'EMERGING' | 'VERIFIED' | 'PREMIER';
  verificationStatus: 'VERIFIED' | 'PENDING_REVIEW' | 'SUSPENDED';
  monthlyEarningsUsd: number;
  payoutStatus: 'SCHEDULED' | 'PAID' | 'HELD';
  subscribersCount: number;
  joinedAt: string;
}

export interface PlatformContentItem {
  id: string;
  authorHandle: string;
  type: 'POST' | 'VIDEO_REEL' | 'AUDIO_DROP' | 'STORY';
  visibility: 'PUBLIC' | 'FOLLOWERS' | 'RESTRICTED' | 'REMOVED';
  storageProvider: 'SUPABASE_STORAGE';
  storageBucket?: 'media' | 'stories' | 'posts' | 'plug';
  storagePath?: string;
  createdAt: string;
  viewsCount: number;
  flagsCount: number;
  summary: string;
}

export interface K10MessageThread {
  id: string;
  participants: string[];
  inboxTier: 'K10_EPHEMERAL';
  lastActivityAt: string;
  expiresAt: string;
  disappearanceRuleHours: 6;
  status: 'ACTIVE_COUNTDOWN' | 'EXPIRED_PURGED' | 'SAFETY_PRESERVED';
  messageCount: number;
}

export interface ParentalInvestigation {
  id: string;
  caseReference: string;
  targetUserId: string;
  targetHandle: string;
  guardianReference: string;
  investigationReason: string;
  authorizedByEmail: string;
  createdAt: string;
  status: 'ACTIVE_REVIEW' | 'CLOSED_ARCHIVED';
  disclosureNotified: boolean;
  accessEvents: Array<{
    timestamp: string;
    actorEmail: string;
    action: string;
    notes: string;
  }>;
  previewTranscriptSummary: string;
}

export interface AiSafetyCase {
  id: string;
  targetType: 'CONTENT' | 'HIDIE' | 'MESSAGE_METADATA' | 'ACCOUNT';
  targetId: string;
  authorHandle: string;
  aiPriorityScore: number;
  aiCategory: 'HARASSMENT' | 'MINOR_SAFETY' | 'SPAM_SCAM' | 'HATE_SPEECH' | 'SELF_HARM';
  aiSummary: string;
  humanDecision: 'PENDING_HUMAN_REVIEW' | 'APPROVED_CLEAR' | 'ENFORCED_REMOVED' | 'ESCALATED';
  decidedByEmail: string | null;
  decidedAt: string | null;
  decisionNotes: string | null;
  appealStatus: 'NONE' | 'APPEAL_OPEN' | 'APPEAL_UPHELD' | 'APPEAL_OVERTURNED';
  appealReason: string | null;
  flaggedAt: string;
}

export interface ModerationReport {
  id: string;
  reporterHandle: string;
  reportedHandle: string;
  category: string;
  targetRef: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED_ACTIONED' | 'DISMISSED';
  createdAt: string;
  resolutionNote: string | null;
}

export interface PaymentTransaction {
  id: string;
  reference: string;
  userHandle: string;
  type: 'PLUG_SUBSCRIPTION' | 'CREATOR_PAYOUT' | 'HIDIE_BOOST' | 'REFUND';
  amountUsd: number;
  feeUsd: number;
  status: 'SETTLED' | 'PENDING' | 'FAILED' | 'DISPUTED';
  provider: string;
  createdAt: string;
}

export interface AdminNotification {
  id: string;
  title: string;
  category: 'SECURITY' | 'MODERATION' | 'FINANCE' | 'SYSTEM';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  read: boolean;
  createdAt: string;
  message: string;
  source?: string;
  actionPath?: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  body: string;
  channels: {
    pushNotification: boolean;
    inAppBanner: boolean;
  };
  audience: 'ALL_USERS' | 'PLUG_CREATORS' | 'GUARDIANS_AND_MINORS_DISCLOSURE' | 'STAFF';
  status: 'PUBLISHED' | 'SCHEDULED' | 'DRAFT';
  publishedBy: string;
  createdAt: string;
  estimatedReach: number | null;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  requesterEmail: string;
  userHandle: string;
  subject: string;
  category: 'ACCOUNT_RECOVERY' | 'HIDIE_DELIVERY' | 'PLUG_PAYOUT' | 'SAFETY_DISCLOSURE' | 'BUG_REPORT';
  priority: 'URGENT' | 'HIGH' | 'NORMAL';
  status: 'OPEN' | 'IN_PROGRESS' | 'AWAITING_USER' | 'RESOLVED';
  updatedAt: string;
  lastReply: string | null;
}

export interface PrivacyPolicyRule {
  id: string;
  domain: string;
  retentionWindowDays: number;
  softDeleteGraceDays: number;
  legalHoldOverride: boolean;
  disclosureText: string;
  lastReviewedAt: string;
}

export interface FeatureFlag {
  id: string;
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  rolloutPercentage: number;
  updatedBy: string;
  updatedAt: string;
}

export interface AppRelease {
  id: string;
  platform: 'ANDROID' | 'IOS' | 'WEB_ADMIN';
  versionName: string;
  versionCode: number;
  channel: 'STABLE' | 'BETA' | 'ARCHIVE';
  rolloutPercent: number;
  status: 'ACTIVE' | 'UNPUBLISHED' | 'ARCHIVED';
  releaseNotes: string;
  publishedAt: string;
  packageId: string;
  minAndroidVersion: string;
  fileName: string;
  fileSizeBytes: number;
  sha256: string;
  signingCertSha256: string;
  signatureVerified: boolean;
  isDebugBuild: boolean;
  storageBucket: string;
  storagePath: string;
  downloadReady: boolean;
  totalDownloads: number;
  successfulDownloads: number;
  failedDownloads: number;
  downloadsByDate: Record<string, number>;
}

export interface PublicReleaseSummary {
  id: string;
  platform: 'ANDROID';
  versionName: string;
  versionCode: number;
  channel: 'STABLE' | 'BETA' | 'ARCHIVE';
  releaseNotes: string;
  publishedAt: string;
  packageId: string;
  minAndroidVersion: string;
  fileName: string;
  fileSizeBytes: number;
  sha256: string;
  signatureVerified: boolean;
  storageBucket: string;
  storagePath: string;
  totalDownloads: number;
}

export interface PlatformSettings {
  portalName: string;
  operatorOrganization: string;
  require2FAForAllAdmins: boolean;
  sessionTimeoutMinutes: number;
  authRateLimitPer15Min: number;
  softDeleteRecoveryDays: number;
  k10DisappearanceHours: number;
  upstreamApiBaseUrl: string;
  firebaseProjectId: string;
  supabaseUrl: string;
  officialLogoUrl: string;
}
