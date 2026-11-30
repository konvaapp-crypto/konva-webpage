import crypto from 'crypto';
import type { AppRelease } from './types.ts';
import { validateExternalServiceUrl } from './upstream.ts';

export const DEFAULT_RELEASE_BUCKET = 'konva-releases';
export const DEFAULT_ANDROID_PACKAGE_ID = 'com.prestech.konva';

// In-memory store for admin-uploaded signed APK binaries during local/preview mode
// when Supabase credentials are not configured in server environment variables.
const previewApkBuffers = new Map<string, Buffer>();

export function getExpectedAndroidPackageId(): string {
  return (process.env.KONVA_ANDROID_APP_ID || DEFAULT_ANDROID_PACKAGE_ID).trim();
}

export function getExpectedSigningCertSha256(): string {
  return (process.env.KONVA_SIGNING_CERT_SHA256 || '').trim().toLowerCase();
}

export function getReleaseBucketName(): string {
  return (process.env.SUPABASE_RELEASES_BUCKET || DEFAULT_RELEASE_BUCKET).trim();
}

export function getSupabaseServerConfig(settingsUrl?: string): {
  url: string;
  serviceRoleKey: string;
  bucket: string;
  configured: boolean;
} {
  const checked = validateExternalServiceUrl(process.env.SUPABASE_URL || settingsUrl || '');
  const url = checked.valid ? checked.normalized : '';
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = getReleaseBucketName();
  return {
    url,
    serviceRoleKey,
    bucket,
    configured: Boolean(url && serviceRoleKey),
  };
}

export interface ApkValidationInput {
  fileName: string;
  buffer: Buffer;
  packageId: string;
  versionName: string;
  versionCode: number;
  signingCertSha256: string;
  isDebugBuild: boolean;
  existingReleases: AppRelease[];
}

export interface ApkValidationResult {
  valid: boolean;
  errors: string[];
  sha256: string;
  fileSizeBytes: number;
  normalizedCertSha256: string;
}

/**
 * Validates an uploaded Android APK binary and its release metadata before allowing
 * storage or publication. Rejects debug builds, non-APK files, wrong package IDs,
 * invalid signing identities, and duplicate version codes.
 */
export function validateSignedApkRelease(input: ApkValidationInput): ApkValidationResult {
  const errors: string[] = [];
  const fileNameLower = input.fileName.trim().toLowerCase();

  if (!fileNameLower.endsWith('.apk')) {
    errors.push('Release file must have a .apk extension.');
  }

  if (input.buffer.length < 64) {
    errors.push('APK file is empty or too small to be a valid Android package.');
  } else {
    // Check ZIP/APK local file header signature ("PK\x03\x04")
    const hasZipMagic =
      input.buffer[0] === 0x50 &&
      input.buffer[1] === 0x4b &&
      input.buffer[2] === 0x03 &&
      input.buffer[3] === 0x04;
    if (!hasZipMagic) {
      errors.push('Invalid APK binary structure: missing Android ZIP/APK archive header.');
    } else if (!input.buffer.includes(Buffer.from('AndroidManifest.xml'))) {
      errors.push('Invalid APK package: AndroidManifest.xml entry was not found in the archive.');
    }
  }

  if (input.isDebugBuild || /\bdebug\b/i.test(input.fileName) || /\bdebug\b/i.test(input.versionName)) {
    errors.push('Debug APKs are strictly rejected. Upload a release-signed APK.');
  }

  const expectedPkg = getExpectedAndroidPackageId();
  if (input.packageId.trim() !== expectedPkg) {
    errors.push(`Application ID mismatch. Expected "${expectedPkg}", received "${input.packageId.trim()}".`);
  }

  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(input.versionName.trim())) {
    errors.push('Version name must follow semantic versioning (for example, 2.14.0).');
  }

  if (!Number.isInteger(input.versionCode) || input.versionCode <= 0) {
    errors.push('Version code must be a positive integer.');
  } else if (
    input.existingReleases.some(
      (r) => r.platform === 'ANDROID' && r.versionCode === input.versionCode
    )
  ) {
    errors.push(`Duplicate version code ${input.versionCode}. Each Android release requires a unique version code.`);
  }

  const normalizedCert = input.signingCertSha256.trim().replace(/:/g, '').toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalizedCert)) {
    errors.push('Signing certificate SHA-256 fingerprint must be a valid 64-character hex digest.');
  } else {
    const expectedCert = getExpectedSigningCertSha256().replace(/:/g, '');
    if (expectedCert && expectedCert !== normalizedCert) {
      errors.push('APK signing certificate does not match the established KONVA signing identity.');
    }
  }

  const sha256 = crypto.createHash('sha256').update(input.buffer).digest('hex');

  return {
    valid: errors.length === 0,
    errors,
    sha256,
    fileSizeBytes: input.buffer.length,
    normalizedCertSha256: normalizedCert,
  };
}

