import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { authRouter } from './routes/auth';
import { filesRouter } from './routes/files';
import { handleShareUpload } from './routes/share';
import { storageRouter } from './routes/storage';
import { uploadRouter } from './routes/upload';
import { isAppConfigured } from './utils/config';

export function createApp() {
  const app = express();

  // Trust Render's reverse proxy so req.secure and x-forwarded-* headers are accurate
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers across all responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Render health check endpoint
  app.get('/healthz', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'eliteZ',
      configured: isAppConfigured(),
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  // Prevent caching on private API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    next();
  });

  // Mount multipart share endpoints BEFORE express.json() so Busboy streams raw bodies
  app.post('/share-target', handleShareUpload);
  app.post('/api/share', handleShareUpload);

  // JSON parser for remaining API routes
  app.use('/api', express.json({ limit: '1mb' }));

  // Mount API routes
  app.use('/api/auth', authRouter);
  app.use('/api/files', filesRouter);
  app.use('/api/upload', uploadRouter);
  app.use('/api/storage', storageRouter);

  // Return JSON 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found.',
      },
    });
  });

  // Serve built React frontend static files from dist/
  // At runtime compiled file lives at dist-server/server/app.js -> ../../dist
  const distDir = path.resolve(__dirname, '..', '..', 'dist');

  if (fs.existsSync(distDir)) {
    app.get('/service-worker.js', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
      res.sendFile(path.join(distDir, 'service-worker.js'));
    });

    app.get('/manifest.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/manifest+json');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(path.join(distDir, 'manifest.json'));
    });

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        immutable: true,
        maxAge: '1y',
      })
    );

    app.use(express.static(distDir, { maxAge: '1h', index: false }));

    // SPA fallback for client-side React Router routes
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('*', (_req, res) => {
      res
        .status(503)
        .send('eliteZ frontend bundle not found. Run "npm run build" before starting the server.');
    });
  }

  return app;
}
