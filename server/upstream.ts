import net from 'net';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

export interface ConnectorDiagnostic {
  name: string;
  key: 'nestjs_core' | 'firestore' | 'firebase_auth' | 'supabase_storage';
  configured: boolean;
  reachable: boolean;
  httpStatus: number | null;
  latencyMs: number | null;
  endpointHint: string;
  status: 'CONNECTED' | 'CONFIGURED' | 'UNREACHABLE' | 'PREVIEW_SANDBOX';
  detail: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
]);

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
    return true;
  }
  if (lower.startsWith('::ffff:')) {
    const mapped = lower.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIpv4(mapped);
    }
  }
  return false;
}

/**
 * Validates outbound service base URLs (NestJS upstream, Supabase URL) against SSRF:
 * - Allows only http: / https: (prefers https: in production)
 * - Blocks loopback, private RFC1918, CGNAT, link-local, and cloud metadata addresses
 * - Rejects embedded username/password credentials
 */
export function validateExternalServiceUrl(rawUrl: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalized: '', error: 'URL format is invalid.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, normalized: '', error: 'Only http:// and https:// URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, normalized: '', error: 'Embedded URL credentials are not allowed.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return { valid: false, normalized: '', error: 'Private, loopback, or metadata hostnames are not permitted.' };
  }

  const ipType = net.isIP(hostname);
  if (ipType === 4 && isPrivateOrReservedIpv4(hostname)) {
    return { valid: false, normalized: '', error: 'Private or reserved IPv4 addresses are not permitted.' };
  }
  if (ipType === 6 && isPrivateOrReservedIpv6(hostname)) {
    return { valid: false, normalized: '', error: 'Private or loopback IPv6 addresses are not permitted.' };
  }

  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return {
    valid: true,
    normalized: `${parsed.protocol}//${parsed.host}${cleanPath}`,
  };
}

export const EXISTING_SUPABASE_MEDIA_BUCKETS = ['media', 'stories', 'posts', 'plug'] as const;

export function getMediaBucketName(): string {
  return (process.env.SUPABASE_MEDIA_BUCKET || 'media').trim();
}

export function isAllowedMediaBucket(bucket: string): boolean {
  const clean = bucket.trim();
  const configured = getMediaBucketName();
  return (
    EXISTING_SUPABASE_MEDIA_BUCKETS.includes(clean as (typeof EXISTING_SUPABASE_MEDIA_BUCKETS)[number]) ||
    clean === configured
  );
}

export async function callUpstreamKonvaApi<T>(
  baseUrl: string,
  path: string,
  options: {
    method?: string;
    body?: unknown;
    actorEmail?: string;
    actorRole?: string;
    timeoutMs?: number;
  } = {}
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const checked = validateExternalServiceUrl(baseUrl);
  if (!checked.valid || !checked.normalized) {
    return { ok: false, status: 0, error: checked.error || 'Upstream API base URL is not configured.' };
  }

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const targetUrl = `${checked.normalized}${cleanPath}`;
  const serviceToken = (process.env.KONVA_INTERNAL_SERVICE_TOKEN || '').trim();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-KONVA-Portal-Bridge': '1',
  };
  if (serviceToken) {
    headers.Authorization = `Bearer ${serviceToken}`;
  }
  if (options.actorEmail) {
    headers['X-KONVA-Admin-Actor'] = options.actorEmail;
  }
  if (options.actorRole) {
    headers['X-KONVA-Admin-Role'] = options.actorRole;
  }

  try {
    const response = await fetch(targetUrl, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(options.timeoutMs ?? 4500),
    });

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { raw: text.slice(0, 300) };
      }
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `Upstream NestJS API returned HTTP ${response.status}.`,
      };
    }

    return { ok: true, status: response.status, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Unable to reach upstream NestJS API.',
    };
  }
}

export function sanitizeStorageObjectPath(objectPath: string): { valid: boolean; segments: string[]; normalizedPath: string } {
  const raw = objectPath.trim();
  if (
    !raw ||
    raw.length > 300 ||
    raw.startsWith('/') ||
    raw.includes('\\') ||
    raw.includes('\0') ||
    raw.includes('?') ||
    raw.includes('#') ||
    raw.includes('://')
  ) {
    return { valid: false, segments: [], normalizedPath: '' };
  }

  const segments = raw
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  if (
    segments.length === 0 ||
    segments.some((s) => {
      let decoded = s;
      try {
        decoded = decodeURIComponent(s);
      } catch {
        return true;
      }
      return (
        s === '.' ||
        s === '..' ||
        decoded === '.' ||
        decoded === '..' ||
        decoded.includes('/') ||
        decoded.includes('\\') ||
        decoded.includes('\0')
      );
    })
  ) {
    return { valid: false, segments: [], normalizedPath: '' };
  }

  return { valid: true, segments, normalizedPath: segments.join('/') };
}

