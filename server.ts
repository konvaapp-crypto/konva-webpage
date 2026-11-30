import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApiRouter } from './server/routes.ts';
import { getExpectedAndroidPackageId, getExpectedSigningCertSha256 } from './server/releases.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function formatSha256ColonDigest(raw: string): string {
  const hex = raw.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
  if (hex.length !== 64) return '';
  return hex.match(/.{1,2}/g)?.join(':') || '';
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', true);
  app.use('/api/releases/upload', express.json({ limit: '80mb' }));
  app.use(express.json({ limit: '1mb' }));

  // Security headers (iframe-compatible for AI Studio preview, no X-Frame-Options)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Android App Links Digital Asset Links (only populated when signing cert SHA-256 is configured)
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const packageName = getExpectedAndroidPackageId();
    const rawCerts = getExpectedSigningCertSha256()
      .split(',')
      .map((item) => formatSha256ColonDigest(item))
      .filter(Boolean);

    if (rawCerts.length === 0) {
      res.status(503).json({
        configured: false,
        packageName,
        message:
          'KONVA_SIGNING_CERT_SHA256 is not set. Configure the established Android signing certificate SHA-256 fingerprint to activate Android App Links.',
      });
      return;
    }

    res.setHeader('Content-Type', 'application/json');
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName,
          sha256_cert_fingerprints: rawCerts,
        },
      },
    ]);
  });

  // Mount protected backend API routes
  app.use('/api', createApiRouter());

  // Unhandled API fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KONVA Admin Portal server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KONVA Admin Portal server:', err);
  process.exit(1);
});
