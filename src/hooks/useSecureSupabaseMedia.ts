import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { useAuth } from '../contexts/AuthContext.tsx';
import { auth, verifyFirebaseUserActiveStatus } from '../lib/firebase.ts';
import { apiRequest } from '../services/api.ts';
import type { HidiePost, K10MessageThread, PlatformContentItem, PlatformUser } from '../types/index.ts';

export const SUPABASE_MEDIA_BUCKETS = ['media', 'stories', 'posts', 'plug'] as const;
export type SupabaseMediaBucket = (typeof SUPABASE_MEDIA_BUCKETS)[number];

export type MediaAuthFailureCode =
  | 'AUTH_REQUIRED'
  | 'FIREBASE_AUTH_REQUIRED'
  | 'FIREBASE_EMAIL_UNVERIFIED'
  | 'ACCOUNT_INACTIVE'
  | 'SESSION_EXPIRED'
  | 'PERMISSION_DENIED'
  | 'SUPER_ADMIN_ONLY'
  | 'PARENTAL_CASE_INACTIVE'
  | 'PLUG_AGE_GATE_REQUIRED'
  | 'K10_EXPIRED_PURGED'
  | 'HIDIE_UNREGISTERED_LOCK'
  | 'HIDIE_WHATSAPP_CONSENT_MISSING'
  | 'SOFT_DELETE_ISOLATION'
  | 'REMOVED_CONTENT_RESTRICTED'
  | 'INVALID_BUCKET'
  | 'UNSAFE_OBJECT_PATH'
  | 'REQUEST_FAILED';

export interface MediaPrivacyContext {
  contentItem?: Pick<PlatformContentItem, 'id' | 'visibility' | 'authorHandle' | 'storageProvider'>;
  authorAccount?: Pick<PlatformUser, 'accountStatus' | 'handle'>;
  k10Thread?: Pick<K10MessageThread, 'id' | 'expiresAt' | 'status'>;
  hidiePost?: Pick<
    HidiePost,
    'id' | 'deliveryChannel' | 'whatsappConsentConfirmed' | 'recipientRegistered' | 'status'
  >;
  parentalInvestigation?: {
    id: string;
    status: 'ACTIVE_REVIEW' | 'CLOSED_ARCHIVED';
  };
  /** Required to be explicitly true when retrieving 18+ Plug creator media. */
  plugAgeConfirmed?: boolean;
  /** True when retrieval would expose KONVA post comments/media to a HIDIE recipient. */
  recipientAccessRequested?: boolean;
  /** Optional Firebase user verification requirement in addition to Admin Portal auth. */
  requireFirebaseVerifiedUser?: boolean;
}

export interface SecureMediaRequest {
  bucket: SupabaseMediaBucket;
  objectPath: string;
  expiresInSeconds?: number;
  context?: MediaPrivacyContext;
}

export interface MediaAuthorizationCheckResult {
  authorized: boolean;
  code?: MediaAuthFailureCode;
  reason?: string;
  normalizedPath?: string;
}

export interface SignedMediaEntry {
  signedUrl: string;
  bucket: SupabaseMediaBucket;
  objectPath: string;
  expiresInSeconds: number;
  expiresAt: string;
  issuedAt: string;
}

interface SignedUrlApiResponse {
  signedUrl: string;
  bucket: SupabaseMediaBucket;
  objectPath?: string;
  expiresInSeconds: number;
  expiresAt?: string;
}

const DEFAULT_SIGNED_URL_TTL_SECONDS = 120;
const MIN_TTL_SECONDS = 30;
const MAX_TTL_SECONDS = 900;
const CACHE_SAFETY_BUFFER_MS = 15_000;

export function sanitizeSupabaseMediaPath(rawPath: string): {
  valid: boolean;
  normalizedPath: string;
} {
  const trimmed = rawPath.trim();
  if (
    !trimmed ||
    trimmed.length > 300 ||
    trimmed.startsWith('/') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0') ||
    trimmed.includes('?') ||
    trimmed.includes('#') ||
    trimmed.includes('://')
  ) {
    return { valid: false, normalizedPath: '' };
  }

  const segments = trimmed
    .split('/')
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (
    segments.length === 0 ||
    segments.some((segment) => {
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        return true;
      }
      return (
        segment === '.' ||
        segment === '..' ||
        decoded === '.' ||
        decoded === '..' ||
        decoded.includes('/') ||
        decoded.includes('\\') ||
        decoded.includes('\0')
      );
    })
  ) {
    return { valid: false, normalizedPath: '' };
  }

  return { valid: true, normalizedPath: segments.join('/') };
}

