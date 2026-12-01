import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  ROLE_PERMISSIONS,
  SlidingRateLimiter,
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
  signToken,
  timingSafeCompareStrings,
  verifyPassword,
  verifySignedToken,
  verifyTotpCode,
} from './security.ts';
import { portalStore } from './store.ts';
import {
  buildStoragePath,
  createSupabaseSignedUrl,
  deletePreviewApkBinary,
  getExpectedAndroidPackageId,
  getPreviewApkBinary,
  getReleaseBucketName,
  getSupabaseServerConfig,
  storePreviewApkBinary,
  uploadApkToSupabaseStorage,
  validateSignedApkRelease,
} from './releases.ts';
import {
  callUpstreamKonvaApi,
  createSupabaseMediaSignedUrl,
  EXISTING_SUPABASE_MEDIA_BUCKETS,
  getMediaBucketName,
  isAllowedMediaBucket,
  probeInfrastructureConnectors,
  sanitizeStorageObjectPath,
  validateExternalServiceUrl,
} from './upstream.ts';
import { ASSISTANT_ROLES, runKonvaGeminiChat, type AssistantRoleKey } from './ai.ts';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import type { AdminRecord, AdminRole, AppRelease, Permission, SafeAdminProfile } from './types.ts';

interface AuthenticatedRequest extends Request {
  admin?: SafeAdminProfile;
  sessionId?: string;
  permissions?: Permission[];
}

const VALID_ROLES: AdminRole[] = [
  'SUPER_ADMIN',
  'ADMINISTRATOR',
  'MODERATOR',
  'SUPPORT_AGENT',
  'FINANCE_MANAGER',
  'CREATOR_MANAGER',
  'ANALYST',
];

const authRateLimiter = new SlidingRateLimiter();
const apiRateLimiter = new SlidingRateLimiter();

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function isNonEmptyString(val: unknown, maxLen = 500): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function setRememberSessionCookie(res: Response, token: string, maxAgeSeconds: number) {
  res.setHeader(
    'Set-Cookie',
    `konva_portal_remember=${encodeURIComponent(token)}; Path=/api/auth; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSeconds}`
  );
}

function clearRememberSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    'konva_portal_remember=; Path=/api/auth; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0'
  );
}

function verifySameOriginOrHeader(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'KONVA-Admin-Portal') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

function isDev2faPreviewEnabled(): boolean {
  return process.env.KONVA_2FA_DEV_PREVIEW !== 'false';
}

function getEnvSuperAdminRecord(): AdminRecord | null {
  const envPass = process.env.KONVA_SUPER_ADMIN_PASSCODE?.trim();
  if (!envPass) return null;
  const envEmail = (process.env.KONVA_SUPER_ADMIN_EMAIL || 'konva.app@gmail.com').trim().toLowerCase();
  return {
    id: 'adm_env_super',
    name: 'Prestech Super Admin',
    email: envEmail,
    role: 'SUPER_ADMIN',
    status: 'ACTIVE',
    passwordHash: '',
    passwordSalt: '',
    totpSecret: portalStore.envSuperAdminTotpSecret,
    twoFactorEnabled: true,
    createdAt: new Date(0).toISOString(),
    lastLoginAt: null,
  };
}

function findAdminByEmail(email: string): { admin: AdminRecord; isEnvOverride: boolean } | null {
  const normalized = email.trim().toLowerCase();
  const envAdmin = getEnvSuperAdminRecord();
  if (envAdmin && envAdmin.email === normalized) {
    return { admin: envAdmin, isEnvOverride: true };
  }
  const found = portalStore.admins.find((a) => a.email === normalized);
  return found ? { admin: found, isEnvOverride: false } : null;
}

function findAdminById(id: string): AdminRecord | null {
  const envAdmin = getEnvSuperAdminRecord();
  if (envAdmin && envAdmin.id === id) return envAdmin;
  return portalStore.admins.find((a) => a.id === id) || null;
}

function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifySignedToken(token);
  if (!payload || payload.type !== 'session' || !payload.sid) {
    res.status(401).json({ error: 'Session token is invalid or expired.' });
    return;
  }

  const session = portalStore.sessions.find((s) => s.id === payload.sid);
  if (!session || session.revoked || Date.now() > new Date(session.expiresAt).getTime()) {
    res.status(401).json({ error: 'Session has been revoked or expired.' });
    return;
  }

  const adminRecord = findAdminById(payload.sub);
  if (!adminRecord || adminRecord.status !== 'ACTIVE') {
    res.status(403).json({ error: 'Administrator account is inactive or suspended.' });
    return;
  }

  session.lastActiveAt = new Date().toISOString();
  req.admin = portalStore.toSafeAdmin(adminRecord);
  req.sessionId = session.id;
  req.permissions = ROLE_PERMISSIONS[adminRecord.role];
  next();
}

function requirePermission(permission: Permission, moduleName: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.admin || !req.permissions) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!req.permissions.includes(permission)) {
      portalStore.appendAudit({
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorRole: req.admin.role,
        action: `RBAC_DENIED_${permission.toUpperCase()}`,
        module: moduleName,
        outcome: 'DENIED',
        ipAddress: getClientIp(req),
        details: `Role ${req.admin.role} attempted unauthorized access requiring ${permission}.`,
      });
      res.status(403).json({
        error: `Access denied. Role "${req.admin.role}" does not hold "${permission}" permission.`,
      });
      return;
    }
    next();
  };
}

function requireSuperAdminOnly(moduleName: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.admin) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (req.admin.role !== 'SUPER_ADMIN') {
      portalStore.appendAudit({
        actorId: req.admin.id,
        actorEmail: req.admin.email,
        actorRole: req.admin.role,
        action: 'SECURITY_UNAUTHORIZED_PARENTAL_ACCESS',
        module: moduleName,
        outcome: 'DENIED',
        ipAddress: getClientIp(req),
        details: `Non-Super-Admin (${req.admin.role}) blocked from Parental Control endpoint ${req.originalUrl}.`,
      });
      res.status(403).json({
        error: 'Restricted to Super Admin only. Unauthorized access attempt has been audited.',
      });
      return;
    }
    next();
  };
}

