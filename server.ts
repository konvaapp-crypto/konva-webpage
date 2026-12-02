import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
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

function buildAllowedOriginsSet(): Set<string> {
  const origins = new Set<string>();
  const candidates = [
    process.env.APP_URL,
    process.env.RENDER_EXTERNAL_URL,
    ...(process.env.ALLOWED_ORIGINS || '').split(','),
  ];

  for (const raw of candidates) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore invalid origin values
    }
  }
  return origins;
}

function isOriginAllowed(req: Request, allowedOrigins: Set<string>): string | null {
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') return null;

  if (allowedOrigins.has(origin)) {
    return origin;
  }

  const forwardedHost = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();

  if (forwardedHost) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === forwardedHost && (parsed.protocol === 'https:' || parsed.protocol === 'http:')) {
        return origin;
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';
  const allowedOrigins = buildAllowedOriginsSet();

  app.disable('x-powered-by');
  app.set('trust proxy', true);

  // Strict allowlist CORS (never wildcard * with authenticated endpoints)
  app.use((req, res, next) => {
    const matchedOrigin = isOriginAllowed(req, allowedOrigins);
    if (matchedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', matchedOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization,X-Requested-With'
      );
      res.setHeader('Access-Control-Max-Age', '600');
    }

    if (req.method === 'OPTIONS') {
      if (req.headers.origin && !matchedOrigin) {
        res.status(403).json({ error: 'Origin not permitted by CORS policy.' });
        return;
      }
      res.status(204).end();
      return;
    }

    next();
  });

  // Security headers (iframe-compatible for preview, HSTS enabled in production)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api/releases/upload', express.json({ limit: '80mb' }));
  app.use(express.json({ limit: '1mb' }));

  // Lightweight Render health-check endpoint (returns HTTP 200 without sensitive internals)
  app.get('/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      status: 'ok',
      service: 'konva-web-portal',
      timestamp: new Date().toISOString(),
    });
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
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    if (!fs.existsSync(indexHtmlPath)) {
      throw new Error(
        `Missing production build output at "${indexHtmlPath}". Run "npm run build" before starting in production.`
      );
    }

    // Serve hashed static assets with immutable caching; HTML remains non-immutable
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
        fallthrough: true,
      })
    );
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '1h',
      })
    );

    // Do not serve SPA index.html for missing static files under /assets or explicit asset extensions
    const portalMode = (process.env.PORTAL_MODE || 'all').trim().toLowerCase();
    const adminPortalUrl = (process.env.ADMIN_PORTAL_URL || '').trim();

    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/assets/') ||
        /\.(?:js|mjs|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|json)$/i.test(req.path)
      ) {
        res.status(404).send('Asset not found.');
        return;
      }
      if (portalMode === 'public' && (req.path === '/admin' || req.path.startsWith('/admin/') || req.path === '/login')) {
        if (adminPortalUrl) {
          res.redirect(302, adminPortalUrl);
          return;
        }
        res.status(404).send('Admin Portal is hosted as a separate deployment target.');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  }

  // Centralized Express error handler (malformed JSON & unexpected failures)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const isBodySyntaxError =
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: unknown }).status === 400;

    if (isBodySyntaxError) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }

    console.error('[KONVA Server Error]', err);
    if (!res.headersSent) {
      res.status(500).json({
        error: isProd
          ? 'An internal server error occurred.'
          : err instanceof Error
            ? err.message
            : 'Internal server error',
      });
    }
  });

  const server = httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `KONVA Web & Admin Portal listening on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`
    );
  });

  server.on('error', (err) => {
    console.error('KONVA server listen error:', err);
    process.exit(1);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}. Gracefully shutting down KONVA server...`);

    const forceTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out after 10s; forcing exit.');
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    server.close((closeErr) => {
      if (closeErr) {
        console.error('Error closing HTTP server:', closeErr);
        process.exit(1);
      }
      console.log('KONVA HTTP server closed cleanly.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection in KONVA server:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception in KONVA server:', err);
  process.exit(1);
});

startServer().catch((err) => {
  console.error('Failed to start KONVA Web & Admin Portal server:', err);
  process.exit(1);
});
