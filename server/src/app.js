import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { securityHeaders, corsOptions } from './middleware/security.js';
import { rateLimit } from './middleware/rateLimit.js';
import authRoutes from './routes/auth.js';
import apiRoutes from './routes/api.js';
import helpRoutes, { legacyRouter as legacyHelpRoutes } from './routes/help.js';
import volunteerRoutes from './routes/volunteers.js';
import resourceRoutes from './routes/resources.js';
import postRoutes, { commentsRouter } from './routes/posts.js';
import profileRoutes from './routes/profile.js';
import settingsRoutes from './routes/settings.js';
import aiRoutes from './routes/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Vercel (and most serverless hosts) only allow writes under /tmp.
const isServerless = Boolean(process.env.VERCEL);
export const uploadsDir =
  process.env.UPLOADS_DIR || (isServerless ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads'));

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', isServerless ? 1 : false);
app.use(securityHeaders);
app.use(
  cors((req, callback) => {
    const options = corsOptions();
    let sameHost = false;
    try {
      const originHost = req.headers.origin ? new URL(req.headers.origin).host : null;
      sameHost = Boolean(originHost) && originHost === req.headers.host;
    } catch {
      sameHost = false;
    }
    // Browsers call the API from the same origin in production; allow that
    // explicitly so a new deployment domain works without an env change.
    callback(null, sameHost ? { ...options, origin: true } : options);
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    ok: true,
    service: 'the-helping-hand-api',
    database: 'supabase',
    ai_configured: Boolean(process.env.AI_API_KEY),
  });
});

// Coarse protection for the whole API surface (per IP for anonymous calls).
app.use('/api', rateLimit({ windowMs: 60_000, max: 240, message: 'Too many requests. Please slow down.' }));

// Authentication
app.use('/api/auth', authRoutes);

// Find Help (canonical + legacy paths kept for existing pages)
app.use('/api/help', helpRoutes);
app.use('/api/help-requests', legacyHelpRoutes);

// Volunteer network
app.use('/api/volunteers', volunteerRoutes);

// Study resources + uploads
app.use('/api/resources', resourceRoutes);

// Student community (posts, likes, comments)
app.use('/api/posts', postRoutes);
app.use('/api/community', postRoutes);
app.use('/api/comments', commentsRouter);

// Profile, settings, AI
app.use('/api/profile', profileRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/ai', aiRoutes);

// Dashboard + legacy chatbot
app.use('/api', apiRoutes);

// Uploaded files (avatars, resource documents, post images).
// Served with an explicit route because hosts such as Vercel ignore express.static.
try {
  fs.mkdirSync(uploadsDir, { recursive: true });
} catch (err) {
  console.error('Uploads directory unavailable:', err.message);
}

app.get('/uploads/*', (req, res) => {
  const rel = req.path.replace(/^\/uploads\//, '');
  const root = path.resolve(uploadsDir);
  const absolute = path.resolve(root, rel);
  if (!absolute.startsWith(root + path.sep) || !fs.existsSync(absolute)) {
    return res.status(404).end();
  }
  res.sendFile(absolute);
});

// Serve the built React SPA when available (local development and Node hosts).
const distDir = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Central error handler: upload limits, malformed multipart, unexpected errors.
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({ error: 'That file is too large. Resources are limited to 10 MB.' });
  }
  if (err?.message?.includes('multipart')) {
    return res.status(400).json({ error: 'Invalid upload request.' });
  }
  console.error('Unhandled API error:', err);
  if (!res.headersSent) res.status(500).json({ error: 'Unexpected server error.' });
});

export default app;
