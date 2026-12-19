// CivicLens Express server mounting secure /api routes and Vite middleware (dev) or static dist (prod).

import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { adminRouter } from './server/routes/admin';
import { aiRouter } from './server/routes/ai';
import { citizenRouter } from './server/routes/citizen';
import { officerRouter } from './server/routes/officer';
import { publicRouter } from './server/routes/public';

const app = express();
const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Trust proxy headers in AI Studio / Cloud Run reverse-proxy environments.
app.set('trust proxy', 1);

// Basic security headers (without X-Frame-Options so AI Studio iframe preview works cleanly).
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Generous JSON limit for compressed base64 image uploads (still strictly capped at 5 MB per file in handlers).
app.use(express.json({ limit: '8mb' }));

// Global rate limit for API routes.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a moment and try again.' },
});

app.use('/api', apiLimiter);
app.use('/api', publicRouter);
app.use('/api', aiRouter);
app.use('/api', citizenRouter);
app.use('/api', officerRouter);
app.use('/api', adminRouter);

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'API route not found.' });
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        return res.sendFile(indexHtml);
      }
      return res.status(404).send('Build output not found. Run npm run build first.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicLens server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CivicLens server:', err);
  process.exit(1);
});