export function buildStoragePath(channel: 'STABLE' | 'BETA' | 'ARCHIVE', versionName: string): string {
  const safeVersion = versionName.trim().replace(/[^0-9A-Za-z._-]/g, '-');
  const folder = channel === 'STABLE' ? 'stable' : channel === 'BETA' ? 'beta' : 'archive';
  return `android/${folder}/konva-${safeVersion}.apk`;
}

export async function uploadApkToSupabaseStorage(
  storagePath: string,
  buffer: Buffer,
  settingsUrl?: string
): Promise<{ uploaded: boolean; error?: string }> {
  const cfg = getSupabaseServerConfig(settingsUrl);
  if (!cfg.configured) {
    return { uploaded: false, error: 'Supabase Storage credentials are not configured.' };
  }

  const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${storagePath
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        apikey: cfg.serviceRoleKey,
        'Content-Type': 'application/vnd.android.package-archive',
        'x-upsert': 'false',
      },
      body: new Uint8Array(buffer),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return {
        uploaded: false,
        error: `Supabase Storage upload returned ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ''}`,
      };
    }

    return { uploaded: true };
  } catch (err) {
    return {
      uploaded: false,
      error: err instanceof Error ? err.message : 'Unable to reach Supabase Storage.',
    };
  }
}

export async function createSupabaseSignedUrl(
  storagePath: string,
  expiresInSeconds = 120,
  settingsUrl?: string
): Promise<{ signedUrl?: string; error?: string }> {
  const cfg = getSupabaseServerConfig(settingsUrl);
  if (!cfg.configured) {
    return { error: 'Supabase Storage credentials are not configured.' };
  }

  const endpoint = `${cfg.url}/storage/v1/object/sign/${encodeURIComponent(cfg.bucket)}/${storagePath
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        apikey: cfg.serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return {
        error: `Supabase signed URL request failed (${response.status})${detail ? `: ${detail.slice(0, 140)}` : ''}`,
      };
    }

    const json = (await response.json()) as { signedURL?: string; signedUrl?: string };
    const relativeOrFull = json.signedURL || json.signedUrl;
    if (!relativeOrFull) {
      return { error: 'Supabase did not return a signed URL.' };
    }

    const fullUrl = relativeOrFull.startsWith('http')
      ? relativeOrFull
      : `${cfg.url}/storage/v1${relativeOrFull.startsWith('/') ? '' : '/'}${relativeOrFull}`;
    return { signedUrl: fullUrl };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to request signed download URL from Supabase.',
    };
  }
}

export function storePreviewApkBinary(releaseId: string, buffer: Buffer) {
  previewApkBuffers.set(releaseId, buffer);
}

export function getPreviewApkBinary(releaseId: string): Buffer | undefined {
  return previewApkBuffers.get(releaseId);
}

export function deletePreviewApkBinary(releaseId: string) {
  previewApkBuffers.delete(releaseId);
}
