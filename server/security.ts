import crypto from 'crypto';
import type { AdminRole, Permission } from './types.ts';

// Ephemeral in-memory fallback signing key if KONVA_SESSION_SECRET is not provided in env
const SESSION_SIGNING_SECRET =
  process.env.KONVA_SESSION_SECRET && process.env.KONVA_SESSION_SECRET.length >= 32
    ? process.env.KONVA_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  SUPER_ADMIN: [
    'overview:read',
    'bi:read',
    'users:read',
    'users:write',
    'users:legal_hold',
    'hidie:read',
    'hidie:write',
    'plug:read',
    'plug:write',
    'content:read',
    'content:write',
    'messaging:read',
    'messaging:write',
    'parental_control:access',
    'ai_safety:read',
    'ai_safety:decide',
    'reports:read',
    'reports:resolve',
    'payments:read',
    'payments:write',
    'revenue:read',
    'notifications:read',
    'notifications:write',
    'announcements:read',
    'announcements:publish',
    'support:read',
    'support:write',
    'system_health:read',
    'privacy:read',
    'privacy:write',
    'features:read',
    'features:write',
    'releases:read',
    'releases:write',
    'audit:read',
    'admins:read',
    'admins:write',
    'sessions:manage',
    'settings:read',
    'settings:write',
  ],
  ADMINISTRATOR: [
    'overview:read',
    'bi:read',
    'users:read',
    'users:write',
    'users:legal_hold',
    'hidie:read',
    'hidie:write',
    'plug:read',
    'plug:write',
    'content:read',
    'content:write',
    'messaging:read',
    'messaging:write',
    'ai_safety:read',
    'ai_safety:decide',
    'reports:read',
    'reports:resolve',
    'payments:read',
    'revenue:read',
    'notifications:read',
    'notifications:write',
    'announcements:read',
    'announcements:publish',
    'support:read',
    'support:write',
    'system_health:read',
    'privacy:read',
    'privacy:write',
    'features:read',
    'releases:read',
    'audit:read',
    'admins:read',
    'sessions:manage',
    'settings:read',
  ],
  MODERATOR: [
    'overview:read',
    'users:read',
    'users:write',
    'hidie:read',
    'hidie:write',
    'content:read',
    'content:write',
    'messaging:read',
    'ai_safety:read',
    'ai_safety:decide',
    'reports:read',
    'reports:resolve',
    'notifications:read',
    'notifications:write',
    'audit:read',
  ],
  SUPPORT_AGENT: [
    'overview:read',
    'users:read',
    'users:write',
    'hidie:read',
    'messaging:read',
    'announcements:read',
    'support:read',
    'support:write',
    'notifications:read',
    'notifications:write',
  ],
  FINANCE_MANAGER: [
    'overview:read',
    'bi:read',
    'plug:read',
    'plug:write',
    'payments:read',
    'payments:write',
    'revenue:read',
    'notifications:read',
    'audit:read',
  ],
  CREATOR_MANAGER: [
    'overview:read',
    'plug:read',
    'plug:write',
    'content:read',
    'revenue:read',
    'announcements:read',
    'announcements:publish',
    'notifications:read',
  ],
  ANALYST: [
    'overview:read',
    'bi:read',
    'revenue:read',
    'system_health:read',
    'notifications:read',
    'audit:read',
  ],
};

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  if (!password || !expectedHash || !salt) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function timingSafeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Base32 RFC 4648 encoding/decoding for RFC 6238 TOTP
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(bytesLength = 20): string {
  const bytes = crypto.randomBytes(bytesLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

export function generateTotpCode(secret: string, timestampMs = Date.now(), stepSeconds = 30): string {
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const key = decodeBase32(secret);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const otp = binary % 1_000_000;
  return otp.toString().padStart(6, '0');
}

export function verifyTotpCode(secret: string, code: string, windowSteps = 1): boolean {
  const sanitized = code.trim();
  if (!/^\d{6}$/.test(sanitized)) return false;
  const now = Date.now();
  for (let offset = -windowSteps; offset <= windowSteps; offset++) {
    const candidate = generateTotpCode(secret, now + offset * 30_000);
    if (timingSafeCompareStrings(candidate, sanitized)) {
      return true;
    }
  }
  return false;
}

export interface SignedTokenPayload {
  type: 'session' | '2fa_challenge' | 'apk_download';
  sub: string;
  sid?: string;
  role?: AdminRole;
  exp: number;
}

export function signToken(payload: SignedTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySignedToken(token: string): SignedTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!timingSafeCompareStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export class SlidingRateLimiter {
  private buckets = new Map<string, RateBucket>();

  check(key: string, maxRequests: number, windowMs: number): { allowed: boolean; remaining: number; resetAt: number } {
    const now = Date.now();
    const existing = this.buckets.get(key);
    if (!existing || now > existing.resetAt) {
      const fresh: RateBucket = { count: 1, resetAt: now + windowMs };
      this.buckets.set(key, fresh);
      return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt: fresh.resetAt };
    }
    if (existing.count >= maxRequests) {
      return { allowed: false, remaining: 0, resetAt: existing.resetAt };
    }
    existing.count += 1;
    return { allowed: true, remaining: Math.max(0, maxRequests - existing.count), resetAt: existing.resetAt };
  }
}
