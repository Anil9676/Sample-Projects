import { Router } from 'express';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import type { RealtimeBroker } from '../realtime/broker.js';
import { verifyAccessToken } from '../utils/security.js';

export function createRealtimeRouter(broker: RealtimeBroker): Router {
  const router = Router();

  // Public area catalog / inventory / store open-close stream
  router.get('/catalog-stream', (req, res) => {
    const areaIdRaw = req.query.areaId ? Number(req.query.areaId) : undefined;
    const areaId = areaIdRaw && Number.isFinite(areaIdRaw) ? areaIdRaw : undefined;
    const unsubscribe = broker.subscribe(res, { channel: 'catalog', areaId });
    req.on('close', unsubscribe);
  });

  // Authenticated customer live order & GPS stream
  // Accepts standard Authorization Bearer header OR ?token= for native EventSource clients
  router.get('/orders-stream', (req: AuthenticatedRequest, res) => {
    let userId: number | undefined;
    const authHeader = req.headers.authorization;
    const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
    const rawToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : queryToken;

    if (!rawToken) {
      res.status(401).json({ error: 'Authentication required for live order stream.' });
      return;
    }

    try {
      const payload = verifyAccessToken(rawToken);
      userId = payload.sub;
    } catch {
      res.status(401).json({ error: 'Invalid or expired stream token.' });
      return;
    }

    const unsubscribe = broker.subscribe(res, { channel: 'user', userId });
    req.on('close', unsubscribe);
  });

  // Admin live operations, incoming orders, call tickets & rider telemetry stream
  router.get('/admin-stream', requireAuth, requireRole('ADMIN'), (req, res) => {
    const unsubscribe = broker.subscribe(res, { channel: 'admin' });
    req.on('close', unsubscribe);
  });

  return router;
}
