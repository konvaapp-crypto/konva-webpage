import type {
  AdminNotification,
  AiSafetyCase,
  HidiePost,
  K10MessageThread,
  ModerationReport,
  PaymentTransaction,
  PlatformAnnouncement,
  PlatformContentItem,
  PlatformUser,
  PlugCreator,
  SupportTicket,
} from './types.ts';
import { validateExternalServiceUrl } from './upstream.ts';

export type DataSourceStatus = 'SUPABASE_LIVE' | 'UPSTREAM_LIVE' | 'UNCONFIGURED' | 'UNAVAILABLE';

export interface SupabaseTableQueryResult<T = Record<string, unknown>> {
  status: 'live' | 'unconfigured' | 'unavailable';
  rows: T[];
  totalCount: number | null;
  tableName?: string;
  error?: string;
}

export function getSupabaseRestCredentials(settingsSupabaseUrl?: string): {
  configured: boolean;
  baseUrl: string;
  serviceRoleKey: string;
} {
  const rawUrl = (process.env.SUPABASE_URL || settingsSupabaseUrl || '').trim();
  const checked = validateExternalServiceUrl(rawUrl);
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!checked.valid || !checked.normalized || !serviceRoleKey) {
    return {
      configured: false,
      baseUrl: checked.valid ? checked.normalized : '',
      serviceRoleKey: '',
    };
  }

  return {
    configured: true,
    baseUrl: checked.normalized,
    serviceRoleKey,
  };
}

function parseContentRangeTotal(header: string | null, rowCount: number): number {
  if (!header) return rowCount;
  const slashIdx = header.lastIndexOf('/');
  if (slashIdx === -1) return rowCount;
  const totalPart = header.slice(slashIdx + 1).trim();
  const parsed = Number(totalPart);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : rowCount;
}

async function querySingleSupabaseTable(
  baseUrl: string,
  serviceRoleKey: string,
  tableName: string,
  limit = 500,
  orderCol?: string
): Promise<SupabaseTableQueryResult> {
  const safeTable = encodeURIComponent(tableName);
  const params = new URLSearchParams({ select: '*', limit: String(limit) });
  if (orderCol) {
    params.set('order', `${orderCol}.desc`);
  }

  const endpoint = `${baseUrl}/rest/v1/${safeTable}?${params.toString()}`;
  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        Accept: 'application/json',
        Prefer: 'count=exact',
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!response.ok) {
      return {
        status: 'unavailable',
        rows: [],
        totalCount: null,
        tableName,
        error: `Supabase REST HTTP ${response.status}`,
      };
    }

    const json = await response.json();
    const rows = Array.isArray(json) ? (json as Record<string, unknown>[]) : [];
    const totalCount = parseContentRangeTotal(response.headers.get('content-range'), rows.length);

    return {
      status: 'live',
      rows,
      totalCount,
      tableName,
    };
  } catch (err) {
    return {
      status: 'unavailable',
      rows: [],
      totalCount: null,
      tableName,
      error: err instanceof Error ? err.message : 'Supabase query error',
    };
  }
}

export async function querySupabaseCandidateTables(
  candidates: string[],
  settingsSupabaseUrl?: string,
  limit = 500
): Promise<SupabaseTableQueryResult> {
  const creds = getSupabaseRestCredentials(settingsSupabaseUrl);
  if (!creds.configured) {
    return { status: 'unconfigured', rows: [], totalCount: null };
  }

  let lastError = '';
  for (const tableName of candidates) {
    const res = await querySingleSupabaseTable(creds.baseUrl, creds.serviceRoleKey, tableName, limit);
    if (res.status === 'live') {
      return res;
    }
    if (res.error) lastError = res.error;
  }

  return {
    status: 'unavailable',
    rows: [],
    totalCount: null,
    error: lastError || 'No matching table available in Supabase.',
  };
}

function strVal(row: Record<string, unknown>, keys: string[], fallback = ''): string {
  for (const k of keys) {
    const val = row[k];
    if (typeof val === 'string' && val.trim().length > 0) return val.trim();
  }
  return fallback;
}

function nullableStrVal(row: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const val = row[k];
    if (typeof val === 'string' && val.trim().length > 0) return val.trim();
  }
  return null;
}

function numVal(row: Record<string, unknown>, keys: string[], fallback = 0): number {
  for (const k of keys) {
    const val = row[k];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) {
      return Number(val);
    }
  }
  return fallback;
}

function boolVal(row: Record<string, unknown>, keys: string[], fallback = false): boolean {
  for (const k of keys) {
    const val = row[k];
    if (typeof val === 'boolean') return val;
  }
  return fallback;
}