export function createApiRouter() {
  const router = express.Router();

  // Global API rate limiter (180 req/min per IP)
  router.use((req, res, next) => {
    const ip = getClientIp(req);
    const limit = apiRateLimiter.check(`api:${ip}`, 180, 60_000);
    res.setHeader('X-RateLimit-Remaining', String(limit.remaining));
    if (!limit.allowed) {
      res.status(429).json({ error: 'API rate limit exceeded. Please wait briefly before retrying.' });
      return;
    }
    next();
  });

  // Public minimal health probe
  router.get('/health', (_req, res) => {
    res.json({
      service: 'konva-admin-portal-api',
      status: 'operational',
      mode: portalStore.settings.upstreamApiBaseUrl ? 'upstream-connected' : 'development-preview',
      timestamp: new Date().toISOString(),
    });
  });

  // Public Website: Latest Published Release Metadata
  router.get('/public/releases/latest', (req, res) => {
    const platform = typeof req.query.platform === 'string' ? req.query.platform.trim().toUpperCase() : 'ANDROID';
    const channel = typeof req.query.channel === 'string' ? req.query.channel.trim().toUpperCase() : 'STABLE';

    if (platform === 'IOS') {
      res.json({
        available: false,
        platform: 'IOS',
        status: 'COMING_SOON',
        message: 'KONVA for iPhone is on its way.',
        release: null,
      });
      return;
    }

    if (platform !== 'ANDROID' || (channel !== 'STABLE' && channel !== 'BETA')) {
      res.status(400).json({ error: 'Unsupported platform or release channel requested.' });
      return;
    }

    const supabaseCfg = getSupabaseServerConfig(portalStore.settings.supabaseUrl);
    const candidates = portalStore.releases
      .filter(
        (r) =>
          r.platform === 'ANDROID' &&
          r.channel === channel &&
          r.status === 'ACTIVE' &&
          r.signatureVerified &&
          !r.isDebugBuild &&
          (r.downloadReady || supabaseCfg.configured)
      )
      .sort((a, b) => b.versionCode - a.versionCode);

    const latest = candidates[0] || null;
    if (!latest) {
      res.json({
        available: false,
        platform: 'ANDROID',
        channel,
        supabaseConfigured: supabaseCfg.configured,
        reason: supabaseCfg.configured ? 'NO_PUBLISHED_RELEASE' : 'SUPABASE_OR_BINARY_UNAVAILABLE',
        message:
          'No verified signed Android APK release is currently published for public download. Administrators can upload and publish a signed build from App Release Management.',
        release: null,
      });
      return;
    }

    res.json({
      available: true,
      platform: 'ANDROID',
      channel,
      supabaseConfigured: supabaseCfg.configured,
      release: {
        id: latest.id,
        platform: 'ANDROID',
        versionName: latest.versionName,
        versionCode: latest.versionCode,
        channel: latest.channel,
        releaseNotes: latest.releaseNotes,
        publishedAt: latest.publishedAt,
        packageId: latest.packageId,
        minAndroidVersion: latest.minAndroidVersion,
        fileName: latest.fileName,
        fileSizeBytes: latest.fileSizeBytes,
        sha256: latest.sha256,
        signatureVerified: latest.signatureVerified,
        storageBucket: latest.storageBucket,
        storagePath: latest.storagePath,
        totalDownloads: latest.totalDownloads,
      },
    });
  });

  // Public Website: Release History (Android)
  router.get('/public/releases/history', (req, res) => {
    const platform = typeof req.query.platform === 'string' ? req.query.platform.trim().toUpperCase() : 'ANDROID';
    if (platform !== 'ANDROID') {
      res.json({ releases: [] });
      return;
    }

    const supabaseCfg = getSupabaseServerConfig(portalStore.settings.supabaseUrl);
    const history = portalStore.releases
      .filter(
        (r) =>
          r.platform === 'ANDROID' &&
          r.status !== 'UNPUBLISHED' &&
          r.signatureVerified &&
          !r.isDebugBuild &&
          (r.downloadReady || supabaseCfg.configured)
      )
      .sort((a, b) => b.versionCode - a.versionCode)
      .map((r) => ({
        id: r.id,
        platform: 'ANDROID' as const,
        versionName: r.versionName,
        versionCode: r.versionCode,
        channel: r.channel,
        status: r.status,
        releaseNotes: r.releaseNotes,
        publishedAt: r.publishedAt,
        packageId: r.packageId,
        minAndroidVersion: r.minAndroidVersion,
        fileName: r.fileName,
        fileSizeBytes: r.fileSizeBytes,
        sha256: r.sha256,
        signatureVerified: r.signatureVerified,
        storageBucket: r.storageBucket,
        storagePath: r.storagePath,
        totalDownloads: r.totalDownloads,
      }));

    res.json({ releases: history, supabaseConfigured: supabaseCfg.configured });
  });

  // Public Website: Record Download Event & Issue Secure Download URL
  router.post('/public/releases/:releaseId/download', async (req, res) => {
    const ip = getClientIp(req);
    const rate = authRateLimiter.check(`download:${ip}`, 30, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Download rate limit exceeded. Please try again shortly.' });
      return;
    }

    const release = portalStore.releases.find((r) => r.id === req.params.releaseId);
    if (
      !release ||
      release.platform !== 'ANDROID' ||
      release.status !== 'ACTIVE' ||
      !release.signatureVerified ||
      release.isDebugBuild
    ) {
      if (release) {
        release.failedDownloads += 1;
      }
      res.status(404).json({ error: 'Requested release is unavailable or not authorized for public download.' });
      return;
    }

    const todayKey = new Date().toISOString().slice(0, 10);
    const supabaseCfg = getSupabaseServerConfig(portalStore.settings.supabaseUrl);

    if (supabaseCfg.configured) {
      const signed = await createSupabaseSignedUrl(release.storagePath, 120, portalStore.settings.supabaseUrl);
      if (!signed.signedUrl) {
        release.failedDownloads += 1;
        res.status(502).json({ error: signed.error || 'Unable to generate secure Supabase Storage download URL.' });
        return;
      }

      release.totalDownloads += 1;
      release.successfulDownloads += 1;
      release.downloadsByDate[todayKey] = (release.downloadsByDate[todayKey] || 0) + 1;

      res.json({
        downloadUrl: signed.signedUrl,
        source: 'SUPABASE_SIGNED_URL',
        fileName: release.fileName,
        sha256: release.sha256,
        fileSizeBytes: release.fileSizeBytes,
        versionName: release.versionName,
        versionCode: release.versionCode,
      });
      return;
    }

    // Local verified binary fallback (only when an admin uploaded and validated an actual APK in this session)
    const previewBuffer = getPreviewApkBinary(release.id);
    if (!previewBuffer || !release.downloadReady) {
      release.failedDownloads += 1;
      res.status(503).json({
        error: 'No verified APK binary is currently available in storage for this release.',
      });
      return;
    }

    const dlToken = signToken({
      type: 'apk_download',
      sub: release.id,
      exp: Date.now() + 120_000,
    });

    release.totalDownloads += 1;
    release.successfulDownloads += 1;
    release.downloadsByDate[todayKey] = (release.downloadsByDate[todayKey] || 0) + 1;

    res.json({
      downloadUrl: `/api/public/releases/${encodeURIComponent(release.id)}/file?token=${encodeURIComponent(dlToken)}`,
      source: 'VERIFIED_PORTAL_RELEASE',
      fileName: release.fileName,
      sha256: release.sha256,
      fileSizeBytes: release.fileSizeBytes,
      versionName: release.versionName,
      versionCode: release.versionCode,
    });
  });

  // Public Website: Serve Verified Local APK Binary via Short-Lived Token
  router.get('/public/releases/:releaseId/file', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const payload = verifySignedToken(token);
    if (!payload || payload.type !== 'apk_download' || payload.sub !== req.params.releaseId) {
      res.status(401).json({ error: 'Download link expired or invalid. Request a fresh download link.' });
      return;
    }

    const release = portalStore.releases.find((r) => r.id === req.params.releaseId);
    const buffer = getPreviewApkBinary(req.params.releaseId);
    if (!release || !buffer || release.status !== 'ACTIVE') {
      res.status(404).json({ error: 'APK binary unavailable.' });
      return;
    }

    const safeFileName = release.fileName.replace(/[^0-9A-Za-z._-]/g, '-');
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-SHA256', release.sha256);
    res.send(buffer);
  });

  // Public Website: Contact Submission -> Routes to Customer Support Queue
  router.post('/public/contact', (req, res) => {
    const ip = getClientIp(req);
    const rate = authRateLimiter.check(`contact:${ip}`, 8, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many inquiries submitted. Please wait before sending another message.' });
      return;
    }

    const { name, email, subject, category, message } = req.body || {};
    if (
      !isNonEmptyString(name, 80) ||
      !isNonEmptyString(email, 120) ||
      !isNonEmptyString(subject, 140) ||
      !isNonEmptyString(message, 2000)
    ) {
      res.status(400).json({ error: 'Name, valid email, subject, and message are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const validCategories = ['ACCOUNT_RECOVERY', 'HIDIE_DELIVERY', 'PLUG_PAYOUT', 'SAFETY_DISCLOSURE', 'BUG_REPORT'];
    const mappedCategory = validCategories.includes(category) ? category : 'BUG_REPORT';
    const ticketNumber = `KNV-WEB-${Math.floor(1000 + Math.random() * 9000)}`;

    portalStore.supportTickets.unshift({
      id: `sup_${crypto.randomUUID().slice(0, 6)}`,
      ticketNumber,
      requesterEmail: email.trim().toLowerCase(),
      userHandle: name.trim(),
      subject: `${subject.trim()} — ${message.trim().slice(0, 120)}`,
      category: mappedCategory,
      priority: mappedCategory === 'SAFETY_DISCLOSURE' ? 'HIGH' : 'NORMAL',
      status: 'OPEN',
      updatedAt: new Date().toISOString(),
      lastReply: null,
    });

    portalStore.appendAudit({
      actorId: 'public-contact',
      actorEmail: email.trim().toLowerCase(),
      actorRole: 'UNAUTHENTICATED',
      action: 'PUBLIC_CONTACT_SUBMITTED',
      module: 'Customer Support',
      targetId: ticketNumber,
      outcome: 'SUCCESS',
      ipAddress: ip,
      details: `Public inquiry logged under ${ticketNumber} (${mappedCategory}).`,
    });

    res.status(201).json({
      ticketNumber,
      message: 'Your inquiry has been received by KONVA Support (Prestech Innovation).',
    });
  });

  // Public Website: Platform Status & Capabilities Summary
  router.get('/public/status', (_req, res) => {
    const supabaseCfg = getSupabaseServerConfig(portalStore.settings.supabaseUrl);
    const activeAndroid = portalStore.releases
      .filter(
        (r) =>
          r.platform === 'ANDROID' &&
          r.channel === 'STABLE' &&
          r.status === 'ACTIVE' &&
          r.signatureVerified &&
          !r.isDebugBuild &&
          (r.downloadReady || supabaseCfg.configured)
      )
      .sort((a, b) => b.versionCode - a.versionCode)[0];

    res.json({
      platform: 'KONVA',
      operator: 'Prestech Innovation',
      operationalStatus: 'OPERATIONAL',
      supportEmail: 'konva.app@gmail.com',
      android: {
        available: Boolean(activeAndroid),
        latestVersionName: activeAndroid?.versionName || null,
        latestVersionCode: activeAndroid?.versionCode || null,
      },
      ios: {
        available: false,
        status: 'COMING_SOON',
        message: 'KONVA for iPhone is on its way.',
      },
      policies: {
        k10DisappearanceHours: portalStore.settings.k10DisappearanceHours,
        plugMinimumAge: 18,
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Public Website: Feature Availability Matrix
  router.get('/public/features', (_req, res) => {
    res.json({
      features: portalStore.featureFlags.map((flag) => ({
        key: flag.key,
        name: flag.name,
        description: flag.description,
        enabled: flag.enabled,
        rolloutPercentage: flag.rolloutPercentage,
      })),
    });
  });

  // Public Website: Published Public Announcements
  router.get('/public/announcements', (_req, res) => {
    const publicNotices = portalStore.announcements
      .filter((a) => a.status === 'PUBLISHED' && a.audience === 'ALL_USERS')
      .map((a) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        createdAt: a.createdAt,
      }));
    res.json({ announcements: publicNotices });
  });

  // Server-Side Gemini AI Assistant & Search Grounding Proxy (never exposes GEMINI_API_KEY)
  router.post('/ai/chat', async (req, res) => {
    const ip = getClientIp(req);
    const rate = authRateLimiter.check(`ai_chat:${ip}`, 30, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'AI assistant rate limit exceeded. Please wait briefly before sending another message.' });
      return;
    }

    const { assistantRole, history, message, useGoogleSearch } = req.body || {};
    if (!isNonEmptyString(message, 4000)) {
      res.status(400).json({ error: 'A message prompt (1–4000 characters) is required.' });
      return;
    }

    const roleKey: AssistantRoleKey =
      typeof assistantRole === 'string' && assistantRole in ASSISTANT_ROLES
        ? (assistantRole as AssistantRoleKey)
        : 'SEARCH_GUIDE';

    try {
      const reply = await runKonvaGeminiChat({
        assistantRole: roleKey,
        history: Array.isArray(history) ? history : [],
        message: message.trim(),
        useGoogleSearch: Boolean(useGoogleSearch),
      });
      res.json(reply);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini AI service.';
      const statusCode = msg.includes('GEMINI_API_KEY') ? 503 : 502;
      res.status(statusCode).json({ error: msg });
    }
  });

  // Bootstrap status
  router.get('/auth/bootstrap-status', (_req, res) => {
    res.json({
      needsBootstrap: portalStore.needsBootstrap(),
      defaultEmail: (process.env.KONVA_SUPER_ADMIN_EMAIL || 'konva.app@gmail.com').trim().toLowerCase(),
      envPasscodeConfigured: Boolean(process.env.KONVA_SUPER_ADMIN_PASSCODE?.trim()),
      twoFactorPreviewEnabled: isDev2faPreviewEnabled(),
    });
  });

  // One-time Super Admin first-run claim
  router.post('/auth/bootstrap', (req, res) => {
    const ip = getClientIp(req);
    const rate = authRateLimiter.check(`bootstrap:${ip}`, 10, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many setup attempts. Try again later.' });
      return;
    }

    if (!portalStore.needsBootstrap()) {
      res.status(409).json({ error: 'Super Admin account has already been claimed or configured.' });
      return;
    }

    const { name, email, password } = req.body || {};
    if (!isNonEmptyString(name, 80) || !isNonEmptyString(email, 120) || !isNonEmptyString(password, 128)) {
      res.status(400).json({ error: 'Name, valid email, and strong password are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid administrator email address.' });
      return;
    }
    if (password.length < 10 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      res.status(400).json({
        error: 'Password must be at least 10 characters and include uppercase, lowercase, and a number.',
      });
      return;
    }

    const admin = portalStore.claimSuperAdmin(name, email, password);
    const otpAuthUri = `otpauth://totp/KONVA%20Admin:${encodeURIComponent(admin.email)}?secret=${admin.totpSecret}&issuer=Prestech%20KONVA`;

    res.status(201).json({
      message: 'Super Admin credential claimed. Complete sign-in with your new password and 2FA code.',
      admin: portalStore.toSafeAdmin(admin),
      totpSetup: {
        secret: admin.totpSecret,
        otpAuthUri,
        previewCode: isDev2faPreviewEnabled() ? generateTotpCode(admin.totpSecret) : undefined,
      },
    });
  });

  // Step 1: Primary Login (Email + Password) -> returns 2FA challenge
  router.post('/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const maxAttempts = portalStore.settings.authRateLimitPer15Min || 15;
    const rate = authRateLimiter.check(`login:${ip}`, maxAttempts, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many login attempts from this IP. Rate limit enforced for 15 minutes.' });
      return;
    }

    const { email, password } = req.body || {};
    if (!isNonEmptyString(email, 120) || !isNonEmptyString(password, 128)) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const match = findAdminByEmail(email);
    if (!match) {
      portalStore.appendAudit({
        actorId: 'unknown',
        actorEmail: email.trim().toLowerCase(),
        actorRole: 'UNAUTHENTICATED',
        action: 'AUTH_LOGIN_FAILED_UNKNOWN_EMAIL',
        module: 'Authentication',
        outcome: 'FAILED',
        ipAddress: ip,
        details: 'Login failed: unrecognized administrator email.',
      });
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const { admin, isEnvOverride } = match;
    if (admin.status !== 'ACTIVE') {
      portalStore.appendAudit({
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.role,
        action: 'AUTH_LOGIN_BLOCKED_SUSPENDED',
        module: 'Authentication',
        outcome: 'DENIED',
        ipAddress: ip,
        details: 'Suspended administrator attempted sign-in.',
      });
      res.status(403).json({ error: 'This administrator account is suspended.' });
      return;
    }

    let passwordValid = false;
    if (isEnvOverride) {
      const envPass = process.env.KONVA_SUPER_ADMIN_PASSCODE?.trim() || '';
      passwordValid = timingSafeCompareStrings(password, envPass);
    } else {
      passwordValid = verifyPassword(password, admin.passwordHash, admin.passwordSalt);
    }

    if (!passwordValid) {
      portalStore.appendAudit({
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.role,
        action: 'AUTH_LOGIN_FAILED_BAD_PASSWORD',
        module: 'Authentication',
        outcome: 'FAILED',
        ipAddress: ip,
        details: 'Invalid password supplied during login.',
      });
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const challengeToken = signToken({
      type: '2fa_challenge',
      sub: admin.id,
      role: admin.role,
      exp: Date.now() + 5 * 60_000,
    });

    const otpAuthUri = `otpauth://totp/KONVA%20Admin:${encodeURIComponent(admin.email)}?secret=${admin.totpSecret}&issuer=Prestech%20KONVA`;

    res.json({
      twoFactorRequired: true,
      challengeToken,
      email: admin.email,
      role: admin.role,
      totpEnrollmentHint: {
        otpAuthUri,
        secret: isDev2faPreviewEnabled() ? admin.totpSecret : undefined,
        previewCode: isDev2faPreviewEnabled() ? generateTotpCode(admin.totpSecret) : undefined,
      },
    });
  });

  // Step 2: 2FA Verification -> issues Session Bearer Token
  router.post('/auth/verify-2fa', (req, res) => {
    const ip = getClientIp(req);
    const rate = authRateLimiter.check(`2fa:${ip}`, 15, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many 2FA verification attempts. Please wait 15 minutes.' });
      return;
    }

    const { challengeToken, code, rememberSession } = req.body || {};
    if (!isNonEmptyString(challengeToken, 512) || !isNonEmptyString(code, 12)) {
      res.status(400).json({ error: 'Challenge token and 6-digit 2FA code are required.' });
      return;
    }

    const challenge = verifySignedToken(challengeToken);
    if (!challenge || challenge.type !== '2fa_challenge') {
      res.status(401).json({ error: '2FA challenge expired or invalid. Please log in again.' });
      return;
    }

    const admin = findAdminById(challenge.sub);
    if (!admin || admin.status !== 'ACTIVE') {
      res.status(403).json({ error: 'Administrator account unavailable.' });
      return;
    }

    if (!verifyTotpCode(admin.totpSecret, code)) {
      portalStore.appendAudit({
        actorId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.role,
        action: 'AUTH_2FA_FAILED',
        module: 'Authentication',
        outcome: 'FAILED',
        ipAddress: ip,
        details: 'Invalid 6-digit TOTP verification code provided.',
      });
      res.status(401).json({ error: 'Invalid 6-digit verification code.' });
      return;
    }

    const sessionId = `ses_${crypto.randomUUID().slice(0, 12)}`;
    const now = Date.now();
    const allowRemember = Boolean(rememberSession);
    const durationMinutes = allowRemember
      ? Math.max(portalStore.settings.sessionTimeoutMinutes, 720)
      : portalStore.settings.sessionTimeoutMinutes;
    const expiresAtMs = now + durationMinutes * 60_000;
    const expiresAtIso = new Date(expiresAtMs).toISOString();

    portalStore.sessions.unshift({
      id: sessionId,
      adminId: admin.id,
      adminEmail: admin.email,
      adminName: admin.name,
      role: admin.role,
      ipAddress: ip,
      userAgent: (req.headers['user-agent'] || 'Unknown Browser').slice(0, 140),
      issuedAt: new Date(now).toISOString(),
      lastActiveAt: new Date(now).toISOString(),
      expiresAt: expiresAtIso,
      revoked: false,
    });

    admin.lastLoginAt = new Date(now).toISOString();

    const token = signToken({
      type: 'session',
      sub: admin.id,
      sid: sessionId,
      role: admin.role,
      exp: expiresAtMs,
    });

    if (allowRemember) {
      setRememberSessionCookie(res, token, durationMinutes * 60);
    } else {
      clearRememberSessionCookie(res);
    }

    portalStore.appendAudit({
      actorId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'AUTH_LOGIN_SUCCESS_2FA',
      module: 'Authentication',
      targetId: sessionId,
      outcome: 'SUCCESS',
      ipAddress: ip,
      details: `Authenticated via password + TOTP 2FA (${allowRemember ? 'remembered session' : 'standard session'}). Session ${sessionId} established.`,
    });

    res.json({
      token,
      sessionId,
      expiresAt: expiresAtIso,
      remembered: allowRemember,
      admin: portalStore.toSafeAdmin(admin),
      permissions: ROLE_PERMISSIONS[admin.role],
    });
  });

  // Restore remembered session from HttpOnly cookie (Origin/custom-header verified)
  router.post('/auth/refresh', (req, res) => {
    if (!verifySameOriginOrHeader(req)) {
      res.status(403).json({ error: 'Cross-origin session refresh rejected.' });
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    const raw = cookies.konva_portal_remember;
    if (!raw) {
      res.status(401).json({ error: 'No remembered session.' });
      return;
    }
    const payload = verifySignedToken(raw);
    if (!payload || payload.type !== 'session' || !payload.sid) {
      clearRememberSessionCookie(res);
      res.status(401).json({ error: 'Remembered session expired.' });
      return;
    }
    const session = portalStore.sessions.find((s) => s.id === payload.sid);
    if (!session || session.revoked || Date.now() > new Date(session.expiresAt).getTime()) {
      clearRememberSessionCookie(res);
      res.status(401).json({ error: 'Session revoked or expired.' });
      return;
    }
    const admin = findAdminById(payload.sub);
    if (!admin || admin.status !== 'ACTIVE') {
      clearRememberSessionCookie(res);
      res.status(403).json({ error: 'Administrator account unavailable.' });
      return;
    }
    session.lastActiveAt = new Date().toISOString();
    res.json({
      token: raw,
      sessionId: session.id,
      expiresAt: session.expiresAt,
      admin: portalStore.toSafeAdmin(admin),
      permissions: ROLE_PERMISSIONS[admin.role],
    });
  });

  // Forgot password request (neutral confirmation, audited, no credential exposure)
  router.post('/auth/forgot-password', (req, res) => {
    const ip = getClientIp(req);
    const rate = authRateLimiter.check(`forgot:${ip}`, 8, 15 * 60_000);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many reset requests. Please wait before trying again.' });
      return;
    }
    const { email } = req.body || {};
    if (!isNonEmptyString(email, 120) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid administrator email address.' });
      return;
    }
    portalStore.appendAudit({
      actorId: 'password-recovery',
      actorEmail: email.trim().toLowerCase(),
      actorRole: 'UNAUTHENTICATED',
      action: 'AUTH_PASSWORD_RESET_REQUESTED',
      module: 'Authentication',
      outcome: 'SUCCESS',
      ipAddress: ip,
      details: 'Password recovery instructions requested; routed to Super Admin security escalation workflow.',
    });
    res.json({
      message:
        'If an active administrator profile matches that email, a security reset verification has been queued with your Super Admin.',
    });
  });

  // Extend active session window
  router.post('/auth/extend-session', authenticate, (req: AuthenticatedRequest, res) => {
    const session = portalStore.sessions.find((s) => s.id === req.sessionId);
    if (!session || session.revoked) {
      res.status(401).json({ error: 'Session no longer active.' });
      return;
    }
    const now = Date.now();
    const newExpiresMs = now + portalStore.settings.sessionTimeoutMinutes * 60_000;
    session.expiresAt = new Date(newExpiresMs).toISOString();
    session.lastActiveAt = new Date(now).toISOString();

    const token = signToken({
      type: 'session',
      sub: req.admin!.id,
      sid: session.id,
      role: req.admin!.role,
      exp: newExpiresMs,
    });

    const cookies = parseCookies(req.headers.cookie);
    if (cookies.konva_portal_remember) {
      setRememberSessionCookie(res, token, portalStore.settings.sessionTimeoutMinutes * 60);
    }

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'SESSION_EXTENDED',
      module: 'Authentication',
      targetId: session.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Extended active session ${session.id} until ${session.expiresAt}.`,
    });

    res.json({ token, sessionId: session.id, expiresAt: session.expiresAt });
  });

  // Current session info
  router.get('/auth/me', authenticate, (req: AuthenticatedRequest, res) => {
    const session = portalStore.sessions.find((s) => s.id === req.sessionId);
    res.json({
      admin: req.admin,
      sessionId: req.sessionId,
      expiresAt: session?.expiresAt || null,
      permissions: req.permissions,
    });
  });

  // Logout & revoke current session
  router.post('/auth/logout', authenticate, (req: AuthenticatedRequest, res) => {
    const session = portalStore.sessions.find((s) => s.id === req.sessionId);
    if (session) {
      session.revoked = true;
      session.revokedAt = new Date().toISOString();
      session.revokedBy = req.admin?.email;
    }
    clearRememberSessionCookie(res);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'AUTH_LOGOUT',
      module: 'Authentication',
      targetId: req.sessionId,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: 'Administrator signed out and revoked active session.',
    });
    res.json({ ok: true });
  });

  // Self-service password change for stored admin accounts
  router.post('/auth/change-password', authenticate, (req: AuthenticatedRequest, res) => {
    const match = findAdminByEmail(req.admin!.email);
    if (!match || match.isEnvOverride) {
      res.status(400).json({
        error: 'Environment-configured Super Admin passcodes must be updated via server Secrets.',
      });
      return;
    }
    const { currentPassword, newPassword } = req.body || {};
    if (!isNonEmptyString(currentPassword, 128) || !isNonEmptyString(newPassword, 128)) {
      res.status(400).json({ error: 'Current password and new password are required.' });
      return;
    }
    if (!verifyPassword(currentPassword, match.admin.passwordHash, match.admin.passwordSalt)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (
      newPassword.length < 10 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      res.status(400).json({
        error: 'New password must be at least 10 characters and include uppercase, lowercase, and a number.',
      });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    match.admin.passwordHash = hash;
    match.admin.passwordSalt = salt;

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'AUTH_PASSWORD_CHANGED',
      module: 'Authentication',
      targetId: req.admin!.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: 'Administrator updated their portal sign-in password.',
    });

    res.json({ message: 'Password updated successfully.' });
  });

  // Self-service TOTP 2FA secret rotation
  router.post('/auth/rotate-2fa', authenticate, (req: AuthenticatedRequest, res) => {
    const adminRecord = findAdminById(req.admin!.id);
    if (!adminRecord) {
      res.status(404).json({ error: 'Administrator record not found.' });
      return;
    }
    const nextSecret = generateTotpSecret();
    if (adminRecord.id === 'adm_env_super') {
      portalStore.envSuperAdminTotpSecret = nextSecret;
    } else {
      adminRecord.totpSecret = nextSecret;
    }

    const otpAuthUri = `otpauth://totp/KONVA%20Admin:${encodeURIComponent(adminRecord.email)}?secret=${nextSecret}&issuer=Prestech%20KONVA`;
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'AUTH_2FA_ROTATED',
      module: 'Authentication',
      targetId: req.admin!.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: 'Administrator rotated their TOTP 2FA authenticator secret.',
    });

    res.json({
      message: 'TOTP secret rotated. Re-enroll your authenticator app immediately.',
      totpSetup: {
        otpAuthUri,
        secret: isDev2faPreviewEnabled() ? nextSecret : undefined,
        previewCode: isDev2faPreviewEnabled() ? generateTotpCode(nextSecret) : undefined,
      },
    });
  });

  // Session management & revocation
  router.get('/sessions', authenticate, (req: AuthenticatedRequest, res) => {
    const canManageAll = req.permissions?.includes('sessions:manage');
    const sessions = canManageAll
      ? portalStore.sessions
      : portalStore.sessions.filter((s) => s.adminId === req.admin?.id);
    res.json({ sessions, currentSessionId: req.sessionId });
  });

  router.delete('/sessions/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const target = portalStore.sessions.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    const canManageAll = req.permissions?.includes('sessions:manage');
    if (!canManageAll && target.adminId !== req.admin?.id) {
      res.status(403).json({ error: 'Cannot revoke another administrator session.' });
      return;
    }
    target.revoked = true;
    target.revokedAt = new Date().toISOString();
    target.revokedBy = req.admin?.email;

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'SESSION_REVOKED',
      module: 'Security',
      targetId: target.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Revoked session ${target.id} belonging to ${target.adminEmail}.`,
    });
    res.json({ session: target });
  });

  router.post('/sessions/revoke-others', authenticate, (req: AuthenticatedRequest, res) => {
    let revokedCount = 0;
    for (const s of portalStore.sessions) {
      if (s.adminId === req.admin?.id && s.id !== req.sessionId && !s.revoked) {
        s.revoked = true;
        s.revokedAt = new Date().toISOString();
        s.revokedBy = req.admin?.email;
        revokedCount += 1;
      }
    }
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'SESSIONS_REVOKE_OTHERS',
      module: 'Security',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Revoked ${revokedCount} other session(s) for ${req.admin!.email}.`,
    });
    res.json({ revokedCount });
  });

  // 2. Overview Dashboard
  router.get('/overview', authenticate, requirePermission('overview:read', 'Overview Dashboard'), (_req, res) => {
    const activeUsersCount = portalStore.users.filter((u) => u.accountStatus === 'ACTIVE').length;
    const pendingAiCases = portalStore.aiSafetyCases.filter((c) => c.humanDecision === 'PENDING_HUMAN_REVIEW').length;
    const openReports = portalStore.reports.filter((r) => r.status === 'OPEN' || r.status === 'UNDER_REVIEW').length;
    const activeCreatorsCount = portalStore.plugCreators.filter((c) => c.verificationStatus === 'VERIFIED').length;
    const activeSessions = portalStore.sessions.filter((s) => !s.revoked).length;
    const upstreamConnected = Boolean(portalStore.settings.upstreamApiBaseUrl);
    const settledTxVolume = portalStore.payments
      .filter((p) => p.status === 'SETTLED')
      .reduce((acc, item) => acc + item.amountUsd, 0);

    res.json({
      previewMode: !upstreamConnected,
      kpis: [
        { key: 'totalUsers', label: 'Total Users', value: '184,920', delta: '+4.8% 30d', accent: 'cyan' },
        { key: 'activeUsers', label: 'Active Users', value: '142,840', delta: `${activeUsersCount} preview records`, accent: 'cyan' },
        { key: 'newRegistrations', label: 'New Registrations (7d)', value: '6,418', delta: '+11.2% WoW', accent: 'purple' },
        { key: 'pendingReports', label: 'Pending Reports', value: String(openReports), delta: `${pendingAiCases} AI safety pending`, accent: 'amber' },
        { key: 'activeCreators', label: 'Active Creators', value: '4,120', delta: `${activeCreatorsCount} verified preview`, accent: 'magenta' },
        { key: 'transactions', label: 'Transaction Overview', value: `${portalStore.payments.length} batches`, delta: `$${settledTxVolume.toFixed(2)} settled sample`, accent: 'purple' },
        { key: 'revenueSummary', label: 'Revenue Summary (MRR)', value: '$128,450', delta: '+14.8% MoM', accent: 'magenta' },
        { key: 'platformHealth', label: 'Platform Health', value: upstreamConnected ? 'Connected' : 'Nominal (Preview)', delta: 'Portal API Operational', accent: 'emerald' },
      ],
      operationalCounters: {
        pendingAiCases,
        openReports,
        activeAdminSessions: activeSessions,
        openSupportTickets: portalStore.supportTickets.filter((t) => t.status !== 'RESOLVED').length,
      },
      importantAlerts: [
        ...portalStore.notifications
          .filter((n) => !n.read)
          .slice(0, 3)
          .map((n) => ({
            id: n.id,
            title: n.title,
            category: n.category,
            severity: n.severity,
            message: n.message,
            timestamp: n.createdAt,
          })),
      ],
      dailyGrowthSeries: [
        { day: 'Mon', activeUsers: 132400, registrations: 840 },
        { day: 'Tue', activeUsers: 134900, registrations: 910 },
        { day: 'Wed', activeUsers: 136200, registrations: 880 },
        { day: 'Thu', activeUsers: 138800, registrations: 945 },
        { day: 'Fri', activeUsers: 140500, registrations: 1012 },
        { day: 'Sat', activeUsers: 141900, registrations: 938 },
        { day: 'Sun', activeUsers: 142840, registrations: 893 },
      ],
      revenueMix: [
        { label: 'Plug Subscriptions', value: 101200, displayValue: '$101,200' },
        { label: 'HIDIE Boosts', value: 27250, displayValue: '$27,250' },
        { label: 'Net Margin', value: 87900, displayValue: '$87,900' },
      ],
      recentAuditEvents: portalStore.auditLogs.slice(0, 6),
    });
  });

  // 2b. Platform Analytics (Daily Active Users, Moderation Activity & Usage Metrics + CSV Export)
  const buildAnalyticsPayload = (rangeParam: unknown) => {
    const range: '7d' | '14d' | '30d' =
      rangeParam === '7d' || rangeParam === '30d' ? rangeParam : '14d';
    const daysCount = range === '7d' ? 7 : range === '30d' ? 30 : 14;
    const now = Date.now();

    const baseModeration =
      portalStore.aiSafetyCases.length + portalStore.reports.length + portalStore.hidiePosts.length;
    const activeK10 = portalStore.k10Threads.filter((t) => t.status === 'ACTIVE_COUNTDOWN').length;

    const dailySeries = Array.from({ length: daysCount }, (_, idx) => {
      const offsetDays = daysCount - 1 - idx;
      const d = new Date(now - offsetDays * 86_400_000);
      const isoDate = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const wave = Math.sin((idx + 1) * 0.55) * 0.045;
      const growthTrend = idx * 420;

      const dailyActiveUsers = Math.round(131_500 + growthTrend + wave * 18_000);
      const newRegistrations = Math.round(820 + idx * 14 + Math.cos(idx * 0.8) * 65);
      const aiFlagsReviewed = Math.round(44 + baseModeration * 2 + Math.abs(Math.sin(idx * 0.9)) * 26);
      const reportsResolved = Math.round(31 + Math.abs(Math.cos(idx * 0.7)) * 22);
      const contentModerated = Math.round(aiFlagsReviewed + reportsResolved + 18 + (idx % 5) * 4);
      const k10ThreadsActive = Math.round(28_400 + activeK10 * 120 + idx * 190 + Math.sin(idx) * 640);
      const hidieDeliveries = Math.round(14_200 + idx * 135 + Math.cos(idx * 0.6) * 480);
      const plugStreams = Math.round(19_800 + idx * 210 + Math.sin(idx * 0.5) * 720);

      return {
        date: isoDate,
        label,
        dailyActiveUsers,
        newRegistrations,
        contentModerated,
        aiFlagsReviewed,
        reportsResolved,
        k10ThreadsActive,
        hidieDeliveries,
        plugStreams,
      };
    });

    const totalDau = dailySeries.reduce((acc, row) => acc + row.dailyActiveUsers, 0);
    const totalModActions = dailySeries.reduce((acc, row) => acc + row.contentModerated, 0);
    const totalPlatformEvents = dailySeries.reduce(
      (acc, row) => acc + row.k10ThreadsActive + row.hidieDeliveries + row.plugStreams,
      0
    );

    const firstDau = dailySeries[0]?.dailyActiveUsers || 1;
    const lastDau = dailySeries[dailySeries.length - 1]?.dailyActiveUsers || firstDau;
    const dauChangePct = Number((((lastDau - firstDau) / firstDau) * 100).toFixed(1));

    return {
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      range,
      summary: {
        avgDau: Math.round(totalDau / Math.max(dailySeries.length, 1)),
        dauChangePct,
        moderationActionsTotal: totalModActions,
        avgModerationSlaMinutes: 14,
        totalPlatformEvents,
        k10EphemeralCompliancePct: 100,
      },
      dailySeries,
      moderationBreakdown: [
        {
          category: 'AI Safety Triage',
          flagged: dailySeries.reduce((a, r) => a + r.aiFlagsReviewed, 0),
          resolved: Math.round(dailySeries.reduce((a, r) => a + r.aiFlagsReviewed, 0) * 0.92),
        },
        {
          category: 'User Reports',
          flagged: Math.round(dailySeries.reduce((a, r) => a + r.reportsResolved, 0) * 1.12),
          resolved: dailySeries.reduce((a, r) => a + r.reportsResolved, 0),
        },
        {
          category: 'HIDIE Policy Guard',
          flagged: Math.round(daysCount * 19),
          resolved: Math.round(daysCount * 18),
        },
        {
          category: 'Plug 18+ Review',
          flagged: Math.round(daysCount * 11),
          resolved: Math.round(daysCount * 11),
        },
      ],
    };
  };

  router.get('/analytics', authenticate, requirePermission('overview:read', 'Platform Analytics'), (req, res) => {
    res.json(buildAnalyticsPayload(req.query.range));
  });

  router.get('/analytics/export', authenticate, requirePermission('overview:read', 'Platform Analytics'), (req: AuthenticatedRequest, res) => {
    const payload = buildAnalyticsPayload(req.query.range);
    const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'csv';

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'ANALYTICS_DATA_EXPORTED',
      module: 'Platform Analytics',
      targetId: payload.range,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Exported ${payload.dailySeries.length}-day KONVA analytics dataset (${format.toUpperCase()}).`,
    });

    if (format === 'json') {
      res.json({ exportedAt: new Date().toISOString(), ...payload });
      return;
    }

    const escapeCsvCell = (raw: string | number): string => {
      const str = String(raw);
      const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };

    const headers = [
      'date',
      'label',
      'daily_active_users',
      'new_registrations',
      'content_moderated',
      'ai_flags_reviewed',
      'reports_resolved',
      'k10_active_threads',
      'hidie_deliveries',
      'plug_creator_streams',
    ];

    const rows = payload.dailySeries.map((r) =>
      [
        escapeCsvCell(r.date),
        escapeCsvCell(r.label),
        escapeCsvCell(r.dailyActiveUsers),
        escapeCsvCell(r.newRegistrations),
        escapeCsvCell(r.contentModerated),
        escapeCsvCell(r.aiFlagsReviewed),
        escapeCsvCell(r.reportsResolved),
        escapeCsvCell(r.k10ThreadsActive),
        escapeCsvCell(r.hidieDeliveries),
        escapeCsvCell(r.plugStreams),
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="konva-analytics-${payload.range}.csv"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send([headers.join(','), ...rows].join('\n'));
  });

  // Global permission-scoped search across portal entities
  router.get('/search', authenticate, (req: AuthenticatedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    if (!q || q.length > 80) {
      res.json({ results: [] });
      return;
    }

    const results: Array<{ id: string; type: string; title: string; subtitle: string; route: string }> = [];
    const perms = req.permissions || [];

    if (perms.includes('users:read')) {
      for (const u of portalStore.users) {
        if (
          u.handle.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        ) {
          results.push({
            id: u.id,
            type: 'User',
            title: `${u.displayName} (${u.handle})`,
            subtitle: `${u.accountStatus} · ${u.region}`,
            route: '/admin/users',
          });
        }
      }
    }

    if (perms.includes('plug:read')) {
      for (const c of portalStore.plugCreators) {
        if (c.displayName.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q)) {
          results.push({
            id: c.id,
            type: 'Plug Creator',
            title: `${c.displayName} (${c.handle})`,
            subtitle: `${c.tier} · ${c.verificationStatus}`,
            route: '/admin/plug',
          });
        }
      }
    }

    if (perms.includes('reports:read')) {
      for (const r of portalStore.reports) {
        if (r.category.toLowerCase().includes(q) || r.reportedHandle.toLowerCase().includes(q)) {
          results.push({
            id: r.id,
            type: 'Moderation Report',
            title: r.category,
            subtitle: `${r.reportedHandle} · ${r.status}`,
            route: '/admin/reports',
          });
        }
      }
    }

    if (perms.includes('support:read')) {
      for (const t of portalStore.supportTickets) {
        if (
          t.ticketNumber.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.userHandle.toLowerCase().includes(q)
        ) {
          results.push({
            id: t.id,
            type: 'Support Ticket',
            title: `${t.ticketNumber} · ${t.subject}`,
            subtitle: `${t.userHandle} · ${t.status}`,
            route: '/admin/support',
          });
        }
      }
    }

    if (perms.includes('audit:read')) {
      for (const l of portalStore.auditLogs.slice(0, 40)) {
        if (l.action.toLowerCase().includes(q) || l.actorEmail.toLowerCase().includes(q)) {
          results.push({
            id: l.id,
            type: 'Audit Log',
            title: l.action,
            subtitle: `${l.actorEmail} · ${l.module}`,
            route: '/admin/audit-logs',
          });
        }
      }
    }

    res.json({ results: results.slice(0, 12) });
  });

  // 3. Business Intelligence
  router.get('/bi', authenticate, requirePermission('bi:read', 'Business Intelligence'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      retentionCohorts: [
        { cohort: 'Week 1', retentionPct: 78.4, dauMauRatio: 0.54 },
        { cohort: 'Week 2', retentionPct: 69.2, dauMauRatio: 0.52 },
        { cohort: 'Week 3', retentionPct: 64.1, dauMauRatio: 0.51 },
        { cohort: 'Week 4', retentionPct: 61.8, dauMauRatio: 0.53 },
      ],
      regionalDistribution: [
        { region: 'West Africa (NG / GH)', sharePct: 44, users: 62850 },
        { region: 'United Kingdom & Europe', sharePct: 24, users: 34280 },
        { region: 'North America', sharePct: 21, users: 29996 },
        { region: 'Other Regions', sharePct: 11, users: 15714 },
      ],
      channelSplit: [
        { label: 'KONVA In-App HIDIE', value: 68 },
        { label: 'Explicit WhatsApp HIDIE', value: 32 },
      ],
    });
  });

  // 4. User Management (Soft deletion first, recovery window, legal hold)
  router.get('/users', authenticate, requirePermission('users:read', 'User Management'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      recoveryWindowDays: portalStore.settings.softDeleteRecoveryDays,
      users: portalStore.users,
    });
  });

  router.post('/users/:id/soft-delete', authenticate, requirePermission('users:write', 'User Management'), (req: AuthenticatedRequest, res) => {
    const user = portalStore.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (user.accountStatus === 'LEGAL_HOLD') {
      res.status(409).json({ error: 'Cannot deactivate or delete an account under active Legal Hold.' });
      return;
    }
    const now = Date.now();
    const recoveryMs = portalStore.settings.softDeleteRecoveryDays * 24 * 3_600_000;
    user.accountStatus = 'DEACTIVATED_SOFT_DELETE';
    user.softDeletedAt = new Date(now).toISOString();
    user.recoveryDeadline = new Date(now + recoveryMs).toISOString();

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'USER_SOFT_DELETED',
      module: 'User Management',
      targetId: user.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Account ${user.handle} soft-deleted with ${portalStore.settings.softDeleteRecoveryDays}-day recovery window.`,
    });
    res.json({ user });
  });

  router.post('/users/:id/recover', authenticate, requirePermission('users:write', 'User Management'), (req: AuthenticatedRequest, res) => {
    const user = portalStore.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (user.accountStatus !== 'DEACTIVATED_SOFT_DELETE' && user.accountStatus !== 'SUSPENDED') {
      res.status(400).json({ error: 'Only soft-deleted or suspended accounts can be recovered.' });
      return;
    }
    user.accountStatus = 'ACTIVE';
    user.softDeletedAt = null;
    user.recoveryDeadline = null;

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'USER_ACCOUNT_RECOVERED',
      module: 'User Management',
      targetId: user.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Restored account ${user.handle} during recovery period.`,
    });
    res.json({ user });
  });

  router.post('/users/:id/legal-hold', authenticate, requirePermission('users:legal_hold', 'User Management'), (req: AuthenticatedRequest, res) => {
    const user = portalStore.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { releaseHold, reason } = req.body || {};
    if (releaseHold) {
      user.accountStatus = 'ACTIVE';
      user.legalHoldReason = null;
      portalStore.appendAudit({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        actorRole: req.admin!.role,
        action: 'USER_LEGAL_HOLD_RELEASED',
        module: 'User Management',
        targetId: user.id,
        outcome: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `Released legal hold on ${user.handle}.`,
      });
    } else {
      if (!isNonEmptyString(reason, 240)) {
        res.status(400).json({ error: 'A legal hold directive reason is required.' });
        return;
      }
      user.accountStatus = 'LEGAL_HOLD';
      user.legalHoldReason = reason.trim();
      portalStore.appendAudit({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        actorRole: req.admin!.role,
        action: 'USER_LEGAL_HOLD_APPLIED',
        module: 'User Management',
        targetId: user.id,
        outcome: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `Applied legal hold on ${user.handle}: ${user.legalHoldReason}`,
      });
    }
    res.json({ user });
  });

  router.get('/users/:id', authenticate, requirePermission('users:read', 'User Management'), (req, res) => {
    const user = portalStore.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const hidieCount = portalStore.hidiePosts.filter((h) => h.senderHandle === user.handle).length;
    const contentCount = portalStore.contentItems.filter((c) => c.authorHandle === user.handle).length;
    const reportsAgainst = portalStore.reports.filter((r) => r.reportedHandle === user.handle).length;
    const plugProfile = portalStore.plugCreators.find((c) => c.handle === user.handle) || null;
    res.json({
      user,
      summary: { hidieCount, contentCount, reportsAgainst, isPlugCreator: Boolean(plugProfile) },
      plugProfile,
    });
  });

  router.post('/users/:id/suspend', authenticate, requirePermission('users:write', 'User Management'), (req: AuthenticatedRequest, res) => {
    const user = portalStore.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (user.accountStatus === 'LEGAL_HOLD') {
      res.status(409).json({ error: 'Cannot alter suspension state while account is under Legal Hold.' });
      return;
    }
    const { suspend } = req.body || {};
    const shouldSuspend = typeof suspend === 'boolean' ? suspend : user.accountStatus !== 'SUSPENDED';
    user.accountStatus = shouldSuspend ? 'SUSPENDED' : 'ACTIVE';

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: shouldSuspend ? 'USER_SUSPENDED' : 'USER_UNSUSPENDED',
      module: 'User Management',
      targetId: user.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `${shouldSuspend ? 'Suspended' : 'Reactivated'} user ${user.handle}.`,
    });
    res.json({ user });
  });

  router.post('/users/:id/verify', authenticate, requirePermission('users:write', 'User Management'), (req: AuthenticatedRequest, res) => {
    const user = portalStore.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { verified } = req.body || {};
    user.verified = typeof verified === 'boolean' ? verified : !user.verified;

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: user.verified ? 'USER_BADGE_VERIFIED' : 'USER_BADGE_REVOKED',
      module: 'User Management',
      targetId: user.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Set verification badge for ${user.handle} to ${user.verified}.`,
    });
    res.json({ user });
  });

  router.delete('/users/:id/permanent', authenticate, requirePermission('users:write', 'User Management'), (req: AuthenticatedRequest, res) => {
    const idx = portalStore.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const user = portalStore.users[idx];
    if (user.accountStatus === 'LEGAL_HOLD') {
      res.status(409).json({ error: 'Permanent deletion blocked: account is under active Legal Hold.' });
      return;
    }
    if (user.accountStatus !== 'DEACTIVATED_SOFT_DELETE') {
      res.status(409).json({ error: 'Soft-deletion is mandatory before permanent erasure.' });
      return;
    }
    if (user.recoveryDeadline && Date.now() < new Date(user.recoveryDeadline).getTime()) {
      res.status(409).json({
        error: `Permanent deletion blocked until the ${portalStore.settings.softDeleteRecoveryDays}-day recovery window expires (${user.recoveryDeadline}).`,
      });
      return;
    }

    portalStore.users.splice(idx, 1);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'USER_PERMANENTLY_DELETED',
      module: 'User Management',
      targetId: user.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Permanently erased ${user.handle} after recovery window expiration.`,
    });
    res.json({ deletedId: user.id });
  });

  // 5. HIDIE Management
  router.get('/hidie', authenticate, requirePermission('hidie:read', 'HIDIE Management'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      posts: portalStore.hidiePosts,
      rules: {
        whatsappRequiresExplicitSenderChoice: true,
        unregisteredRecipientsBlockedFromComments: true,
      },
    });
  });

  router.post('/hidie/:id/action', authenticate, requirePermission('hidie:write', 'HIDIE Management'), (req: AuthenticatedRequest, res) => {
    const post = portalStore.hidiePosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'HIDIE entry not found.' });
      return;
    }
    const { status } = req.body || {};
    if (status !== 'DELIVERED' && status !== 'FLAGGED' && status !== 'REMOVED') {
      res.status(400).json({ error: 'Invalid HIDIE status transition.' });
      return;
    }
    post.status = status;
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: `HIDIE_STATUS_${status}`,
      module: 'HIDIE Management',
      targetId: post.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Updated HIDIE ${post.id} (${post.deliveryChannel}) to ${status}.`,
    });
    res.json({ post });
  });

  router.get('/hidie/:id', authenticate, requirePermission('hidie:read', 'HIDIE Management'), (req, res) => {
    const post = portalStore.hidiePosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'HIDIE entry not found.' });
      return;
    }
    res.json({ post });
  });

  router.delete('/hidie/:id', authenticate, requirePermission('hidie:write', 'HIDIE Management'), (req: AuthenticatedRequest, res) => {
    const idx = portalStore.hidiePosts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'HIDIE entry not found.' });
      return;
    }
    const removed = portalStore.hidiePosts[idx];
    if (removed.status !== 'REMOVED') {
      res.status(409).json({ error: 'Mark the HIDIE entry as REMOVED before permanent purge.' });
      return;
    }
    portalStore.hidiePosts.splice(idx, 1);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'HIDIE_ENTRY_PURGED',
      module: 'HIDIE Management',
      targetId: removed.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Purged removed HIDIE entry ${removed.id}.`,
    });
    res.json({ deletedId: removed.id });
  });

  // 6. Plug Creator Management
  router.get('/plug', authenticate, requirePermission('plug:read', 'Plug Creator Management'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      creators: portalStore.plugCreators,
    });
  });

  router.post('/plug/:id/verify', authenticate, requirePermission('plug:write', 'Plug Creator Management'), (req: AuthenticatedRequest, res) => {
    const creator = portalStore.plugCreators.find((c) => c.id === req.params.id);
    if (!creator) {
      res.status(404).json({ error: 'Plug creator not found.' });
      return;
    }
    const { verificationStatus, tier } = req.body || {};
    if (verificationStatus === 'VERIFIED' || verificationStatus === 'PENDING_REVIEW' || verificationStatus === 'SUSPENDED') {
      creator.verificationStatus = verificationStatus;
    }
    if (tier === 'EMERGING' || tier === 'VERIFIED' || tier === 'PREMIER') {
      creator.tier = tier;
    }
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PLUG_CREATOR_UPDATED',
      module: 'Plug Creator Management',
      targetId: creator.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Updated ${creator.handle}: ${creator.verificationStatus}, tier ${creator.tier}.`,
    });
    res.json({ creator });
  });

  router.post('/plug/:id/payout-status', authenticate, requirePermission('plug:write', 'Plug Creator Management'), (req: AuthenticatedRequest, res) => {
    const creator = portalStore.plugCreators.find((c) => c.id === req.params.id);
    if (!creator) {
      res.status(404).json({ error: 'Plug creator not found.' });
      return;
    }
    const { payoutStatus } = req.body || {};
    if (payoutStatus !== 'SCHEDULED' && payoutStatus !== 'PAID' && payoutStatus !== 'HELD') {
      res.status(400).json({ error: 'Payout status must be SCHEDULED, PAID, or HELD.' });
      return;
    }
    creator.payoutStatus = payoutStatus;
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: `PLUG_PAYOUT_${payoutStatus}`,
      module: 'Plug Creator Management',
      targetId: creator.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Updated payout status for ${creator.handle} to ${payoutStatus}.`,
    });
    res.json({ creator });
  });

  // 7. Content Management
  router.get('/content', authenticate, requirePermission('content:read', 'Content Management'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      items: portalStore.contentItems,
    });
  });

  router.post('/content/:id/action', authenticate, requirePermission('content:write', 'Content Management'), (req: AuthenticatedRequest, res) => {
    const item = portalStore.contentItems.find((c) => c.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Content item not found.' });
      return;
    }
    const { visibility } = req.body || {};
    if (!['PUBLIC', 'FOLLOWERS', 'RESTRICTED', 'REMOVED'].includes(visibility)) {
      res.status(400).json({ error: 'Invalid content visibility.' });
      return;
    }
    item.visibility = visibility;
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: `CONTENT_VISIBILITY_${visibility}`,
      module: 'Content Management',
      targetId: item.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Changed visibility of ${item.id} (${item.authorHandle}) to ${visibility}.`,
    });
    res.json({ item });
  });

  router.delete('/content/:id', authenticate, requirePermission('content:write', 'Content Management'), (req: AuthenticatedRequest, res) => {
    const idx = portalStore.contentItems.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Content item not found.' });
      return;
    }
    const item = portalStore.contentItems[idx];
    if (item.visibility !== 'REMOVED') {
      res.status(409).json({ error: 'Set content visibility to REMOVED before permanent deletion.' });
      return;
    }
    portalStore.contentItems.splice(idx, 1);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'CONTENT_ITEM_PURGED',
      module: 'Content Management',
      targetId: item.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Purged removed content item ${item.id} (${item.authorHandle}).`,
    });
    res.json({ deletedId: item.id });
  });

  // Signed Supabase Media URL Proxy (never exposes Supabase service-role key to browser)
  // Enforces authentication, RBAC, path confinement, and KONVA platform privacy rules before signing.
  router.post('/media/signed-url', authenticate, async (req: AuthenticatedRequest, res) => {
    const {
      objectPath,
      bucket,
      expiresInSeconds,
      contentId,
      k10ThreadId,
      hidieId,
      parentalInvestigationId,
      plugAgeConfirmed,
      recipientAccessRequested,
    } = req.body || {};

    if (!isNonEmptyString(objectPath, 300)) {
      res.status(400).json({ error: 'A valid Supabase media objectPath is required.' });
      return;
    }

    const pathCheck = sanitizeStorageObjectPath(objectPath);
    if (!pathCheck.valid) {
      res.status(400).json({ error: 'Invalid or unsafe Supabase Storage object path.' });
      return;
    }

    const safeBucket = isNonEmptyString(bucket, 80) ? bucket.trim() : getMediaBucketName();
    if (!isAllowedMediaBucket(safeBucket)) {
      res.status(400).json({
        error: `Bucket "${safeBucket}" is not in the established KONVA Supabase buckets (${EXISTING_SUPABASE_MEDIA_BUCKETS.join(', ')}).`,
      });
      return;
    }

    const perms = req.permissions || [];
    const denyMedia = (statusCode: number, action: string, reason: string) => {
      portalStore.appendAudit({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        actorRole: req.admin!.role,
        action,
        module: 'Content Management',
        targetId: `${safeBucket}/${pathCheck.normalizedPath}`,
        outcome: 'DENIED',
        ipAddress: getClientIp(req),
        details: reason,
      });
      res.status(statusCode).json({ error: reason });
    };

    // 1. RBAC baseline authorization per bucket & governance context
    if (safeBucket === 'plug') {
      if (!perms.includes('plug:read') && !perms.includes('content:read') && !perms.includes('ai_safety:read')) {
        denyMedia(403, 'RBAC_DENIED_PLUG_MEDIA', `Role "${req.admin!.role}" is not authorized to retrieve Plug creator media.`);
        return;
      }
      if (plugAgeConfirmed !== true) {
        denyMedia(
          403,
          'PRIVACY_PLUG_AGE_GATE_REQUIRED',
          'Plug creator media requires 18+ age-compliance confirmation before signed URL issuance.'
        );
        return;
      }
    } else if (typeof hidieId === 'string' && hidieId.trim()) {
      if (!perms.includes('hidie:read') && !perms.includes('content:read')) {
        denyMedia(403, 'RBAC_DENIED_HIDIE_MEDIA', `Role "${req.admin!.role}" is not authorized to access HIDIE media.`);
        return;
      }
    } else if (typeof k10ThreadId === 'string' && k10ThreadId.trim()) {
      if (!perms.includes('messaging:read') && !perms.includes('parental_control:access')) {
        denyMedia(403, 'RBAC_DENIED_K10_MEDIA', `Role "${req.admin!.role}" is not authorized to inspect K10 media metadata.`);
        return;
      }
    } else if (!perms.includes('content:read')) {
      denyMedia(403, 'RBAC_DENIED_CONTENT_READ', `Access denied. Role "${req.admin!.role}" does not hold "content:read" permission.`);
      return;
    }

    // 2. Parental Control & K10 6-hour auto-disappearance standard
    if (typeof parentalInvestigationId === 'string' && parentalInvestigationId.trim()) {
      if (req.admin!.role !== 'SUPER_ADMIN' || !perms.includes('parental_control:access')) {
        denyMedia(
          403,
          'SECURITY_UNAUTHORIZED_PARENTAL_MEDIA',
          'Parental Control investigation media is strictly restricted to Super Admin only.'
        );
        return;
      }
      const inv = portalStore.parentalInvestigations.find((i) => i.id === parentalInvestigationId.trim());
      if (!inv || inv.status !== 'ACTIVE_REVIEW') {
        denyMedia(403, 'PRIVACY_PARENTAL_CASE_INACTIVE', 'Parental investigation must be in ACTIVE_REVIEW status to retrieve preserved media.');
        return;
      }
    }

    if (typeof k10ThreadId === 'string' && k10ThreadId.trim()) {
      const thread = portalStore.k10Threads.find((t) => t.id === k10ThreadId.trim());
      if (!thread) {
        denyMedia(404, 'PRIVACY_K10_THREAD_NOT_FOUND', 'Referenced K10 thread was not found.');
        return;
      }
      const expiredByClock =
        thread.status === 'ACTIVE_COUNTDOWN' && Date.now() >= new Date(thread.expiresAt).getTime();
      if (thread.status === 'EXPIRED_PURGED' || expiredByClock) {
        denyMedia(
          410,
          'PRIVACY_K10_EXPIRED_PURGED',
          `K10 media blocked: thread expired under the ${portalStore.settings.k10DisappearanceHours}-hour auto-disappearance policy.`
        );
        return;
      }
      if (thread.status === 'SAFETY_PRESERVED' && req.admin!.role !== 'SUPER_ADMIN' && !perms.includes('ai_safety:read')) {
        denyMedia(
          403,
          'PRIVACY_K10_SAFETY_HOLD_RESTRICTED',
          'Safety-preserved K10 media requires Super Admin Parental Control or AI Safety authorization.'
        );
        return;
      }
    }

    // 3. HIDIE recipient privacy & unregistered comment lock standard
    if (typeof hidieId === 'string' && hidieId.trim()) {
      const hidiePost = portalStore.hidiePosts.find((p) => p.id === hidieId.trim());
      if (!hidiePost) {
        denyMedia(404, 'PRIVACY_HIDIE_NOT_FOUND', 'Referenced HIDIE record was not found.');
        return;
      }
      if (!hidiePost.recipientRegistered && recipientAccessRequested === true) {
        denyMedia(
          403,
          'PRIVACY_HIDIE_UNREGISTERED_LOCK',
          'Unregistered HIDIE recipients are blocked from accessing KONVA post comments and attached threads.'
        );
        return;
      }
      if (hidiePost.status === 'REMOVED' && !perms.includes('hidie:write')) {
        denyMedia(403, 'PRIVACY_HIDIE_REMOVED', 'Removed HIDIE media requires hidie:write moderation authorization.');
        return;
      }
    }

    // 4. Content visibility & 30-day soft-delete / legal hold isolation
    if (typeof contentId === 'string' && contentId.trim()) {
      const contentItem = portalStore.contentItems.find((c) => c.id === contentId.trim());
      if (!contentItem) {
        denyMedia(404, 'PRIVACY_CONTENT_NOT_FOUND', 'Referenced content record was not found.');
        return;
      }
      if (contentItem.visibility === 'REMOVED' && !perms.includes('content:write') && !perms.includes('ai_safety:decide')) {
        denyMedia(
          403,
          'PRIVACY_REMOVED_CONTENT_RESTRICTED',
          'Removed content media is restricted to authorized moderators with enforcement permissions.'
        );
        return;
      }
      const author = portalStore.users.find(
        (u) => u.handle.toLowerCase() === contentItem.authorHandle.toLowerCase()
      );
      if (
        author?.accountStatus === 'DEACTIVATED_SOFT_DELETE' &&
        !perms.includes('privacy:read') &&
        !perms.includes('users:legal_hold')
      ) {
        denyMedia(
          403,
          'PRIVACY_SOFT_DELETE_ISOLATION',
          `Author account ${author.handle} is in the ${portalStore.settings.softDeleteRecoveryDays}-day soft-delete recovery window.`
        );
        return;
      }
    }

    const ttl =
      typeof expiresInSeconds === 'number' && expiresInSeconds >= 30 && expiresInSeconds <= 900
        ? Math.floor(expiresInSeconds)
        : 120;

    const result = await createSupabaseMediaSignedUrl(
      pathCheck.normalizedPath,
      safeBucket,
      ttl,
      portalStore.settings.supabaseUrl
    );

    if (!result.signedUrl) {
      res.status(result.statusCode || 502).json({ error: result.error || 'Unable to sign Supabase media object URL.' });
      return;
    }

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'MEDIA_SIGNED_URL_ISSUED',
      module: 'Content Management',
      targetId: `${safeBucket}/${pathCheck.normalizedPath}`,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Issued ${ttl}s signed media URL for ${safeBucket}/${pathCheck.normalizedPath}.`,
    });

    res.json({
      signedUrl: result.signedUrl,
      bucket: safeBucket,
      objectPath: pathCheck.normalizedPath,
      expiresInSeconds: ttl,
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    });
  });

  // 8. Messaging Management (K10 + 6-hour disappearance rule)
  router.get('/messaging', authenticate, requirePermission('messaging:read', 'Messaging Management'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      disappearanceRuleHours: portalStore.settings.k10DisappearanceHours,
      threads: portalStore.k10Threads,
    });
  });

  router.post('/messaging/:id/k10-audit', authenticate, requirePermission('messaging:write', 'Messaging Management'), (req: AuthenticatedRequest, res) => {
    const thread = portalStore.k10Threads.find((t) => t.id === req.params.id);
    if (!thread) {
      res.status(404).json({ error: 'K10 thread not found.' });
      return;
    }
    const { status } = req.body || {};
    if (!['ACTIVE_COUNTDOWN', 'EXPIRED_PURGED', 'SAFETY_PRESERVED'].includes(status)) {
      res.status(400).json({ error: 'Invalid K10 thread state.' });
      return;
    }
    thread.status = status;
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: `K10_THREAD_STATE_${status}`,
      module: 'Messaging Management',
      targetId: thread.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Updated K10 thread ${thread.id} metadata status to ${status}.`,
    });
    res.json({ thread });
  });

  router.post('/messaging/sweep-expired', authenticate, requirePermission('messaging:write', 'Messaging Management'), (req: AuthenticatedRequest, res) => {
    const nowMs = Date.now();
    let purgedCount = 0;
    for (const t of portalStore.k10Threads) {
      if (t.status === 'ACTIVE_COUNTDOWN' && nowMs >= new Date(t.expiresAt).getTime()) {
        t.status = 'EXPIRED_PURGED';
        purgedCount += 1;
      }
    }
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'K10_EXPIRY_SWEEP_EXECUTED',
      module: 'Messaging Management',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Executed 6-hour K10 disappearance sweep (${purgedCount} thread(s) expired & purged; safety-preserved threads retained).`,
    });
    res.json({ purgedCount, threads: portalStore.k10Threads });
  });

  // 9. Parental Control — STRICTLY SUPER ADMIN ONLY
  router.get('/parental-control', authenticate, requireSuperAdminOnly('Parental Control'), (req: AuthenticatedRequest, res) => {
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PARENTAL_CONTROL_CONSOLE_VIEWED',
      module: 'Parental Control',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: 'Super Admin accessed Parental Control safety investigation registry.',
    });
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      investigations: portalStore.parentalInvestigations,
      policyDisclosure:
        'All authorized safety-related inbox investigations require a mandatory documented reason, Super Admin authorization, complete access history, and user safety-monitoring disclosure.',
    });
  });

  router.post('/parental-control/investigations', authenticate, requireSuperAdminOnly('Parental Control'), (req: AuthenticatedRequest, res) => {
    const { targetHandle, guardianReference, investigationReason, disclosureConfirmed } = req.body || {};
    if (
      !isNonEmptyString(targetHandle, 60) ||
      !isNonEmptyString(guardianReference, 120) ||
      !isNonEmptyString(investigationReason, 500) ||
      investigationReason.trim().length < 15
    ) {
      res.status(400).json({
        error: 'Target handle, guardian reference, and a detailed mandatory investigation reason (min 15 chars) are required.',
      });
      return;
    }
    if (disclosureConfirmed !== true) {
      res.status(400).json({
        error: 'You must confirm applicable user safety-monitoring practice disclosure before opening an investigation.',
      });
      return;
    }

    const user = portalStore.users.find((u) => u.handle.toLowerCase() === targetHandle.trim().toLowerCase());
    const nowIso = new Date().toISOString();
    const record = {
      id: `pinv_${crypto.randomUUID().slice(0, 6)}`,
      caseReference: `KPC-2026-${Math.floor(100 + Math.random() * 899)}`,
      targetUserId: user?.id || 'usr_external',
      targetHandle: targetHandle.trim(),
      guardianReference: guardianReference.trim(),
      investigationReason: investigationReason.trim(),
      authorizedByEmail: req.admin!.email,
      createdAt: nowIso,
      status: 'ACTIVE_REVIEW' as const,
      disclosureNotified: true,
      accessEvents: [
        {
          timestamp: nowIso,
          actorEmail: req.admin!.email,
          action: 'INVESTIGATION_OPENED',
          notes: `Mandatory reason recorded: ${investigationReason.trim()}`,
        },
      ],
      previewTranscriptSummary: 'Safety preservation log initialized for authorized review.',
    };

    portalStore.parentalInvestigations.unshift(record);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PARENTAL_INVESTIGATION_OPENED',
      module: 'Parental Control',
      targetId: record.caseReference,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Opened ${record.caseReference} for ${record.targetHandle}. Reason: ${record.investigationReason}`,
    });

    res.status(201).json({ investigation: record });
  });

  router.post('/parental-control/investigations/:id/inspect', authenticate, requireSuperAdminOnly('Parental Control'), (req: AuthenticatedRequest, res) => {
    const inv = portalStore.parentalInvestigations.find((i) => i.id === req.params.id);
    if (!inv) {
      res.status(404).json({ error: 'Investigation not found.' });
      return;
    }
    const { note } = req.body || {};
    const actionNote = isNonEmptyString(note, 300) ? note.trim() : 'Reviewed preserved safety snapshot.';
    inv.accessEvents.unshift({
      timestamp: new Date().toISOString(),
      actorEmail: req.admin!.email,
      action: 'SAFETY_INBOX_INSPECTED',
      notes: actionNote,
    });
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PARENTAL_INBOX_SNAPSHOT_ACCESSED',
      module: 'Parental Control',
      targetId: inv.caseReference,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Super Admin inspected ${inv.caseReference} (${inv.targetHandle}): ${actionNote}`,
    });
    res.json({ investigation: inv });
  });

  router.post('/parental-control/investigations/:id/close', authenticate, requireSuperAdminOnly('Parental Control'), (req: AuthenticatedRequest, res) => {
    const inv = portalStore.parentalInvestigations.find((i) => i.id === req.params.id);
    if (!inv) {
      res.status(404).json({ error: 'Investigation not found.' });
      return;
    }
    if (inv.status === 'CLOSED_ARCHIVED') {
      res.status(400).json({ error: 'Investigation is already closed and archived.' });
      return;
    }
    const { closureNote } = req.body || {};
    const safeNote = isNonEmptyString(closureNote, 400)
      ? closureNote.trim()
      : 'Investigation concluded and archived by Super Admin.';
    inv.status = 'CLOSED_ARCHIVED';
    inv.accessEvents.unshift({
      timestamp: new Date().toISOString(),
      actorEmail: req.admin!.email,
      action: 'INVESTIGATION_CLOSED',
      notes: safeNote,
    });
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PARENTAL_INVESTIGATION_CLOSED',
      module: 'Parental Control',
      targetId: inv.caseReference,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Closed investigation ${inv.caseReference} (${inv.targetHandle}): ${safeNote}`,
    });
    res.json({ investigation: inv });
  });

  // 10. AI Safety Centre (Human moderators make final decisions + appeals)
  router.get('/ai-safety', authenticate, requirePermission('ai_safety:read', 'AI Safety Centre'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      cases: portalStore.aiSafetyCases,
    });
  });

  router.post('/ai-safety/:id/decide', authenticate, requirePermission('ai_safety:decide', 'AI Safety Centre'), (req: AuthenticatedRequest, res) => {
    const item = portalStore.aiSafetyCases.find((c) => c.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'AI safety case not found.' });
      return;
    }
    const { humanDecision, decisionNotes } = req.body || {};
    if (!['APPROVED_CLEAR', 'ENFORCED_REMOVED', 'ESCALATED'].includes(humanDecision)) {
      res.status(400).json({ error: 'Valid human enforcement decision is required.' });
      return;
    }
    if (!isNonEmptyString(decisionNotes, 400)) {
      res.status(400).json({ error: 'Human moderator decision rationale is required for audit records.' });
      return;
    }
    item.humanDecision = humanDecision;
    item.decidedByEmail = req.admin!.email;
    item.decidedAt = new Date().toISOString();
    item.decisionNotes = decisionNotes.trim();

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: `AI_SAFETY_HUMAN_${humanDecision}`,
      module: 'AI Safety Centre',
      targetId: item.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Human decision (${humanDecision}) on AI priority ${item.aiPriorityScore} case ${item.id}: ${item.decisionNotes}`,
    });
    res.json({ item });
  });

  router.post('/ai-safety/:id/appeal', authenticate, requirePermission('ai_safety:decide', 'AI Safety Centre'), (req: AuthenticatedRequest, res) => {
    const item = portalStore.aiSafetyCases.find((c) => c.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Case not found.' });
      return;
    }
    const { appealStatus } = req.body || {};
    if (appealStatus !== 'APPEAL_UPHELD' && appealStatus !== 'APPEAL_OVERTURNED') {
      res.status(400).json({ error: 'Appeal resolution must be APPEAL_UPHELD or APPEAL_OVERTURNED.' });
      return;
    }
    item.appealStatus = appealStatus;
    if (appealStatus === 'APPEAL_OVERTURNED') {
      item.humanDecision = 'APPROVED_CLEAR';
    }
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: `AI_SAFETY_${appealStatus}`,
      module: 'AI Safety Centre',
      targetId: item.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Appeal resolved as ${appealStatus} for case ${item.id}.`,
    });
    res.json({ item });
  });

  // 11. Reports and Moderation
  router.get('/reports', authenticate, requirePermission('reports:read', 'Reports and Moderation'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      reports: portalStore.reports,
    });
  });

  router.post('/reports/:id/resolve', authenticate, requirePermission('reports:resolve', 'Reports and Moderation'), (req: AuthenticatedRequest, res) => {
    const report = portalStore.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const { status, resolutionNote } = req.body || {};
    if (!['UNDER_REVIEW', 'RESOLVED_ACTIONED', 'DISMISSED'].includes(status)) {
      res.status(400).json({ error: 'Invalid report resolution status.' });
      return;
    }
    report.status = status;
    report.resolutionNote = isNonEmptyString(resolutionNote, 300) ? resolutionNote.trim() : null;
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: `REPORT_${status}`,
      module: 'Reports and Moderation',
      targetId: report.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Moderator updated report ${report.id} to ${status}.`,
    });
    res.json({ report });
  });

  // 12. Payments and Transactions
  router.get('/payments', authenticate, requirePermission('payments:read', 'Payments and Transactions'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      transactions: portalStore.payments,
    });
  });

  router.post('/payments/:id/settle', authenticate, requirePermission('payments:write', 'Payments and Transactions'), (req: AuthenticatedRequest, res) => {
    const tx = portalStore.payments.find((p) => p.id === req.params.id);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    tx.status = 'SETTLED';
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PAYMENT_SETTLED',
      module: 'Payments and Transactions',
      targetId: tx.reference,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Marked transaction ${tx.reference} ($${tx.amountUsd.toFixed(2)}) as SETTLED.`,
    });
    res.json({ transaction: tx });
  });

  router.post('/payments/:id/refund', authenticate, requirePermission('payments:write', 'Payments and Transactions'), (req: AuthenticatedRequest, res) => {
    const original = portalStore.payments.find((p) => p.id === req.params.id);
    if (!original) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (original.type === 'REFUND' || original.status !== 'SETTLED') {
      res.status(409).json({ error: 'Only settled non-refund transactions can be refunded.' });
      return;
    }
    const refundEntry = {
      id: `pay_${crypto.randomUUID().slice(0, 6)}`,
      reference: `KNV-RF-${Math.floor(100000 + Math.random() * 899999)}`,
      userHandle: original.userHandle,
      type: 'REFUND' as const,
      amountUsd: original.amountUsd,
      feeUsd: 0,
      status: 'SETTLED' as const,
      provider: original.provider,
      createdAt: new Date().toISOString(),
    };
    portalStore.payments.unshift(refundEntry);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PAYMENT_REFUND_ISSUED',
      module: 'Payments and Transactions',
      targetId: original.reference,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Issued refund ${refundEntry.reference} ($${refundEntry.amountUsd.toFixed(2)}) for ${original.reference}.`,
    });
    res.status(201).json({ refund: refundEntry });
  });

  router.post('/payments/:id/dispute', authenticate, requirePermission('payments:write', 'Payments and Transactions'), (req: AuthenticatedRequest, res) => {
    const tx = portalStore.payments.find((p) => p.id === req.params.id);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    tx.status = 'DISPUTED';
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PAYMENT_MARKED_DISPUTED',
      module: 'Payments and Transactions',
      targetId: tx.reference,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Flagged transaction ${tx.reference} as DISPUTED for finance review.`,
    });
    res.json({ transaction: tx });
  });

  // 13. Revenue Analytics
  router.get('/revenue', authenticate, requirePermission('revenue:read', 'Revenue Analytics'), (_req, res) => {
    res.json({
      previewMode: !portalStore.settings.upstreamApiBaseUrl,
      monthlySeries: [
        { month: 'Jun', plugSubscriptions: 62400, hidieBoosts: 14200, netMargin: 51800 },
        { month: 'Jul', plugSubscriptions: 68900, hidieBoosts: 16800, netMargin: 57900 },
        { month: 'Aug', plugSubscriptions: 75100, hidieBoosts: 18400, netMargin: 63200 },
        { month: 'Sep', plugSubscriptions: 84300, hidieBoosts: 21100, netMargin: 71600 },
        { month: 'Oct', plugSubscriptions: 93800, hidieBoosts: 24900, netMargin: 80400 },
        { month: 'Nov', plugSubscriptions: 101200, hidieBoosts: 27250, netMargin: 87900 },
      ],
      summary: {
        mrrUsd: 101200,
        creatorPayoutRatioPct: 72,
        arpuUsd: 4.85,
        chargebackRatePct: 0.14,
      },
    });
  });

  // 14. Notification Centre
  router.get('/notifications', authenticate, requirePermission('notifications:read', 'Notification Centre'), (_req, res) => {
    res.json({ notifications: portalStore.notifications });
  });

  router.post('/notifications/:id/read', authenticate, requirePermission('notifications:write', 'Notification Centre'), (req, res) => {
    const item = portalStore.notifications.find((n) => n.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    item.read = true;
    res.json({ notification: item });
  });

  router.post('/notifications/read-all', authenticate, requirePermission('notifications:write', 'Notification Centre'), (_req, res) => {
    let updated = 0;
    for (const item of portalStore.notifications) {
      if (!item.read) {
        item.read = true;
        updated += 1;
      }
    }
    res.json({ updated, notifications: portalStore.notifications });
  });

  // 15. Announcements (Push + In-App)
  router.get('/announcements', authenticate, requirePermission('announcements:read', 'Announcements'), (_req, res) => {
    res.json({ announcements: portalStore.announcements });
  });

  router.post('/announcements', authenticate, requirePermission('announcements:publish', 'Announcements'), (req: AuthenticatedRequest, res) => {
    const { title, body, pushNotification, inAppBanner, audience } = req.body || {};
    if (!isNonEmptyString(title, 120) || !isNonEmptyString(body, 1000)) {
      res.status(400).json({ error: 'Announcement title and body are required.' });
      return;
    }
    if (!pushNotification && !inAppBanner) {
      res.status(400).json({ error: 'Select at least one delivery channel (Push Notification or In-App Banner).' });
      return;
    }
    const validAudiences = ['ALL_USERS', 'PLUG_CREATORS', 'GUARDIANS_AND_MINORS_DISCLOSURE', 'STAFF'];
    const safeAudience = validAudiences.includes(audience) ? audience : 'ALL_USERS';

    const entry = {
      id: `ann_${crypto.randomUUID().slice(0, 6)}`,
      title: title.trim(),
      body: body.trim(),
      channels: { pushNotification: Boolean(pushNotification), inAppBanner: Boolean(inAppBanner) },
      audience: safeAudience,
      status: 'PUBLISHED' as const,
      publishedBy: req.admin!.email,
      createdAt: new Date().toISOString(),
      estimatedReach: safeAudience === 'ALL_USERS' ? 142840 : safeAudience === 'PLUG_CREATORS' ? 4120 : 18500,
    };
    portalStore.announcements.unshift(entry);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'ANNOUNCEMENT_PUBLISHED',
      module: 'Announcements',
      targetId: entry.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Published "${entry.title}" (Push: ${entry.channels.pushNotification}, In-App: ${entry.channels.inAppBanner}).`,
    });
    res.status(201).json({ announcement: entry });
  });

  router.delete('/announcements/:id', authenticate, requirePermission('announcements:publish', 'Announcements'), (req: AuthenticatedRequest, res) => {
    const idx = portalStore.announcements.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    const [removed] = portalStore.announcements.splice(idx, 1);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'ANNOUNCEMENT_DELETED',
      module: 'Announcements',
      targetId: removed.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Removed announcement "${removed.title}".`,
    });
    res.json({ deletedId: removed.id });
  });

  // 16. Customer Support
  router.get('/support', authenticate, requirePermission('support:read', 'Customer Support'), (_req, res) => {
    res.json({ tickets: portalStore.supportTickets });
  });

  router.post('/support/:id/update', authenticate, requirePermission('support:write', 'Customer Support'), (req: AuthenticatedRequest, res) => {
    const ticket = portalStore.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const { status, reply } = req.body || {};
    if (['OPEN', 'IN_PROGRESS', 'AWAITING_USER', 'RESOLVED'].includes(status)) {
      ticket.status = status;
    }
    if (isNonEmptyString(reply, 500)) {
      ticket.lastReply = reply.trim();
    }
    ticket.updatedAt = new Date().toISOString();
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'SUPPORT_TICKET_UPDATED',
      module: 'Customer Support',
      targetId: ticket.ticketNumber,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Updated ticket ${ticket.ticketNumber} to ${ticket.status}.`,
    });
    res.json({ ticket });
  });

  // 17. System Health & Live Infrastructure Connector Probes
  router.get('/system-health', authenticate, requirePermission('system_health:read', 'System Health'), (_req, res) => {
    const upstreamConfigured = Boolean(portalStore.settings.upstreamApiBaseUrl);
    const activeFirebaseProject = (
      process.env.FIREBASE_PROJECT_ID ||
      portalStore.settings.firebaseProjectId ||
      firebaseConfig.projectId ||
      ''
    ).trim();
    const firebaseConfigured = Boolean(activeFirebaseProject);
    const supabaseCfg = getSupabaseServerConfig(portalStore.settings.supabaseUrl);
    res.json({
      previewMode: !upstreamConfigured,
      portalServerUptimeSeconds: Math.floor(process.uptime()),
      infrastructureConnectors: [
        {
          name: 'KONVA Core API (Node.js / NestJS)',
          key: 'nestjs_core',
          configured: upstreamConfigured,
          endpointHint: upstreamConfigured ? portalStore.settings.upstreamApiBaseUrl : 'Not configured (Development Preview)',
          status: upstreamConfigured ? 'CONFIGURED' : 'PREVIEW_SANDBOX',
        },
        {
          name: 'Firebase Cloud Firestore',
          key: 'firestore',
          configured: firebaseConfigured,
          endpointHint: activeFirebaseProject
            ? `projects/${activeFirebaseProject}/databases/${firebaseConfig.firestoreDatabaseId || '(default)'}`
            : 'Routed via NestJS Backend (Not configured)',
          status: firebaseConfigured ? 'CONFIGURED' : 'PREVIEW_SANDBOX',
        },
        {
          name: 'Firebase Authentication',
          key: 'firebase_auth',
          configured: firebaseConfigured,
          endpointHint: activeFirebaseProject
            ? `Project ${activeFirebaseProject} · Google Sign-In + Server Boundary`
            : 'Server-side token verification boundary',
          status: firebaseConfigured ? 'CONFIGURED' : 'PREVIEW_SANDBOX',
        },
        {
          name: 'Supabase Storage (Media & Releases)',
          key: 'supabase_storage',
          configured: supabaseCfg.configured || Boolean(portalStore.settings.supabaseUrl),
          endpointHint:
            supabaseCfg.url ||
            portalStore.settings.supabaseUrl ||
            'Signed media URLs via NestJS (Not configured)',
          status: supabaseCfg.configured ? 'CONFIGURED' : 'PREVIEW_SANDBOX',
        },
      ],
    });
  });

  router.post('/system-health/probe', authenticate, requirePermission('system_health:read', 'System Health'), async (req: AuthenticatedRequest, res) => {
    const diagnostics = await probeInfrastructureConnectors({
      upstreamApiBaseUrl: portalStore.settings.upstreamApiBaseUrl,
      firebaseProjectId: portalStore.settings.firebaseProjectId,
      supabaseUrl: portalStore.settings.supabaseUrl,
      releaseBucket: getReleaseBucketName(),
    });

    // Optionally verify upstream sync endpoint when NestJS base URL is live
    let upstreamBridgeSummary: unknown = null;
    if (portalStore.settings.upstreamApiBaseUrl) {
      const upstreamRes = await callUpstreamKonvaApi(
        portalStore.settings.upstreamApiBaseUrl,
        '/health',
        {
          actorEmail: req.admin!.email,
          actorRole: req.admin!.role,
        }
      );
      upstreamBridgeSummary = upstreamRes.ok ? upstreamRes.data : { error: upstreamRes.error };
    }

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'SYSTEM_HEALTH_LIVE_PROBE',
      module: 'System Health',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Executed live connector probe across ${diagnostics.length} infrastructure services.`,
    });

    res.json({
      probedAt: new Date().toISOString(),
      portalServerUptimeSeconds: Math.floor(process.uptime()),
      infrastructureConnectors: diagnostics,
      upstreamBridgeSummary,
    });
  });

  // 18. Privacy and Compliance
  router.get('/privacy', authenticate, requirePermission('privacy:read', 'Privacy and Compliance'), (_req, res) => {
    res.json({ rules: portalStore.privacyRules });
  });

  router.post('/privacy/:id', authenticate, requirePermission('privacy:write', 'Privacy and Compliance'), (req: AuthenticatedRequest, res) => {
    const rule = portalStore.privacyRules.find((r) => r.id === req.params.id);
    if (!rule) {
      res.status(404).json({ error: 'Privacy rule not found.' });
      return;
    }
    const { retentionWindowDays, softDeleteGraceDays } = req.body || {};
    if (typeof retentionWindowDays === 'number' && retentionWindowDays >= 1 && retentionWindowDays <= 3650) {
      rule.retentionWindowDays = Math.floor(retentionWindowDays);
    }
    if (typeof softDeleteGraceDays === 'number' && softDeleteGraceDays >= 0 && softDeleteGraceDays <= 365) {
      rule.softDeleteGraceDays = Math.floor(softDeleteGraceDays);
    }
    rule.lastReviewedAt = new Date().toISOString();
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PRIVACY_RULE_UPDATED',
      module: 'Privacy and Compliance',
      targetId: rule.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Updated retention policy for "${rule.domain}" (${rule.retentionWindowDays}d retention).`,
    });
    res.json({ rule });
  });

  router.get('/privacy/export/:userId', authenticate, requirePermission('privacy:read', 'Privacy and Compliance'), (req: AuthenticatedRequest, res) => {
    const user = portalStore.users.find((u) => u.id === req.params.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const exportPackage = {
      generatedAt: new Date().toISOString(),
      generatedBy: req.admin!.email,
      subject: user,
      hidiePostCount: portalStore.hidiePosts.filter((h) => h.senderHandle === user.handle).length,
      contentItemCount: portalStore.contentItems.filter((c) => c.authorHandle === user.handle).length,
      k10ActiveThreads: user.k10ActiveThreads,
      appliedPolicies: portalStore.privacyRules,
    };

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PRIVACY_DATA_EXPORT_GENERATED',
      module: 'Privacy and Compliance',
      targetId: user.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Generated compliance export package for ${user.handle}.`,
    });

    res.json({ exportPackage });
  });

  // 19. Feature Control Centre
  router.get('/features', authenticate, requirePermission('features:read', 'Feature Control Centre'), (_req, res) => {
    res.json({ flags: portalStore.featureFlags });
  });

  router.post('/features/:id/toggle', authenticate, requirePermission('features:write', 'Feature Control Centre'), (req: AuthenticatedRequest, res) => {
    const flag = portalStore.featureFlags.find((f) => f.id === req.params.id);
    if (!flag) {
      res.status(404).json({ error: 'Feature flag not found.' });
      return;
    }
    const { enabled, rolloutPercentage } = req.body || {};
    if (typeof enabled === 'boolean') {
      flag.enabled = enabled;
    } else {
      flag.enabled = !flag.enabled;
    }
    if (typeof rolloutPercentage === 'number' && rolloutPercentage >= 0 && rolloutPercentage <= 100) {
      flag.rolloutPercentage = Math.floor(rolloutPercentage);
    }
    flag.updatedBy = req.admin!.email;
    flag.updatedAt = new Date().toISOString();
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'FEATURE_FLAG_UPDATED',
      module: 'Feature Control Centre',
      targetId: flag.key,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Set ${flag.key} enabled=${flag.enabled} (${flag.rolloutPercentage}% rollout).`,
    });
    res.json({ flag });
  });

  // 20. App Release Management
  router.get('/releases', authenticate, requirePermission('releases:read', 'App Release Management'), (_req, res) => {
    const supabaseCfg = getSupabaseServerConfig(portalStore.settings.supabaseUrl);
    const totalDownloads = portalStore.releases.reduce((acc, r) => acc + r.totalDownloads, 0);
    const successfulDownloads = portalStore.releases.reduce((acc, r) => acc + r.successfulDownloads, 0);
    const failedDownloads = portalStore.releases.reduce((acc, r) => acc + r.failedDownloads, 0);

    res.json({
      releases: portalStore.releases,
      supabaseConfigured: supabaseCfg.configured,
      bucketName: getReleaseBucketName(),
      expectedPackageId: getExpectedAndroidPackageId(),
      analyticsSummary: {
        totalDownloads,
        successfulDownloads,
        failedDownloads,
      },
    });
  });

  router.post(
    '/releases/upload',
    authenticate,
    requirePermission('releases:write', 'App Release Management'),
    async (req: AuthenticatedRequest, res) => {
      const {
        fileName,
        apkBase64,
        packageId,
        versionName,
        versionCode,
        minAndroidVersion,
        releaseNotes,
        channel,
        signingCertSha256,
        isDebugBuild,
        publishImmediately,
      } = req.body || {};

      if (
        !isNonEmptyString(fileName, 120) ||
        !isNonEmptyString(apkBase64, 78_000_000) ||
        !isNonEmptyString(versionName, 40) ||
        !isNonEmptyString(releaseNotes, 1000) ||
        !isNonEmptyString(signingCertSha256, 140)
      ) {
        res.status(400).json({
          error: 'APK file, version name, version code, release notes, and signing certificate fingerprint are required.',
        });
        return;
      }

      const parsedVersionCode = Number(versionCode);
      const safeChannel = channel === 'BETA' || channel === 'ARCHIVE' ? channel : 'STABLE';
      const safePackageId = isNonEmptyString(packageId, 120)
        ? packageId.trim()
        : getExpectedAndroidPackageId();
      const safeMinAndroid = isNonEmptyString(minAndroidVersion, 60)
        ? minAndroidVersion.trim()
        : 'Android 8.0 (API 26)';

      let buffer: Buffer;
      try {
        const cleanBase64 = apkBase64.includes(',') ? apkBase64.split(',').pop() || '' : apkBase64;
        buffer = Buffer.from(cleanBase64, 'base64');
      } catch {
        res.status(400).json({ error: 'Invalid base64 APK payload.' });
        return;
      }

      const validation = validateSignedApkRelease({
        fileName: fileName.trim(),
        buffer,
        packageId: safePackageId,
        versionName: versionName.trim(),
        versionCode: parsedVersionCode,
        signingCertSha256: signingCertSha256.trim(),
        isDebugBuild: Boolean(isDebugBuild),
        existingReleases: portalStore.releases,
      });

      if (!validation.valid) {
        portalStore.appendAudit({
          actorId: req.admin!.id,
          actorEmail: req.admin!.email,
          actorRole: req.admin!.role,
          action: 'APP_RELEASE_VALIDATION_REJECTED',
          module: 'App Release Management',
          targetId: `${versionName}:${parsedVersionCode}`,
          outcome: 'DENIED',
          ipAddress: getClientIp(req),
          details: validation.errors.join(' '),
        });
        res.status(400).json({ error: validation.errors[0], validationErrors: validation.errors });
        return;
      }

      const storagePath = buildStoragePath(safeChannel, versionName.trim());
      const bucket = getReleaseBucketName();
      const supabaseCfg = getSupabaseServerConfig(portalStore.settings.supabaseUrl);

      if (supabaseCfg.configured) {
        const uploaded = await uploadApkToSupabaseStorage(
          storagePath,
          buffer,
          portalStore.settings.supabaseUrl
        );
        if (!uploaded.uploaded) {
          res.status(502).json({ error: uploaded.error || 'Failed to upload signed APK to Supabase Storage.' });
          return;
        }
      }

      const releaseId = `rel_${crypto.randomUUID().slice(0, 8)}`;
      if (!supabaseCfg.configured) {
        storePreviewApkBinary(releaseId, buffer);
      }

      const shouldActivate = Boolean(publishImmediately);
      if (shouldActivate && safeChannel === 'STABLE') {
        for (const existing of portalStore.releases) {
          if (existing.platform === 'ANDROID' && existing.channel === 'STABLE' && existing.status === 'ACTIVE') {
            existing.status = 'ARCHIVED';
          }
        }
      }

      const created: AppRelease = {
        id: releaseId,
        platform: 'ANDROID',
        versionName: versionName.trim(),
        versionCode: parsedVersionCode,
        channel: safeChannel,
        rolloutPercent: shouldActivate ? 100 : 0,
        status: shouldActivate ? 'ACTIVE' : 'UNPUBLISHED',
        releaseNotes: releaseNotes.trim(),
        publishedAt: new Date().toISOString(),
        packageId: safePackageId,
        minAndroidVersion: safeMinAndroid,
        fileName: `konva-${versionName.trim().replace(/[^0-9A-Za-z._-]/g, '-')}.apk`,
        fileSizeBytes: validation.fileSizeBytes,
        sha256: validation.sha256,
        signingCertSha256: validation.normalizedCertSha256,
        signatureVerified: true,
        isDebugBuild: false,
        storageBucket: bucket,
        storagePath,
        downloadReady: true,
        totalDownloads: 0,
        successfulDownloads: 0,
        failedDownloads: 0,
        downloadsByDate: {},
      };

      portalStore.releases.unshift(created);
      portalStore.appendAudit({
        actorId: req.admin!.id,
        actorEmail: req.admin!.email,
        actorRole: req.admin!.role,
        action: shouldActivate ? 'APP_RELEASE_UPLOADED_AND_PUBLISHED' : 'APP_RELEASE_UPLOADED_STAGED',
        module: 'App Release Management',
        targetId: `${created.versionName} (${created.versionCode})`,
        outcome: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `Validated signed APK (${created.sha256.slice(0, 12)}...) to ${bucket}/${storagePath}.`,
      });

      res.status(201).json({
        release: created,
        storageTarget: supabaseCfg.configured ? 'SUPABASE_STORAGE' : 'PORTAL_PREVIEW_BUFFER',
      });
    }
  );

  router.post('/releases/:id/status', authenticate, requirePermission('releases:write', 'App Release Management'), (req: AuthenticatedRequest, res) => {
    const release = portalStore.releases.find((r) => r.id === req.params.id);
    if (!release) {
      res.status(404).json({ error: 'Release entry not found.' });
      return;
    }
    const { status, rolloutPercent, channel } = req.body || {};

    if (status === 'ACTIVE') {
      const supabaseCfg = getSupabaseServerConfig(portalStore.settings.supabaseUrl);
      if (!release.signatureVerified || release.isDebugBuild || (!release.downloadReady && !supabaseCfg.configured)) {
        res.status(400).json({
          error:
            'Only a validated, release-signed APK backed by Supabase Storage or an uploaded package can be published.',
        });
        return;
      }
      if (release.channel === 'STABLE') {
        for (const existing of portalStore.releases) {
          if (
            existing.id !== release.id &&
            existing.platform === 'ANDROID' &&
            existing.channel === 'STABLE' &&
            existing.status === 'ACTIVE'
          ) {
            existing.status = 'ARCHIVED';
          }
        }
      }
      release.status = 'ACTIVE';
      release.publishedAt = new Date().toISOString();
      if (release.rolloutPercent === 0) release.rolloutPercent = 100;
    } else if (status === 'UNPUBLISHED' || status === 'ARCHIVED') {
      release.status = status;
    }

    if (channel === 'STABLE' || channel === 'BETA' || channel === 'ARCHIVE') {
      release.channel = channel;
    }

    if (typeof rolloutPercent === 'number' && rolloutPercent >= 0 && rolloutPercent <= 100) {
      release.rolloutPercent = Math.floor(rolloutPercent);
    }

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'APP_RELEASE_UPDATED',
      module: 'App Release Management',
      targetId: `${release.platform}:${release.versionName}`,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Updated ${release.platform} ${release.versionName} (${release.channel}) to ${release.status} (${release.rolloutPercent}%).`,
    });
    res.json({ release });
  });

  router.delete('/releases/:id', authenticate, requirePermission('releases:write', 'App Release Management'), (req: AuthenticatedRequest, res) => {
    const idx = portalStore.releases.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Release entry not found.' });
      return;
    }
    const release = portalStore.releases[idx];
    if (release.status === 'ACTIVE') {
      res.status(409).json({ error: 'Unpublish or archive an ACTIVE release before removing it.' });
      return;
    }
    portalStore.releases.splice(idx, 1);
    deletePreviewApkBinary(release.id);
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'APP_RELEASE_DELETED',
      module: 'App Release Management',
      targetId: `${release.versionName} (${release.versionCode})`,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Deleted ${release.status} release entry ${release.versionName} (${release.versionCode}).`,
    });
    res.json({ deletedId: release.id });
  });

  // 21. Audit Logs & Compliance Export
  router.get('/audit-logs', authenticate, requirePermission('audit:read', 'Audit Logs'), (_req, res) => {
    res.json({ logs: portalStore.auditLogs });
  });

  router.get('/audit-logs/export', authenticate, requirePermission('audit:read', 'Audit Logs'), (req: AuthenticatedRequest, res) => {
    const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'json';
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'AUDIT_LOGS_EXPORTED',
      module: 'Audit Logs',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Exported ${portalStore.auditLogs.length} audit log records (${format.toUpperCase()}).`,
    });

    if (format === 'csv') {
      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
      const header = ['id', 'timestamp', 'actorEmail', 'actorRole', 'action', 'module', 'outcome', 'ipAddress', 'details'].join(',');
      const lines = portalStore.auditLogs.map((l) =>
        [
          escapeCsv(l.id),
          escapeCsv(l.timestamp),
          escapeCsv(l.actorEmail),
          escapeCsv(l.actorRole),
          escapeCsv(l.action),
          escapeCsv(l.module),
          escapeCsv(l.outcome),
          escapeCsv(l.ipAddress),
          escapeCsv(l.details),
        ].join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="konva-audit-logs.csv"');
      res.send([header, ...lines].join('\n'));
      return;
    }

    res.json({ exportedAt: new Date().toISOString(), count: portalStore.auditLogs.length, logs: portalStore.auditLogs });
  });

  // 22. Administrator Management
  router.get('/admins', authenticate, requirePermission('admins:read', 'Administrator Management'), (_req, res) => {
    const admins = portalStore.admins.map((a) => portalStore.toSafeAdmin(a));
    const envAdmin = getEnvSuperAdminRecord();
    if (envAdmin) {
      admins.unshift(portalStore.toSafeAdmin(envAdmin));
    }
    res.json({
      admins,
      roles: portalStore.getRolePreviewSummary(),
      sessions: portalStore.sessions,
    });
  });

  router.post('/admins', authenticate, requirePermission('admins:write', 'Administrator Management'), (req: AuthenticatedRequest, res) => {
    const { name, email, role, password } = req.body || {};
    if (!isNonEmptyString(name, 80) || !isNonEmptyString(email, 120) || !isNonEmptyString(password, 128)) {
      res.status(400).json({ error: 'Name, email, role, and initial password (min 10 chars) are required.' });
      return;
    }
    if (!VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Invalid administrator role.' });
      return;
    }
    if (password.length < 10) {
      res.status(400).json({ error: 'Administrator password must be at least 10 characters.' });
      return;
    }
    const normalized = email.trim().toLowerCase();
    if (findAdminByEmail(normalized)) {
      res.status(409).json({ error: 'An administrator with that email already exists.' });
      return;
    }
    const { hash, salt } = hashPassword(password);
    const created: AdminRecord = {
      id: `adm_${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      email: normalized,
      role,
      status: 'ACTIVE',
      passwordHash: hash,
      passwordSalt: salt,
      totpSecret: generateTotpSecret(),
      twoFactorEnabled: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };
    portalStore.admins.push(created);

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'ADMIN_ACCOUNT_CREATED',
      module: 'Administrator Management',
      targetId: created.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Provisioned ${created.role} account for ${created.email} with 2FA enabled.`,
    });

    res.status(201).json({
      admin: portalStore.toSafeAdmin(created),
      totpSecretPreview: isDev2faPreviewEnabled() ? created.totpSecret : undefined,
    });
  });

  router.patch('/admins/:id/role', authenticate, requirePermission('admins:write', 'Administrator Management'), (req: AuthenticatedRequest, res) => {
    const admin = portalStore.admins.find((a) => a.id === req.params.id);
    if (!admin) {
      res.status(404).json({ error: 'Administrator not found.' });
      return;
    }
    const { role, status } = req.body || {};
    if (role && VALID_ROLES.includes(role)) {
      admin.role = role;
    }
    if (status === 'ACTIVE' || status === 'SUSPENDED') {
      admin.status = status;
      if (status === 'SUSPENDED') {
        for (const s of portalStore.sessions) {
          if (s.adminId === admin.id && !s.revoked) {
            s.revoked = true;
            s.revokedAt = new Date().toISOString();
            s.revokedBy = req.admin?.email;
          }
        }
      }
    }
    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'ADMIN_ROLE_OR_STATUS_UPDATED',
      module: 'Administrator Management',
      targetId: admin.id,
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: `Updated ${admin.email} -> role=${admin.role}, status=${admin.status}.`,
    });
    res.json({ admin: portalStore.toSafeAdmin(admin) });
  });

  // 23. Platform Settings
  router.get('/settings', authenticate, requirePermission('settings:read', 'Platform Settings'), (_req, res) => {
    res.json({ settings: portalStore.settings });
  });

  router.patch('/settings', authenticate, requirePermission('settings:write', 'Platform Settings'), (req: AuthenticatedRequest, res) => {
    const {
      sessionTimeoutMinutes,
      authRateLimitPer15Min,
      softDeleteRecoveryDays,
      upstreamApiBaseUrl,
      firebaseProjectId,
      supabaseUrl,
    } = req.body || {};

    if (typeof sessionTimeoutMinutes === 'number' && sessionTimeoutMinutes >= 15 && sessionTimeoutMinutes <= 1440) {
      portalStore.settings.sessionTimeoutMinutes = Math.floor(sessionTimeoutMinutes);
    }
    if (typeof authRateLimitPer15Min === 'number' && authRateLimitPer15Min >= 5 && authRateLimitPer15Min <= 100) {
      portalStore.settings.authRateLimitPer15Min = Math.floor(authRateLimitPer15Min);
    }
    if (typeof softDeleteRecoveryDays === 'number' && softDeleteRecoveryDays >= 7 && softDeleteGraceValid(softDeleteRecoveryDays)) {
      portalStore.settings.softDeleteRecoveryDays = Math.floor(softDeleteRecoveryDays);
    }
    if (typeof upstreamApiBaseUrl === 'string') {
      const checked = validateExternalServiceUrl(upstreamApiBaseUrl);
      if (!checked.valid) {
        res.status(400).json({ error: `Invalid KONVA Upstream API URL: ${checked.error}` });
        return;
      }
      portalStore.settings.upstreamApiBaseUrl = checked.normalized;
    }
    if (typeof firebaseProjectId === 'string') {
      portalStore.settings.firebaseProjectId = firebaseProjectId.trim().slice(0, 100);
    }
    if (typeof supabaseUrl === 'string') {
      const checked = validateExternalServiceUrl(supabaseUrl);
      if (!checked.valid) {
        res.status(400).json({ error: `Invalid Supabase URL: ${checked.error}` });
        return;
      }
      portalStore.settings.supabaseUrl = checked.normalized;
    }

    portalStore.appendAudit({
      actorId: req.admin!.id,
      actorEmail: req.admin!.email,
      actorRole: req.admin!.role,
      action: 'PLATFORM_SETTINGS_UPDATED',
      module: 'Platform Settings',
      outcome: 'SUCCESS',
      ipAddress: getClientIp(req),
      details: 'Updated KONVA Admin Portal security & infrastructure connector settings.',
    });

    res.json({ settings: portalStore.settings });
  });

  return router;
}

function softDeleteGraceValid(days: number): boolean {
  return Number.isFinite(days) && days <= 365;
}
