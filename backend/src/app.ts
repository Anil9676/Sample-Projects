import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { config } from './config.js';
import type { AppDatabase } from './db/database.js';
import { createAdminRouter } from './routes/admin.routes.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createCallOrdersRouter } from './routes/callOrders.routes.js';
import { createCatalogRouter } from './routes/catalog.routes.js';
import { createOrdersRouter } from './routes/orders.routes.js';

export function createApp(db: AppDatabase): Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          scriptSrcAttr: ["'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", ...config.allowedOrigins],
        },
      },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('CORS origin not allowed'));
        }
      },
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: config.nodeEnv === 'test' ? 1000 : 400,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'quickcart-api', env: config.nodeEnv });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api', createCatalogRouter(db));
  app.use('/api/orders', createOrdersRouter(db));
  app.use('/api/call-orders', createCallOrdersRouter(db));
  app.use('/api/admin', createAdminRouter(db));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Serve compiled Angular Website when deployed together (e.g. Azure App Service)
  const webDistDir = path.resolve(process.cwd(), '..', 'frontend', 'dist', 'frontend', 'browser');
  const altWebDistDir = path.resolve(process.cwd(), 'frontend', 'dist', 'frontend', 'browser');
  const staticRoot = fs.existsSync(webDistDir)
    ? webDistDir
    : fs.existsSync(altWebDistDir)
    ? altWebDistDir
    : null;

  if (staticRoot) {
    app.use(express.static(staticRoot));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(staticRoot, 'index.html'));
    });
  } else {
    app.use((_req, res) => {
      res.status(404).json({ error: 'Route not found.' });
    });
  }

  return app;
}