function isoVal(row: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const val = row[k];
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = new Date(val);
      if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    }
  }
  return new Date(0).toISOString();
}

export function mapSupabaseUsers(rows: Record<string, unknown>[]): PlatformUser[] {
  return rows.map((r, idx) => {
    const rawHandle = strVal(r, ['handle', 'username'], `user_${idx + 1}`);
    const handle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const rawStatus = strVal(r, ['account_status', 'accountStatus', 'status'], 'ACTIVE').toUpperCase();
    const accountStatus: PlatformUser['accountStatus'] =
      rawStatus === 'DEACTIVATED_SOFT_DELETE' || rawStatus === 'SOFT_DELETED'
        ? 'DEACTIVATED_SOFT_DELETE'
        : rawStatus === 'LEGAL_HOLD'
          ? 'LEGAL_HOLD'
          : rawStatus === 'SUSPENDED'
            ? 'SUSPENDED'
            : 'ACTIVE';

    return {
      id: strVal(r, ['id', 'user_id'], `usr_${idx + 1}`),
      handle,
      displayName: strVal(r, ['display_name', 'displayName', 'full_name', 'name'], handle),
      email: strVal(r, ['email'], '—'),
      accountStatus,
      verified: boolVal(r, ['verified', 'is_verified'], false),
      region: strVal(r, ['region', 'country', 'country_code'], 'Unspecified'),
      joinedAt: isoVal(r, ['joined_at', 'joinedAt', 'created_at', 'createdAt']),
      softDeletedAt: nullableStrVal(r, ['soft_deleted_at', 'softDeletedAt', 'deleted_at']),
      recoveryDeadline: nullableStrVal(r, ['recovery_deadline', 'recoveryDeadline']),
      legalHoldReason: nullableStrVal(r, ['legal_hold_reason', 'legalHoldReason']),
      k10ActiveThreads: numVal(r, ['k10_active_threads', 'k10ActiveThreads'], 0),
      followersCount: numVal(r, ['followers_count', 'followersCount'], 0),
    };
  });
}

export function mapSupabaseHidiePosts(rows: Record<string, unknown>[]): HidiePost[] {
  return rows.map((r, idx) => {
    const rawChannel = strVal(r, ['delivery_channel', 'deliveryChannel'], 'KONVA_IN_APP').toUpperCase();
    const deliveryChannel: HidiePost['deliveryChannel'] =
      rawChannel.includes('WHATSAPP') ? 'WHATSAPP_EXPLICIT' : 'KONVA_IN_APP';
    const rawStatus = strVal(r, ['status'], 'DELIVERED').toUpperCase();
    const status: HidiePost['status'] =
      rawStatus === 'PENDING_DELIVERY' || rawStatus === 'FLAGGED' || rawStatus === 'REMOVED'
        ? rawStatus
        : 'DELIVERED';

    return {
      id: strVal(r, ['id'], `hid_${idx + 1}`),
      senderHandle: strVal(r, ['sender_handle', 'senderHandle'], 'Anonymous'),
      recipientLabel: strVal(r, ['recipient_label', 'recipientLabel', 'recipient'], 'Recipient'),
      recipientRegistered: boolVal(r, ['recipient_registered', 'recipientRegistered'], false),
      deliveryChannel,
      whatsappConsentConfirmed: boolVal(r, ['whatsapp_consent_confirmed', 'whatsappConsentConfirmed'], false),
      commentsVisibleToRecipient: boolVal(r, ['comments_visible_to_recipient', 'commentsVisibleToRecipient'], false),
      status,
      createdAt: isoVal(r, ['created_at', 'createdAt']),
      commentCount: numVal(r, ['comment_count', 'commentCount'], 0),
    };
  });
}

