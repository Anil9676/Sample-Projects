import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { AppDatabase } from '../db/database.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { calculateOrderEconomics, round2 } from '../utils/economics.js';
import { logAudit } from '../utils/security.js';
import { loadOrderLinesFromDb } from './orders.routes.js';

const updateStatusSchema = z.object({
  orderStatus: z.enum(['PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']),
  etaMins: z.number().int().min(0).max(120).optional(),
});

const convertCallOrderSchema = z.object({
  deliveryAddress: z.string().trim().min(5).max(260),
  paymentMethod: z.enum(['COD', 'UPI', 'CARD']).default('COD'),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1),
});

const updateCommissionSchema = z.object({
  commissionRate: z.number().min(0.05).max(0.35),
});

export function createAdminRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(requireAuth, requireRole('ADMIN'));

  router.get('/profit-summary', (_req, res) => {
    const totals = db.queryOne<{
      totalOrders: number;
      grossRevenue: number;
      itemsRevenue: number;
      deliveryFeesCollected: number;
      platformFeesCollected: number;
      totalShopPayouts: number;
      totalCommissionEarned: number;
      totalRiderPayouts: number;
      totalGatewayFees: number;
      totalNetProfit: number;
      codOrdersCount: number;
      onlineOrdersCount: number;
      callOrdersCount: number;
    }>(`
      SELECT
        COUNT(*) AS totalOrders,
        COALESCE(SUM(total_amount), 0) AS grossRevenue,
        COALESCE(SUM(items_subtotal), 0) AS itemsRevenue,
        COALESCE(SUM(delivery_fee), 0) AS deliveryFeesCollected,
        COALESCE(SUM(platform_fee), 0) AS platformFeesCollected,
        COALESCE(SUM(shop_payout), 0) AS totalShopPayouts,
        COALESCE(SUM(commission_earned), 0) AS totalCommissionEarned,
        COALESCE(SUM(rider_payout), 0) AS totalRiderPayouts,
        COALESCE(SUM(gateway_fee), 0) AS totalGatewayFees,
        COALESCE(SUM(net_profit), 0) AS totalNetProfit,
        COALESCE(SUM(CASE WHEN payment_method = 'COD' THEN 1 ELSE 0 END), 0) AS codOrdersCount,
        COALESCE(SUM(CASE WHEN payment_method != 'COD' THEN 1 ELSE 0 END), 0) AS onlineOrdersCount,
        COALESCE(SUM(CASE WHEN source = 'CALL_ORDER' THEN 1 ELSE 0 END), 0) AS callOrdersCount
      FROM orders
      WHERE order_status != 'CANCELLED'
    `)!;

    const gross = Number(totals.grossRevenue || 0);
    const net = Number(totals.totalNetProfit || 0);
    const count = Number(totals.totalOrders || 0);

    const shopBreakdown = db.queryAll(`
      SELECT s.id, s.name AS shopName, a.name AS areaName,
             ROUND(s.commission_rate * 100, 1) AS commissionPercent,
             COUNT(DISTINCT oi.order_id) AS ordersCount,
             ROUND(COALESCE(SUM(oi.line_total), 0), 2) AS grossSales,
             ROUND(COALESCE(SUM(oi.shop_payout_line), 0), 2) AS shopPayout,
             ROUND(COALESCE(SUM(oi.commission_line), 0), 2) AS commissionEarned
      FROM shops s
      JOIN areas a ON a.id = s.area_id
      LEFT JOIN products p ON p.shop_id = s.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      LEFT JOIN orders o ON o.id = oi.order_id AND o.order_status != 'CANCELLED'
      GROUP BY s.id
      ORDER BY commissionEarned DESC, s.id ASC
    `);

    const recentOrders = db.queryAll(`
      SELECT o.id, o.order_number AS orderNumber, u.full_name AS customerName,
             s.name AS shopName, a.name AS areaName, o.payment_method AS paymentMethod,
             o.payment_status AS paymentStatus, o.order_status AS orderStatus,
             o.source, o.items_subtotal AS itemsSubtotal, o.delivery_fee AS deliveryFee,
             o.platform_fee AS platformFee, o.total_amount AS totalAmount,
             o.shop_payout AS shopPayout, o.commission_earned AS commissionEarned,
             o.rider_payout AS riderPayout, o.gateway_fee AS gatewayFee,
             o.net_profit AS netProfit, o.created_at AS createdAt
      FROM orders o
      JOIN users u ON u.id = o.user_id
      JOIN shops s ON s.id = o.shop_id
      JOIN areas a ON a.id = o.area_id
      ORDER BY o.id DESC
      LIMIT 30
    `);

    res.json({
      summary: {
        ...totals,
        grossRevenue: round2(gross),
        totalNetProfit: round2(net),
        averageProfitPerOrder: count > 0 ? round2(net / count) : 0,
        profitMarginPercent: gross > 0 ? round2((net / gross) * 100) : 0,
      },
      shopBreakdown,
      recentOrders,
    });
  });

  router.patch('/orders/:id/status', (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.id);
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!Number.isFinite(orderId) || !parsed.success) {
      res.status(400).json({ error: 'Invalid status update payload.' });
      return;
    }

    const order = db.queryOne<{ id: number; payment_method: string; payment_status: string }>(
      'SELECT id, payment_method, payment_status FROM orders WHERE id = ?',
      [orderId]
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const nextEta =
      parsed.data.etaMins ??
      (parsed.data.orderStatus === 'DELIVERED' || parsed.data.orderStatus === 'CANCELLED'
        ? 0
        : parsed.data.orderStatus === 'OUT_FOR_DELIVERY'
        ? 5
        : 10);

    const nextPayStatus =
      parsed.data.orderStatus === 'DELIVERED' && order.payment_method === 'COD'
        ? 'PAID'
        : order.payment_status;

    db.run(
      `UPDATE orders SET order_status = ?, eta_mins = ?, payment_status = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [parsed.data.orderStatus, nextEta, nextPayStatus, orderId]
    );
    logAudit(
      db,
      req.user!.sub,
      'ADMIN_STATUS_CHANGE',
      req.ip,
      `order=${orderId} status=${parsed.data.orderStatus}`
    );

    res.json({ message: 'Order status updated.', orderStatus: parsed.data.orderStatus, etaMins: nextEta });
  });

  router.get('/call-orders', (_req, res) => {
    const tickets = db.queryAll(`
      SELECT c.id, c.ticket_number AS ticketNumber, c.customer_name AS customerName,
             c.contact_mobile AS contactMobile, c.area_id AS areaId, a.name AS areaName,
             c.preferred_shop_id AS preferredShopId, s.name AS preferredShopName,
             c.requested_items_text AS requestedItemsText,
             c.payment_preference AS paymentPreference, c.status, c.notes,
             o.order_number AS linkedOrderNumber, c.created_at AS createdAt
      FROM call_orders c
      JOIN areas a ON a.id = c.area_id
      LEFT JOIN shops s ON s.id = c.preferred_shop_id
      LEFT JOIN orders o ON o.id = c.linked_order_id
      ORDER BY c.id DESC
    `);
    res.json({ callOrders: tickets });
  });

  router.post('/call-orders/:id/convert', (req: AuthenticatedRequest, res) => {
    const ticketId = Number(req.params.id);
    const parsed = convertCallOrderSchema.safeParse(req.body);
    if (!Number.isFinite(ticketId) || !parsed.success) {
      res.status(400).json({ error: 'Invalid conversion payload.' });
      return;
    }

    const ticket = db.queryOne<{
      id: number;
      ticket_number: string;
      user_id: number | null;
      contact_mobile: string;
      area_id: number;
      status: string;
    }>('SELECT * FROM call_orders WHERE id = ?', [ticketId]);

    if (!ticket) {
      res.status(404).json({ error: 'Call order ticket not found.' });
      return;
    }
    if (ticket.status === 'CONVERTED') {
      res.status(409).json({ error: 'Call order already converted to a live order.' });
      return;
    }

    try {
      const result = db.transaction(() => {
        const { lines, primaryShopId } = loadOrderLinesFromDb(
          db,
          parsed.data.items,
          parsed.data.paymentMethod
        );
        const economics = calculateOrderEconomics(lines, parsed.data.paymentMethod);

        for (const item of economics.items) {
          db.run(
            'UPDATE products SET stock_qty = stock_qty - ? WHERE id = ? AND stock_qty >= ?',
            [item.quantity, item.productId, item.quantity],
            true
          );
        }

        const orderNumber = `QC-${crypto.randomInt(3000, 9999)}`;
        const isOnline = parsed.data.paymentMethod !== 'COD';
        const orderInsert = db.run(
          `INSERT INTO orders (
            order_number, user_id, shop_id, area_id, delivery_address, contact_mobile,
            payment_method, payment_status, payment_ref, order_status,
            rider_name, rider_phone, eta_mins,
            items_subtotal, delivery_fee, platform_fee, total_amount,
            shop_payout, commission_earned, rider_payout, gateway_fee, net_profit, source
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLACED', 'Ramesh', '9845011223', 15,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CALL_ORDER')`,
          [
            orderNumber,
            ticket.user_id ?? req.user!.sub,
            primaryShopId,
            ticket.area_id,
            parsed.data.deliveryAddress,
            ticket.contact_mobile,
            parsed.data.paymentMethod,
            isOnline ? 'PAID' : 'PENDING_COD',
            isOnline ? `CALL-UPI-${crypto.randomInt(100000, 999999)}` : null,
            economics.itemsSubtotal,
            economics.deliveryFee,
            economics.platformFee,
            economics.totalAmount,
            economics.shopPayout,
            economics.commissionEarned,
            economics.riderPayout,
            economics.gatewayFee,
            economics.netProfit,
          ],
          true
        );

        for (const line of economics.items) {
          db.run(
            `INSERT INTO order_items (order_id, product_id, product_name, unit_label, quantity, unit_price, line_total, shop_payout_line, commission_line)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              orderInsert.lastInsertRowid,
              line.productId,
              line.productName,
              line.unitLabel,
              line.quantity,
              line.sellingPrice,
              line.lineTotal,
              line.shopPayoutLine,
              line.commissionLine,
            ],
            true
          );
        }

        db.run(
          `UPDATE call_orders SET status = 'CONVERTED', linked_order_id = ? WHERE id = ?`,
          [orderInsert.lastInsertRowid, ticket.id],
          true
        );
        logAudit(
          db,
          req.user!.sub,
          'CALL_ORDER_CONVERTED',
          req.ip,
          `${ticket.ticket_number} -> ${orderNumber}`
        );

        return { orderNumber, totalAmount: economics.totalAmount, netProfit: economics.netProfit };
      });

      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.patch('/shops/:id/commission', (req: AuthenticatedRequest, res) => {
    const shopId = Number(req.params.id);
    const parsed = updateCommissionSchema.safeParse(req.body);
    if (!Number.isFinite(shopId) || !parsed.success) {
      res.status(400).json({ error: 'Commission rate must be between 5% and 35% (0.05 - 0.35).' });
      return;
    }
    const result = db.run('UPDATE shops SET commission_rate = ? WHERE id = ?', [
      parsed.data.commissionRate,
      shopId,
    ]);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }
    res.json({ message: 'Shop commission updated.', commissionRate: parsed.data.commissionRate });
  });

  return router;
}
