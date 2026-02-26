import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import morgan from 'morgan';

import { destroyAgents } from './agents.js';
import { initializeProxyPool, stopTimers } from './proxy-pool.js';
import { debugProxyHandler, healthHandler, requestHandler } from './request.js';

const app = express();
const port: string | number = process.env.PORT || '3000';
const isLocal = process.env.NODE_ENV === 'development';

app.set('subdomain offset', isLocal ? 0 : 1);

// Parse JSON leniently (even if content-type is missing/text) and keep raw body for fallback
app.use(
  express.json({
    limit: '50mb',
    strict: false,
    type: (req) => {
      if (req.method === 'GET' || req.method === 'HEAD') return false;
      const ct = req.headers['content-type'];
      if (!ct) return true;
      return /json|text\//i.test(ct);
    },
    verify: (req, _res, buf) => {
      (req as any).rawBody = Buffer.from(buf);
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use((req, _res, next) => {
  if (!(req as any).rawBody) {
    (req as any).rawBody = Buffer.alloc(0);
  }
  next();
});
app.use(morgan('combined'));

// Routes
app.get('/health', healthHandler);
app.get('/debug/proxy', debugProxyHandler);
app.all('*', requestHandler);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Express error handler:', err);
  res.status(500).send('Internal Server Error');
});

// --- Bootstrap ---
let server: http.Server;

async function bootstrap() {
  await initializeProxyPool();

  server = app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use`);
      process.exit(1);
    }
    throw err;
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

// --- Graceful shutdown ---
function gracefulShutdown(_signal: string) {
  stopTimers();

  server.close((err) => {
    if (err) {
      console.error('Error during server shutdown:', err);
      process.exit(1);
    }
    destroyAgents();
    process.exit(0);
  });

  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('unhandledRejection');
});
