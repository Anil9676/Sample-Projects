import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { AppDatabase } from '../db/database.js';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import type { RealtimeBroker } from '../realtime/broker.js';
import { logAudit } from '../utils/security.js';

const createCallOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  contactMobile: z.string().trim().regex(/^\d{10}$/, 'Enter a valid 10-digit mobile number'),
  areaId: z.number().int().positive(),
  preferredShopId: z.number().int().positive().nullable().optional(),
  requestedItemsText: z.string().trim().min(3).max(500),
  paymentPreference: z.enum(['COD', 'UPI']).default('COD'),
  notes: z.string().trim().max(240).optional(),
});

export function createCallOrdersRouter(db: AppDatabase, broker?: RealtimeBroker): Router {
  const router = Router();

  router.post('/', optionalAuth, (req: AuthenticatedRequest, res) => {
    const parsed = createCallOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Call & Order details.', details: parsed.error.flatten() });
      return;
    }

    const area = db.queryOne<{ id: number; name: string }>('SELECT id, name FROM areas WHERE id = ?', [
      parsed.data.areaId,
    ]);
    if (!area) {
      res.status(404).json({ error: 'Selected area not found.' });
      return;
    }

    const ticketNumber = `CALL-${crypto.randomInt(200, 999)}`;
    const inserted = db.run(
      `INSERT INTO call_orders (
        ticket_number, user_id, customer_name, contact_mobile, area_id,
        preferred_shop_id, requested_items_text, payment_preference, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_CALLBACK', ?)`,
      [
        ticketNumber,
        req.user?.sub ?? null,
        parsed.data.customerName,
        parsed.data.contactMobile,
        parsed.data.areaId,
        parsed.data.preferredShopId ?? null,
        parsed.data.requestedItemsText,
        parsed.data.paymentPreference,
        parsed.data.notes ?? '',
      ]
    );

    logAudit(db, req.user?.sub ?? null, 'CALL_ORDER_REQUESTED', req.ip, ticketNumber);

    if (broker) {
      const createdTicket = db.queryOne(
        `SELECT c.id, c.ticket_number AS ticketNumber, c.customer_name AS customerName,
                c.contact_mobile AS contactMobile, c.area_id AS areaId, a.name AS areaName,
                c.preferred_shop_id AS preferredShopId, s.name AS preferredShopName,
                c.requested_items_text AS requestedItemsText,
                c.payment_preference AS paymentPreference, c.status, c.notes,
                NULL AS linkedOrderNumber, c.created_at AS createdAt
         FROM call_orders c
         JOIN areas a ON a.id = c.area_id
         LEFT JOIN shops s ON s.id = c.preferred_shop_id
         WHERE c.id = ?`,
        [inserted.lastInsertRowid]
      );
      if (createdTicket) {
        broker.emitAdminEvent('admin:call_order:created', { callOrder: createdTicket });
      }
    }

    res.status(201).json({
      ticketNumber,
      status: 'PENDING_CALLBACK',
      helplineNumber: '+91 98765 01234',
      estimatedCallbackMins: 2,
      message: 'Our order specialist will call you within 2 minutes to confirm your items.',
    });
  });

  router.get('/my', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = db.queryOne<{ mobile: string | null }>('SELECT mobile FROM users WHERE id = ?', [
      req.user!.sub,
    ]);
    const tickets = db.queryAll(
      `SELECT c.id, c.ticket_number AS ticketNumber, c.customer_name AS customerName,
              c.contact_mobile AS contactMobile, a.name AS areaName,
              s.name AS preferredShopName, c.requested_items_text AS requestedItemsText,
              c.payment_preference AS paymentPreference, c.status, c.notes,
              o.order_number AS linkedOrderNumber, c.created_at AS createdAt
       FROM call_orders c
       JOIN areas a ON a.id = c.area_id
       LEFT JOIN shops s ON s.id = c.preferred_shop_id
       LEFT JOIN orders o ON o.id = c.linked_order_id
       WHERE c.user_id = ? OR (c.contact_mobile = ?)
       ORDER BY c.id DESC`,
      [req.user!.sub, user?.mobile ?? '']
    );
    res.json({ callOrders: tickets });
  });

  return router;
}