export function mapSupabasePlugCreators(rows: Record<string, unknown>[]): PlugCreator[] {
  return rows.map((r, idx) => {
    const rawHandle = strVal(r, ['handle', 'username'], `creator_${idx + 1}`);
    const handle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const rawTier = strVal(r, ['tier'], 'EMERGING').toUpperCase();
    const tier: PlugCreator['tier'] =
      rawTier === 'PREMIER' || rawTier === 'VERIFIED' ? rawTier : 'EMERGING';
    const rawVerify = strVal(r, ['verification_status', 'verificationStatus'], 'PENDING_REVIEW').toUpperCase();
    const verificationStatus: PlugCreator['verificationStatus'] =
      rawVerify === 'VERIFIED' || rawVerify === 'SUSPENDED' ? rawVerify : 'PENDING_REVIEW';
    const rawPayout = strVal(r, ['payout_status', 'payoutStatus'], 'SCHEDULED').toUpperCase();
    const payoutStatus: PlugCreator['payoutStatus'] =
      rawPayout === 'PAID' || rawPayout === 'HELD' ? rawPayout : 'SCHEDULED';

    return {
      id: strVal(r, ['id'], `plg_${idx + 1}`),
      handle,
      displayName: strVal(r, ['display_name', 'displayName', 'name'], handle),
      category: strVal(r, ['category'], 'Creator'),
      tier,
      verificationStatus,
      monthlyEarningsUsd: numVal(r, ['monthly_earnings_usd', 'monthlyEarningsUsd'], 0),
      payoutStatus,
      subscribersCount: numVal(r, ['subscribers_count', 'subscribersCount'], 0),
      joinedAt: isoVal(r, ['joined_at', 'joinedAt', 'created_at', 'createdAt']),
    };
  });
}

export function mapSupabaseContentItems(rows: Record<string, unknown>[]): PlatformContentItem[] {
  return rows.map((r, idx) => {
    const rawType = strVal(r, ['type', 'content_type'], 'POST').toUpperCase();
    const type: PlatformContentItem['type'] =
      rawType === 'VIDEO_REEL' || rawType === 'AUDIO_DROP' || rawType === 'STORY' ? rawType : 'POST';
    const rawVis = strVal(r, ['visibility'], 'PUBLIC').toUpperCase();
    const visibility: PlatformContentItem['visibility'] =
      rawVis === 'FOLLOWERS' || rawVis === 'RESTRICTED' || rawVis === 'REMOVED' ? rawVis : 'PUBLIC';
    const rawBucket = strVal(r, ['storage_bucket', 'storageBucket'], '');
    const storageBucket =
      rawBucket === 'media' || rawBucket === 'stories' || rawBucket === 'posts' || rawBucket === 'plug'
        ? rawBucket
        : undefined;

    return {
      id: strVal(r, ['id'], `cnt_${idx + 1}`),
      authorHandle: strVal(r, ['author_handle', 'authorHandle'], '@unknown'),
      type,
      visibility,
      storageProvider: 'SUPABASE_STORAGE',
      storageBucket,
      storagePath: nullableStrVal(r, ['storage_path', 'storagePath']) || undefined,
      createdAt: isoVal(r, ['created_at', 'createdAt']),
      viewsCount: numVal(r, ['views_count', 'viewsCount'], 0),
      flagsCount: numVal(r, ['flags_count', 'flagsCount'], 0),
      summary: strVal(r, ['summary', 'caption', 'title'], 'Content entry'),
    };
  });
}

export function mapSupabaseK10Threads(rows: Record<string, unknown>[]): K10MessageThread[] {
  return rows.map((r, idx) => {
    const rawStatus = strVal(r, ['status'], 'ACTIVE_COUNTDOWN').toUpperCase();
    const status: K10MessageThread['status'] =
      rawStatus === 'EXPIRED_PURGED' || rawStatus === 'SAFETY_PRESERVED' ? rawStatus : 'ACTIVE_COUNTDOWN';
    const rawParticipants = r.participants;
    const participants = Array.isArray(rawParticipants)
      ? rawParticipants.filter((p): p is string => typeof p === 'string')
      : [];

    return {
      id: strVal(r, ['id'], `k10_${idx + 1}`),
      participants,
      inboxTier: 'K10_EPHEMERAL',
      lastActivityAt: isoVal(r, ['last_activity_at', 'lastActivityAt', 'updated_at', 'created_at']),
      expiresAt: isoVal(r, ['expires_at', 'expiresAt']),
      disappearanceRuleHours: 6,
      status,
      messageCount: numVal(r, ['message_count', 'messageCount'], 0),
    };
  });
}

