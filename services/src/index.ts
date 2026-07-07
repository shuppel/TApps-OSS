import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createLogger } from './lib/logger';
import { router } from './router';

const logger = createLogger('App');
const app = new Hono();

// CORS - allow all *.ta-co.ai origins and localhost for dev
app.use('*', cors({
  origin: (origin) => {
    if (origin.endsWith('.ta-co.ai')) return origin;
    if (origin.includes('localhost')) return origin;
    return 'https://thoughtfulapp.co';
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true,
  maxAge: 86400,
}));

// Health check
app.get('/health', (c) => c.json({ status: 'ok', version: '0.0.1' }));

// Mount all API routes
app.route('/', router);

// 404 handler
app.notFound((c) => c.json({ error: 'Not found' }, 404));

// Error handler
app.onError((err, c) => {
  logger.error('Unhandled error:', err);
  return c.json({ error: 'Internal server error' }, 500);
});

export default app;