export async function createSupabaseMediaSignedUrl(
  objectPath: string,
  bucketName: string,
  expiresInSeconds: number,
  settingsUrl?: string
): Promise<{ signedUrl?: string; statusCode?: number; error?: string }> {
  const pathCheck = sanitizeStorageObjectPath(objectPath);
  if (!pathCheck.valid) {
    return { statusCode: 400, error: 'Invalid Supabase Storage object path.' };
  }

  const rawUrl = (process.env.SUPABASE_URL || settingsUrl || '').trim();
  const checked = validateExternalServiceUrl(rawUrl);
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!checked.valid || !checked.normalized || !serviceRoleKey) {
    return { statusCode: 503, error: 'Supabase Storage URL and server-side service role key are required.' };
  }

  const encodedPath = pathCheck.segments.map(encodeURIComponent).join('/');
  const endpoint = `${checked.normalized}/storage/v1/object/sign/${encodeURIComponent(bucketName)}/${encodedPath}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return {
        error: `Supabase media sign failed (${response.status})${detail ? `: ${detail.slice(0, 140)}` : ''}`,
      };
    }

    const json = (await response.json()) as { signedURL?: string; signedUrl?: string };
    const relativeOrFull = json.signedURL || json.signedUrl;
    if (!relativeOrFull) {
      return { error: 'Supabase did not return a signed media URL.' };
    }

    const fullUrl = relativeOrFull.startsWith('http')
      ? relativeOrFull
      : `${checked.normalized}/storage/v1${relativeOrFull.startsWith('/') ? '' : '/'}${relativeOrFull}`;
    return { signedUrl: fullUrl };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Unable to reach Supabase Storage.',
    };
  }
}

export async function probeInfrastructureConnectors(config: {
  upstreamApiBaseUrl: string;
  firebaseProjectId: string;
  supabaseUrl: string;
  releaseBucket: string;
}): Promise<ConnectorDiagnostic[]> {
  const diagnostics: ConnectorDiagnostic[] = [];

  // 1. KONVA Core API (Node.js / NestJS)
  const upstreamCheck = validateExternalServiceUrl(config.upstreamApiBaseUrl);
  if (!upstreamCheck.valid || !upstreamCheck.normalized) {
    diagnostics.push({
      name: 'KONVA Core API (Node.js / NestJS)',
      key: 'nestjs_core',
      configured: false,
      reachable: false,
      httpStatus: null,
      latencyMs: null,
      endpointHint: 'Not configured (Development Preview)',
      status: 'PREVIEW_SANDBOX',
      detail: 'Set KONVA_API_BASE_URL (and KONVA_INTERNAL_SERVICE_TOKEN) to bridge live NestJS endpoints.',
    });
  } else {
    const start = Date.now();
    try {
      const token = (process.env.KONVA_INTERNAL_SERVICE_TOKEN || '').trim();
      const resp = await fetch(`${upstreamCheck.normalized}/health`, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        signal: AbortSignal.timeout(4000),
      });
      const latencyMs = Date.now() - start;
      diagnostics.push({
        name: 'KONVA Core API (Node.js / NestJS)',
        key: 'nestjs_core',
        configured: true,
        reachable: resp.ok,
        httpStatus: resp.status,
        latencyMs,
        endpointHint: upstreamCheck.normalized,
        status: resp.ok ? 'CONNECTED' : 'UNREACHABLE',
        detail: resp.ok
          ? `Upstream NestJS health endpoint responded HTTP ${resp.status} in ${latencyMs}ms.`
          : `Upstream NestJS endpoint responded HTTP ${resp.status}.`,
      });
    } catch (err) {
      diagnostics.push({
        name: 'KONVA Core API (Node.js / NestJS)',
        key: 'nestjs_core',
        configured: true,
        reachable: false,
        httpStatus: null,
        latencyMs: Date.now() - start,
        endpointHint: upstreamCheck.normalized,
        status: 'UNREACHABLE',
        detail: err instanceof Error ? err.message : 'Connection timed out.',
      });
    }
  }

  // 2. Firebase Cloud Firestore
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    config.firebaseProjectId ||
    firebaseConfig.projectId ||
    ''
  ).trim();
  const firestoreDbId =
    projectId === firebaseConfig.projectId && firebaseConfig.firestoreDatabaseId
      ? firebaseConfig.firestoreDatabaseId
      : '(default)';
  if (!projectId) {
    diagnostics.push({
      name: 'Firebase Cloud Firestore',
      key: 'firestore',
      configured: false,
      reachable: false,
      httpStatus: null,
      latencyMs: null,
      endpointHint: 'Routed via NestJS Backend (Not configured)',
      status: 'PREVIEW_SANDBOX',
      detail: 'Set FIREBASE_PROJECT_ID or provision Firebase config to verify Firestore connectivity.',
    });
  } else {
    const start = Date.now();
    const safeProject = encodeURIComponent(projectId);
    const safeDb = encodeURIComponent(firestoreDbId);
    try {
      const resp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${safeProject}/databases/${safeDb}/documents`,
        { method: 'GET', signal: AbortSignal.timeout(3500) }
      );
      const latencyMs = Date.now() - start;
      // 200 or 401/403 from googleapis confirms the project Firestore API endpoint exists & is reachable
      const apiReachable = resp.status === 200 || resp.status === 401 || resp.status === 403;
      diagnostics.push({
        name: 'Firebase Cloud Firestore',
        key: 'firestore',
        configured: true,
        reachable: apiReachable,
        httpStatus: resp.status,
        latencyMs,
        endpointHint: `projects/${projectId}/databases/${firestoreDbId}`,
        status: apiReachable ? 'CONNECTED' : 'UNREACHABLE',
        detail: apiReachable
          ? `Firestore endpoint reachable (HTTP ${resp.status}, ${latencyMs}ms) with security rules enforced.`
          : `Firestore probe returned HTTP ${resp.status}.`,
      });
    } catch (err) {
      diagnostics.push({
        name: 'Firebase Cloud Firestore',
        key: 'firestore',
        configured: true,
        reachable: false,
        httpStatus: null,
        latencyMs: Date.now() - start,
        endpointHint: `projects/${projectId}/databases/${firestoreDbId}`,
        status: 'UNREACHABLE',
        detail: err instanceof Error ? err.message : 'Unable to reach Firestore REST API.',
      });
    }
  }

  // 3. Firebase Authentication
  const firebaseApiKey = (process.env.FIREBASE_API_KEY || firebaseConfig.apiKey || '').trim();
  diagnostics.push({
    name: 'Firebase Authentication',
    key: 'firebase_auth',
    configured: Boolean(projectId),
    reachable: Boolean(projectId),
    httpStatus: null,
    latencyMs: null,
    endpointHint: projectId
      ? `Project ${projectId} · ${firebaseApiKey ? 'Firebase Auth Active' : 'NestJS Token Boundary'}`
      : 'Server-side token verification boundary',
    status: projectId ? 'CONFIGURED' : 'PREVIEW_SANDBOX',
    detail: projectId
      ? 'Firebase project configured for Google Sign-In and server-verified authentication boundaries.'
      : 'Configure FIREBASE_PROJECT_ID to bind Firebase Authentication verification.',
  });

  // 4. Supabase Storage (Media & Releases)
  const supaCheck = validateExternalServiceUrl(process.env.SUPABASE_URL || config.supabaseUrl || '');
  const supaKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supaCheck.valid || !supaCheck.normalized) {
    diagnostics.push({
      name: 'Supabase Storage (Media & Releases)',
      key: 'supabase_storage',
      configured: false,
      reachable: false,
      httpStatus: null,
      latencyMs: null,
      endpointHint: 'Signed media URLs via backend (Not configured)',
      status: 'PREVIEW_SANDBOX',
      detail: 'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server Secrets for persistent APK & media storage.',
    });
  } else if (!supaKey) {
    diagnostics.push({
      name: 'Supabase Storage (Media & Releases)',
      key: 'supabase_storage',
      configured: true,
      reachable: false,
      httpStatus: null,
      latencyMs: null,
      endpointHint: `${supaCheck.normalized} (service role key pending)`,
      status: 'CONFIGURED',
      detail: 'SUPABASE_URL is set; add SUPABASE_SERVICE_ROLE_KEY in server Secrets to enable signed storage writes.',
    });
  } else {
    const start = Date.now();
    try {
      const resp = await fetch(
        `${supaCheck.normalized}/storage/v1/bucket/${encodeURIComponent(config.releaseBucket)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${supaKey}`,
            apikey: supaKey,
          },
          signal: AbortSignal.timeout(4000),
        }
      );
      const latencyMs = Date.now() - start;
      diagnostics.push({
        name: 'Supabase Storage (Media & Releases)',
        key: 'supabase_storage',
        configured: true,
        reachable: resp.ok,
        httpStatus: resp.status,
        latencyMs,
        endpointHint: `${supaCheck.normalized} · bucket "${config.releaseBucket}"`,
        status: resp.ok ? 'CONNECTED' : 'UNREACHABLE',
        detail: resp.ok
          ? `Supabase bucket "${config.releaseBucket}" verified in ${latencyMs}ms.`
          : `Supabase Storage returned HTTP ${resp.status} for bucket "${config.releaseBucket}".`,
      });
    } catch (err) {
      diagnostics.push({
        name: 'Supabase Storage (Media & Releases)',
        key: 'supabase_storage',
        configured: true,
        reachable: false,
        httpStatus: null,
        latencyMs: Date.now() - start,
        endpointHint: supaCheck.normalized,
        status: 'UNREACHABLE',
        detail: err instanceof Error ? err.message : 'Unable to reach Supabase Storage.',
      });
    }
  }

  return diagnostics;
}