export function mapSupabaseAiSafetyCases(rows: Record<string, unknown>[]): AiSafetyCase[] {
  return rows.map((r, idx) => {
    const rawTarget = strVal(r, ['target_type', 'targetType'], 'CONTENT').toUpperCase();
    const targetType: AiSafetyCase['targetType'] =
      rawTarget === 'HIDIE' || rawTarget === 'MESSAGE_METADATA' || rawTarget === 'ACCOUNT'
        ? rawTarget
        : 'CONTENT';
    const rawCat = strVal(r, ['ai_category', 'aiCategory', 'category'], 'SPAM_SCAM').toUpperCase();
    const aiCategory: AiSafetyCase['aiCategory'] =
      rawCat === 'HARASSMENT' ||
      rawCat === 'MINOR_SAFETY' ||
      rawCat === 'HATE_SPEECH' ||
      rawCat === 'SELF_HARM'
        ? rawCat
        : 'SPAM_SCAM';
    const rawDec = strVal(r, ['human_decision', 'humanDecision'], 'PENDING_HUMAN_REVIEW').toUpperCase();
    const humanDecision: AiSafetyCase['humanDecision'] =
      rawDec === 'APPROVED_CLEAR' || rawDec === 'ENFORCED_REMOVED' || rawDec === 'ESCALATED'
        ? rawDec
        : 'PENDING_HUMAN_REVIEW';
    const rawApp = strVal(r, ['appeal_status', 'appealStatus'], 'NONE').toUpperCase();
    const appealStatus: AiSafetyCase['appealStatus'] =
      rawApp === 'APPEAL_OPEN' || rawApp === 'APPEAL_UPHELD' || rawApp === 'APPEAL_OVERTURNED'
        ? rawApp
        : 'NONE';

    return {
      id: strVal(r, ['id'], `ais_${idx + 1}`),
      targetType,
      targetId: strVal(r, ['target_id', 'targetId'], '—'),
      authorHandle: strVal(r, ['author_handle', 'authorHandle'], '@unknown'),
      aiPriorityScore: numVal(r, ['ai_priority_score', 'aiPriorityScore'], 0),
      aiCategory,
      aiSummary: strVal(r, ['ai_summary', 'aiSummary', 'summary'], 'Flagged by automated safety classifier'),
      humanDecision,
      decidedByEmail: nullableStrVal(r, ['decided_by_email', 'decidedByEmail']),
      decidedAt: nullableStrVal(r, ['decided_at', 'decidedAt']),
      decisionNotes: nullableStrVal(r, ['decision_notes', 'decisionNotes']),
      appealStatus,
      appealReason: nullableStrVal(r, ['appeal_reason', 'appealReason']),
      flaggedAt: isoVal(r, ['flagged_at', 'flaggedAt', 'created_at']),
    };
  });
}

export function mapSupabaseReports(rows: Record<string, unknown>[]): ModerationReport[] {
  return rows.map((r, idx) => {
    const rawSev = strVal(r, ['severity'], 'MEDIUM').toUpperCase();
    const severity: ModerationReport['severity'] =
      rawSev === 'HIGH' || rawSev === 'LOW' ? rawSev : 'MEDIUM';
    const rawStatus = strVal(r, ['status'], 'OPEN').toUpperCase();
    const status: ModerationReport['status'] =
      rawStatus === 'UNDER_REVIEW' || rawStatus === 'RESOLVED_ACTIONED' || rawStatus === 'DISMISSED'
        ? rawStatus
        : 'OPEN';

    return {
      id: strVal(r, ['id'], `rep_${idx + 1}`),
      reporterHandle: strVal(r, ['reporter_handle', 'reporterHandle'], '@unknown'),
      reportedHandle: strVal(r, ['reported_handle', 'reportedHandle'], '@unknown'),
      category: strVal(r, ['category'], 'Community Report'),
      targetRef: strVal(r, ['target_ref', 'targetRef'], '—'),
      severity,
      status,
      createdAt: isoVal(r, ['created_at', 'createdAt']),
      resolutionNote: nullableStrVal(r, ['resolution_note', 'resolutionNote']),
    };
  });
}

export function mapSupabasePayments(rows: Record<string, unknown>[]): PaymentTransaction[] {
  return rows.map((r, idx) => {
    const rawType = strVal(r, ['type'], 'PLUG_SUBSCRIPTION').toUpperCase();
    const type: PaymentTransaction['type'] =
      rawType === 'CREATOR_PAYOUT' || rawType === 'HIDIE_BOOST' || rawType === 'REFUND'
        ? rawType
        : 'PLUG_SUBSCRIPTION';
    const rawStatus = strVal(r, ['status'], 'PENDING').toUpperCase();
    const status: PaymentTransaction['status'] =
      rawStatus === 'SETTLED' || rawStatus === 'FAILED' || rawStatus === 'DISPUTED'
        ? rawStatus
        : 'PENDING';

    return {
      id: strVal(r, ['id'], `pay_${idx + 1}`),
      reference: strVal(r, ['reference'], `KNV-${idx + 1}`),
      userHandle: strVal(r, ['user_handle', 'userHandle'], '@unknown'),
      type,
      amountUsd: numVal(r, ['amount_usd', 'amountUsd', 'amount'], 0),
      feeUsd: numVal(r, ['fee_usd', 'feeUsd', 'fee'], 0),
      status,
      provider: strVal(r, ['provider'], 'Payment Processor'),
      createdAt: isoVal(r, ['created_at', 'createdAt']),
    };
  });
}