function clampTtlSeconds(ttl?: number): number {
  if (typeof ttl !== 'number' || !Number.isFinite(ttl)) {
    return DEFAULT_SIGNED_URL_TTL_SECONDS;
  }
  return Math.min(MAX_TTL_SECONDS, Math.max(MIN_TTL_SECONDS, Math.floor(ttl)));
}

function cacheKeyFor(bucket: SupabaseMediaBucket, normalizedPath: string): string {
  return `${bucket}:${normalizedPath}`;
}

export function useSecureSupabaseMedia() {
  const { admin, isAuthenticated, isSuperAdmin, hasPermission, sessionExpiresAt } = useAuth();
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [signedEntries, setSignedEntries] = useState<Record<string, SignedMediaEntry>>({});
  const [loadingKeys, setLoadingKeys] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<{ code: MediaAuthFailureCode; message: string } | null>(null);

  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const signedEntriesRef = useRef<Record<string, SignedMediaEntry>>({});
  signedEntriesRef.current = signedEntries;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setFirebaseUser(nextUser);
    });
    return () => unsubscribe();
  }, []);

  const clearCache = useCallback(() => {
    for (const controller of abortControllersRef.current.values()) {
      controller.abort();
    }
    abortControllersRef.current.clear();
    setSignedEntries({});
    setLoadingKeys({});
    setError(null);
  }, []);

  // Automatically purge cached signed URLs if the authenticated session ends or changes
  useEffect(() => {
    if (!isAuthenticated) {
      clearCache();
    }
  }, [isAuthenticated, admin?.id, clearCache]);

  // Abort any in-flight signing requests on unmount
  useEffect(() => {
    const controllers = abortControllersRef.current;
    return () => {
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
    };
  }, []);

  const checkAuthorization = useCallback(
    async (request: SecureMediaRequest): Promise<MediaAuthorizationCheckResult> => {
      // 1. Validate bucket and storage object path before any auth/network work
      if (!SUPABASE_MEDIA_BUCKETS.includes(request.bucket)) {
        return {
          authorized: false,
          code: 'INVALID_BUCKET',
          reason: `Bucket "${request.bucket}" is not in the authorized KONVA Supabase buckets.`,
        };
      }

      const pathCheck = sanitizeSupabaseMediaPath(request.objectPath);
      if (!pathCheck.valid) {
        return {
          authorized: false,
          code: 'UNSAFE_OBJECT_PATH',
          reason: 'Storage object path failed path-confinement validation.',
        };
      }

      // 2. Verify active authenticated session & expiration
      if (!isAuthenticated || !admin) {
        return {
          authorized: false,
          code: 'AUTH_REQUIRED',
          reason: 'Sign in with an authorized account before retrieving signed media URLs.',
        };
      }

      if (admin.status !== 'ACTIVE') {
        return {
          authorized: false,
          code: 'ACCOUNT_INACTIVE',
          reason: 'Your administrator account is suspended or inactive.',
        };
      }

      if (sessionExpiresAt) {
        const expMs = new Date(sessionExpiresAt).getTime();
        if (!Number.isNaN(expMs) && Date.now() >= expMs) {
          return {
            authorized: false,
            code: 'SESSION_EXPIRED',
            reason: 'Your active session has expired. Re-authenticate before accessing media.',
          };
        }
      }

      const ctx = request.context;

      // 3. Optional Firebase user verification against Firestore public profile status
      if (ctx?.requireFirebaseVerifiedUser) {
        const activeFbUser = auth.currentUser || firebaseUser;
        if (!activeFbUser) {
          return {
            authorized: false,
            code: 'FIREBASE_AUTH_REQUIRED',
            reason: 'Firebase user verification is required for this media asset.',
          };
        }
        if (!activeFbUser.emailVerified) {
          return {
            authorized: false,
            code: 'FIREBASE_EMAIL_UNVERIFIED',
            reason: 'A verified email address is required before requesting signed media URLs.',
          };
        }
        const profileStatus = await verifyFirebaseUserActiveStatus(activeFbUser.uid);
        if (!profileStatus.active) {
          return {
            authorized: false,
            code: 'ACCOUNT_INACTIVE',
            reason: 'Firebase user profile is suspended and cannot retrieve media.',
          };
        }
      }

      // 4. Bucket-level RBAC and Plug 18+ age compliance standard
      if (request.bucket === 'plug') {
        if (
          !hasPermission('plug:read') &&
          !hasPermission('content:read') &&
          !hasPermission('ai_safety:read')
        ) {
          return {
            authorized: false,
            code: 'PERMISSION_DENIED',
            reason: 'Current role lacks permission to access Plug creator media.',
          };
        }
        if (ctx?.plugAgeConfirmed !== true) {
          return {
            authorized: false,
            code: 'PLUG_AGE_GATE_REQUIRED',
            reason: 'Plug creator media requires 18+ age-compliance confirmation before retrieval.',
          };
        }
      } else if (ctx?.hidiePost) {
        if (!hasPermission('hidie:read') && !hasPermission('content:read')) {
          return {
            authorized: false,
            code: 'PERMISSION_DENIED',
            reason: 'Current role lacks hidie:read or content:read permission.',
          };
        }
      } else if (ctx?.k10Thread) {
        if (!hasPermission('messaging:read') && !hasPermission('parental_control:access')) {
          return {
            authorized: false,
            code: 'PERMISSION_DENIED',
            reason: 'Current role lacks messaging:read authorization for K10 media.',
          };
        }
      } else if (!hasPermission('content:read')) {
        return {
          authorized: false,
          code: 'PERMISSION_DENIED',
          reason: 'Current role does not hold "content:read" permission.',
        };
      }

      // 5. Parental Control exclusivity (Super Admin only)
      if (ctx?.parentalInvestigation) {
        if (!isSuperAdmin || !hasPermission('parental_control:access')) {
          return {
            authorized: false,
            code: 'SUPER_ADMIN_ONLY',
            reason: 'Parental Control investigation media is strictly restricted to Super Admin only.',
          };
        }
        if (ctx.parentalInvestigation.status !== 'ACTIVE_REVIEW') {
          return {
            authorized: false,
            code: 'PARENTAL_CASE_INACTIVE',
            reason: 'Closed or archived Parental Control cases cannot retrieve new media snapshots.',
          };
        }
      }

      // 6. K10 6-hour auto-disappearance privacy standard
      if (ctx?.k10Thread) {
        const expiredByClock =
          ctx.k10Thread.status === 'ACTIVE_COUNTDOWN' &&
          Date.now() >= new Date(ctx.k10Thread.expiresAt).getTime();

        if (ctx.k10Thread.status === 'EXPIRED_PURGED' || expiredByClock) {
          return {
            authorized: false,
            code: 'K10_EXPIRED_PURGED',
            reason: 'K10 media blocked under the 6-hour auto-disappearance policy.',
          };
        }

        if (
          ctx.k10Thread.status === 'SAFETY_PRESERVED' &&
          !isSuperAdmin &&
          !hasPermission('ai_safety:read')
        ) {
          return {
            authorized: false,
            code: 'SUPER_ADMIN_ONLY',
            reason: 'Safety-preserved K10 media requires Super Admin or AI Safety authorization.',
          };
        }
      }

      // 7. HIDIE unregistered recipient lock & explicit WhatsApp delivery rules
      if (ctx?.hidiePost) {
        if (!ctx.hidiePost.recipientRegistered && ctx.recipientAccessRequested) {
          return {
            authorized: false,
            code: 'HIDIE_UNREGISTERED_LOCK',
            reason: 'Unregistered HIDIE recipients are blocked from viewing KONVA comments and media.',
          };
        }
        if (
          ctx.hidiePost.deliveryChannel === 'WHATSAPP_EXPLICIT' &&
          !ctx.hidiePost.whatsappConsentConfirmed
        ) {
          return {
            authorized: false,
            code: 'HIDIE_WHATSAPP_CONSENT_MISSING',
            reason: 'WhatsApp HIDIE delivery requires explicit sender choice confirmation.',
          };
        }
        if (ctx.hidiePost.status === 'REMOVED' && !hasPermission('hidie:write')) {
          return {
            authorized: false,
            code: 'REMOVED_CONTENT_RESTRICTED',
            reason: 'Removed HIDIE media requires hidie:write moderation permission.',
          };
        }
      }

      // 8. Content removal & 30-day soft-delete recovery isolation
      if (
        ctx?.contentItem?.visibility === 'REMOVED' &&
        !hasPermission('content:write') &&
        !hasPermission('ai_safety:decide')
      ) {
        return {
          authorized: false,
          code: 'REMOVED_CONTENT_RESTRICTED',
          reason: 'Removed content media is restricted to authorized enforcement moderators.',
        };
      }

      if (
        ctx?.authorAccount?.accountStatus === 'DEACTIVATED_SOFT_DELETE' &&
        !hasPermission('privacy:read') &&
        !hasPermission('users:legal_hold')
      ) {
        return {
          authorized: false,
          code: 'SOFT_DELETE_ISOLATION',
          reason: `Account ${ctx.authorAccount.handle} is isolated inside the 30-day soft-delete recovery window.`,
        };
      }

      return {
        authorized: true,
        normalizedPath: pathCheck.normalizedPath,
      };
    },
    [admin, firebaseUser, hasPermission, isAuthenticated, isSuperAdmin, sessionExpiresAt]
  );

  const requestSignedUrl = useCallback(
    async (
      request: SecureMediaRequest,
      options?: { forceRefresh?: boolean }
    ): Promise<SignedMediaEntry | null> => {
      setError(null);
      const authCheck = await checkAuthorization(request);
      if (!authCheck.authorized || !authCheck.normalizedPath) {
        const failure = {
          code: authCheck.code || 'PERMISSION_DENIED',
          message: authCheck.reason || 'Authorization check failed before requesting signed media URL.',
        };
        setError(failure);
        return null;
      }

      const key = cacheKeyFor(request.bucket, authCheck.normalizedPath);
      const existing = signedEntriesRef.current[key];
      if (!options?.forceRefresh && existing) {
        const expiresAtMs = new Date(existing.expiresAt).getTime();
        if (!Number.isNaN(expiresAtMs) && expiresAtMs - Date.now() > CACHE_SAFETY_BUFFER_MS) {
          return existing;
        }
      }

      // Cancel any previous in-flight request for this object
      const prevController = abortControllersRef.current.get(key);
      if (prevController) {
        prevController.abort();
      }
      const controller = new AbortController();
      abortControllersRef.current.set(key, controller);
      setLoadingKeys((prev) => ({ ...prev, [key]: true }));

      try {
        const ttl = clampTtlSeconds(request.expiresInSeconds);
        const ctx = request.context;
        const response = await apiRequest<SignedUrlApiResponse>('/media/signed-url', {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({
            bucket: request.bucket,
            objectPath: authCheck.normalizedPath,
            expiresInSeconds: ttl,
            contentId: ctx?.contentItem?.id,
            k10ThreadId: ctx?.k10Thread?.id,
            hidieId: ctx?.hidiePost?.id,
            parentalInvestigationId: ctx?.parentalInvestigation?.id,
            plugAgeConfirmed: ctx?.plugAgeConfirmed,
            recipientAccessRequested: ctx?.recipientAccessRequested,
          }),
        });

        const resolvedTtl = response.expiresInSeconds || ttl;
        const expiresAt =
          response.expiresAt || new Date(Date.now() + resolvedTtl * 1000).toISOString();

        const entry: SignedMediaEntry = {
          signedUrl: response.signedUrl,
          bucket: response.bucket || request.bucket,
          objectPath: response.objectPath || authCheck.normalizedPath,
          expiresInSeconds: resolvedTtl,
          expiresAt,
          issuedAt: new Date().toISOString(),
        };

        setSignedEntries((prev) => ({ ...prev, [key]: entry }));
        return entry;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return null;
        }
        setError({
          code: 'REQUEST_FAILED',
          message: err instanceof Error ? err.message : 'Unable to retrieve signed Supabase URL.',
        });
        return null;
      } finally {
        abortControllersRef.current.delete(key);
        setLoadingKeys((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }
    },
    [checkAuthorization]
  );

  const revokeCachedUrl = useCallback((bucket: SupabaseMediaBucket, objectPath: string) => {
    const pathCheck = sanitizeSupabaseMediaPath(objectPath);
    if (!pathCheck.valid) return;
    const key = cacheKeyFor(bucket, pathCheck.normalizedPath);
    setSignedEntries((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const getCachedEntry = useCallback(
    (bucket: SupabaseMediaBucket, objectPath: string): SignedMediaEntry | null => {
      const pathCheck = sanitizeSupabaseMediaPath(objectPath);
      if (!pathCheck.valid) return null;
      const entry = signedEntries[cacheKeyFor(bucket, pathCheck.normalizedPath)];
      if (!entry) return null;
      if (new Date(entry.expiresAt).getTime() <= Date.now()) {
        return null;
      }
      return entry;
    },
    [signedEntries]
  );

  const isLoadingPath = useCallback(
    (bucket: SupabaseMediaBucket, objectPath: string): boolean => {
      const pathCheck = sanitizeSupabaseMediaPath(objectPath);
      if (!pathCheck.valid) return false;
      return Boolean(loadingKeys[cacheKeyFor(bucket, pathCheck.normalizedPath)]);
    },
    [loadingKeys]
  );

  return {
    checkAuthorization,
    requestSignedUrl,
    revokeCachedUrl,
    clearCache,
    getCachedEntry,
    isLoadingPath,
    loading: Object.keys(loadingKeys).length > 0,
    error,
    clearError: () => setError(null),
    signedEntries,
  };
}