export function mapSupabaseAnnouncements(rows: Record<string, unknown>[]): PlatformAnnouncement[] {
  return rows.map((r, idx) => {
    const rawAud = strVal(r, ['audience'], 'ALL_USERS').toUpperCase();
    const audience: PlatformAnnouncement['audience'] =
      rawAud === 'PLUG_CREATORS' ||
      rawAud === 'GUARDIANS_AND_MINORS_DISCLOSURE' ||
      rawAud === 'STAFF'
        ? rawAud
        : 'ALL_USERS';
    const rawStatus = strVal(r, ['status'], 'PUBLISHED').toUpperCase();
    const status: PlatformAnnouncement['status'] =
      rawStatus === 'SCHEDULED' || rawStatus === 'DRAFT' ? rawStatus : 'PUBLISHED';

    const reachRaw = r.estimated_reach ?? r.estimatedReach;
    const estimatedReach =
      typeof reachRaw === 'number' && Number.isFinite(reachRaw) ? reachRaw : null;

    return {
      id: strVal(r, ['id'], `ann_${idx + 1}`),
      title: strVal(r, ['title'], 'Announcement'),
      body: strVal(r, ['body', 'message'], ''),
      channels: {
        pushNotification: boolVal(r, ['push_notification', 'pushNotification'], true),
        inAppBanner: boolVal(r, ['in_app_banner', 'inAppBanner'], true),
      },
      audience,
      status,
      publishedBy: strVal(r, ['published_by', 'publishedBy'], 'Prestech Innovation'),
      createdAt: isoVal(r, ['created_at', 'createdAt']),
      estimatedReach,
    };
  });
}

export function mapSupabaseSupportTickets(rows: Record<string, unknown>[]): SupportTicket[] {
  return rows.map((r, idx) => {
    const rawCat = strVal(r, ['category'], 'BUG_REPORT').toUpperCase();
    const category: SupportTicket['category'] =
      rawCat === 'ACCOUNT_RECOVERY' ||
      rawCat === 'HIDIE_DELIVERY' ||
      rawCat === 'PLUG_PAYOUT' ||
      rawCat === 'SAFETY_DISCLOSURE'
        ? rawCat
        : 'BUG_REPORT';
    const rawPrio = strVal(r, ['priority'], 'NORMAL').toUpperCase();
    const priority: SupportTicket['priority'] =
      rawPrio === 'URGENT' || rawPrio === 'HIGH' ? rawPrio : 'NORMAL';
    const rawStatus = strVal(r, ['status'], 'OPEN').toUpperCase();
    const status: SupportTicket['status'] =
      rawStatus === 'IN_PROGRESS' || rawStatus === 'AWAITING_USER' || rawStatus === 'RESOLVED'
        ? rawStatus
        : 'OPEN';

    return {
      id: strVal(r, ['id'], `sup_${idx + 1}`),
      ticketNumber: strVal(r, ['ticket_number', 'ticketNumber'], `KNV-SUP-${idx + 1}`),
      requesterEmail: strVal(r, ['requester_email', 'requesterEmail', 'email'], '—'),
      userHandle: strVal(r, ['user_handle', 'userHandle'], '@unknown'),
      subject: strVal(r, ['subject'], 'Support Request'),
      category,
      priority,
      status,
      updatedAt: isoVal(r, ['updated_at', 'updatedAt', 'created_at']),
      lastReply: nullableStrVal(r, ['last_reply', 'lastReply']),
    };
  });
}

export function mapSupabaseNotifications(rows: Record<string, unknown>[]): AdminNotification[] {
  return rows.map((r, idx) => {
    const rawCat = strVal(r, ['category'], 'SYSTEM').toUpperCase();
    const category: AdminNotification['category'] =
      rawCat === 'SECURITY' || rawCat === 'MODERATION' || rawCat === 'FINANCE' ? rawCat : 'SYSTEM';
    const rawSev = strVal(r, ['severity'], 'MEDIUM').toUpperCase();
    const severity: AdminNotification['severity'] =
      rawSev === 'HIGH' || rawSev === 'LOW' ? rawSev : 'MEDIUM';

    return {
      id: strVal(r, ['id'], `ntf_${idx + 1}`),
      title: strVal(r, ['title'], 'System Notification'),
      category,
      severity,
      read: boolVal(r, ['read', 'is_read'], false),
      createdAt: isoVal(r, ['created_at', 'createdAt']),
      message: strVal(r, ['message', 'body'], ''),
    };
  });
}
