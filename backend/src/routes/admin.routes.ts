import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { AppDatabase } from '../db/database.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import type { RealtimeBroker } from '../realtime/broker.js';
import { interpolateRiderCoords, type RealtimeOrderSimulator } from '../realtime/simulator.js';
import { calculateOrderEconomics, round2 } from '../utils/economics.js';
import { logAudit } from '../utils/security.js';
import { buildCustomerOrderDto, loadOrderLinesFromDb, loadOrderRowByNumber } from './orders.routes.js';

const updateStatusSchema = z.object({
  orderStatus: z.enum(['PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']),
  etaMins: z.number().int().min(0).max(120).optional(),
});

const assignRiderSchema = z.object({
  riderId: z.number().int().positive(),
});

const updateProductSchema = z.object({
  stockQty: z.number().int().min(0).max(5000).optional(),
  sellingPrice: z.number().positive().max(50000).optional(),
  mrp: z.number().positive().max(50000).optional(),
});

const toggleShopSchema = z.object({
  isOpen: z.boolean(),
});

const simulatorToggleSchema = z.object({
  enabled: z.boolean(),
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

export function createAdminRouter(
  db: AppDatabase,
  broker?: RealtimeBroker,
  simulator?: RealtimeOrderSimulator
): Router {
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
      SELECT s.id, s.name AS shopName, a.name AS areaName, s.is_open AS isOpen,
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
             o.sub_status AS subStatus, o.delivery_mode AS deliveryMode, o.delivery_slot AS deliverySlot,
             o.rider_name AS riderName, o.rider_progress AS riderProgress, o.eta_mins AS etaMins,
             o.source, o.items_subtotal AS itemsSubtotal, o.discount_amount AS discountAmount,
             o.delivery_fee AS deliveryFee, o.platform_fee AS platformFee,
             o.rider_tip AS riderTip, o.total_amount AS totalAmount,
             o.shop_payout AS shopPayout, o.commission_earned AS commissionEarned,
             o.rider_payout AS riderPayout, o.gateway_fee AS gatewayFee,
             o.net_profit AS netProfit, o.created_at AS createdAt
      FROM orders o
      JOIN users u ON u.id = o.user_id
      JOIN shops s ON s.id = o.shop_id
      JOIN areas a ON a.id = o.area_id
      ORDER BY o.id DESC
      LIMIT 35
    `);

    const riders = db.queryAll(`
      SELECT r.id, r.name, r.phone, r.vehicle_number AS vehicleNumber,
             r.rating, r.area_id AS areaId, a.name AS areaName,
             r.status, r.current_lat AS currentLat, r.current_lng AS currentLng
      FROM riders r
      JOIN areas a ON a.id = r.area_id
      ORDER BY r.id ASC
    `);

    const inventoryAlerts = db.queryAll(`
      SELECT p.id, p.name, p.unit_label AS unitLabel, p.stock_qty AS stockQty,
             s.name AS shopName, a.name AS areaName
      FROM products p
      JOIN shops s ON s.id = p.shop_id
      JOIN areas a ON a.id = s.area_id
      WHERE p.stock_qty <= 15
      ORDER BY p.stock_qty ASC
      LIMIT 15
    `);

    res.json({
      summary: {
        ...totals,
        grossRevenue: round2(gross),
        itemsRevenue: round2(Number(totals.itemsRevenue || 0)),
        deliveryFeesCollected: round2(Number(totals.deliveryFeesCollected || 0)),
        platformFeesCollected: round2(Number(totals.platformFeesCollected || 0)),
        totalShopPayouts: round2(Number(totals.totalShopPayouts || 0)),
        totalCommissionEarned: round2(Number(totals.totalCommissionEarned || 0)),
        totalRiderPayouts: round2(Number(totals.totalRiderPayouts || 0)),
        totalGatewayFees: round2(Number(totals.totalGatewayFees || 0)),
        totalNetProfit: round2(net),
        averageProfitPerOrder: count > 0 ? round2(net / count) : 0,
        profitMarginPercent: gross > 0 ? round2((net / gross) * 100) : 0,
      },
      shopBreakdown,
      recentOrders,
      riders,
      inventoryAlerts,
      simulatorRunning: simulator ? simulator.isRunning() : false,
      connectedClients: broker ? broker.getStats() : { total: 0, catalog: 0, users: 0, admins: 0 },
    });
  });

  router.patch('/orders/:id/status', (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.id);
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!Number.isFinite(orderId) || !parsed.success) {
      res.status(400).json({ error: 'Invalid status update payload.' });
      return;
    }

    const order = db.queryOne<{
      id: number;
      order_number: string;
      user_id: number;
      payment_method: string;
      payment_status: string;
      rider_id: number | null;
      shop_lat: number | null;
      shop_lng: number | null;
      dest_lat: number | null;
      dest_lng: number | null;
    }>(
      `SELECT id, order_number, user_id, payment_method, payment_status, rider_id,
              shop_lat, shop_lng, dest_lat, dest_lng
       FROM orders WHERE id = ?`,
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
        ? 4
        : parsed.data.orderStatus === 'PACKED'
        ? 8
        : 10);

    const nextSub =
      parsed.data.orderStatus === 'PLACED'
        ? 'CONFIRMED'
        : parsed.data.orderStatus === 'PACKED'
        ? 'RIDER_ASSIGNED'
        : parsed.data.orderStatus === 'OUT_FOR_DELIVERY'
        ? 'PICKED_UP'
        : parsed.data.orderStatus === 'DELIVERED'
        ? 'DELIVERED'
        : 'CANCELLED';

    const nextProgress =
      parsed.data.orderStatus === 'PLACED'
        ? 15
        : parsed.data.orderStatus === 'PACKED'
        ? 42
        : parsed.data.orderStatus === 'OUT_FOR_DELIVERY'
        ? 76
        : parsed.data.orderStatus === 'DELIVERED'
        ? 100
        : 0;

    const routeRatio =
      parsed.data.orderStatus === 'OUT_FOR_DELIVERY'
        ? 60
        : parsed.data.orderStatus === 'DELIVERED'
        ? 100
        : 0;

    const coords = interpolateRiderCoords(
      Number(order.shop_lat ?? 12.9748),
      Number(order.shop_lng ?? 77.6365),
      Number(order.dest_lat ?? 12.9805),
      Number(order.dest_lng ?? 77.6448),
      routeRatio
    );

    const nextPayStatus =
      parsed.data.orderStatus === 'DELIVERED' && order.payment_method === 'COD'
        ? 'PAID'
        : order.payment_status;

    db.run(
      `UPDATE orders
       SET order_status = ?, sub_status = ?, rider_progress = ?, eta_mins = ?,
           payment_status = ?, rider_lat = ?, rider_lng = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        parsed.data.orderStatus,
        nextSub,
        nextProgress,
        nextEta,
        nextPayStatus,
        coords.lat,
        coords.lng,
        orderId,
      ]
    );

    if (
      (parsed.data.orderStatus === 'DELIVERED' || parsed.data.orderStatus === 'CANCELLED') &&
      order.rider_id
    ) {
      db.run(`UPDATE riders SET status = 'AVAILABLE' WHERE id = ?`, [order.rider_id]);
    }

    logAudit(
      db,
      req.user!.sub,
      'ADMIN_STATUS_CHANGE',
      req.ip,
      `order=${orderId} status=${parsed.data.orderStatus}`
    );

    if (broker) {
      const updatedRow = loadOrderRowByNumber(db, order.order_number);
      if (updatedRow) {
        broker.emitOrderUpdate(order.user_id, 'order:updated', buildCustomerOrderDto(db, updatedRow));
      }
    }

    res.json({ message: 'Order status updated.', orderStatus: parsed.data.orderStatus, etaMins: nextEta });
  });

  router.patch('/orders/:id/assign-rider', (req: AuthenticatedRequest, res) => {
    const orderId = Number(req.params.id);
    const parsed = assignRiderSchema.safeParse(req.body);
    if (!Number.isFinite(orderId) || !parsed.success) {
      res.status(400).json({ error: 'Invalid rider assignment payload.' });
      return;
    }

    const order = db.queryOne<{ id: number; order_number: string; user_id: number; rider_id: number | null }>(
      'SELECT id, order_number, user_id, rider_id FROM orders WHERE id = ?',
      [orderId]
    );
    const rider = db.queryOne<{ id: number; name: string; phone: string }>(
      'SELECT id, name, phone FROM riders WHERE id = ?',
      [parsed.data.riderId]
    );
    if (!order || !rider) {
      res.status(404).json({ error: 'Order or rider not found.' });
      return;
    }

    db.transaction(() => {
      if (order.rider_id) {
        db.run(`UPDATE riders SET status = 'AVAILABLE' WHERE id = ?`, [order.rider_id], true);
      }
      db.run(`UPDATE riders SET status = 'BUSY' WHERE id = ?`, [rider.id], true);
      db.run(
        `UPDATE orders SET rider_id = ?, rider_name = ?, rider_phone = ?, updated_at = datetime('now') WHERE id = ?`,
        [rider.id, rider.name, rider.phone, order.id],
        true
      );
    });

    if (broker) {
      const updatedRow = loadOrderRowByNumber(db, order.order_number);
      if (updatedRow) {
        broker.emitOrderUpdate(order.user_id, 'order:updated', buildCustomerOrderDto(db, updatedRow));
      }
    }

    res.json({ message: `Assigned rider ${rider.name}`, riderName: rider.name });
  });

  router.get('/inventory', (_req, res) => {
    const products = db.queryAll(`
      SELECT p.id, p.name, p.category, p.unit_label AS unitLabel,
             p.selling_price AS sellingPrice, p.mrp, p.stock_qty AS stockQty,
             p.badge, p.is_bestseller AS isBestseller,
             s.id AS shopId, s.name AS shopName, s.area_id AS areaId, a.name AS areaName
      FROM products p
      JOIN shops s ON s.id = p.shop_id
      JOIN areas a ON a.id = s.area_id
      ORDER BY a.id ASC, s.id ASC, p.id ASC
    `);
    res.json({ products });
  });

  router.patch('/products/:id', (req: AuthenticatedRequest, res) => {
    const productId = Number(req.params.id);
    const parsed = updateProductSchema.safeParse(req.body);
    if (!Number.isFinite(productId) || !parsed.success) {
      res.status(400).json({ error: 'Invalid inventory update payload.' });
      return;
    }

    const existing = db.queryOne<{
      id: number;
      area_id: number;
      stock_qty: number;
      selling_price: number;
      mrp: number;
    }>(
      `SELECT p.id, s.area_id, p.stock_qty, p.selling_price, p.mrp
       FROM products p JOIN shops s ON s.id = p.shop_id WHERE p.id = ?`,
      [productId]
    );
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const nextStock = parsed.data.stockQty ?? existing.stock_qty;
    const nextPrice = parsed.data.sellingPrice ?? existing.selling_price;
    const nextMrp = parsed.data.mrp ?? Math.max(existing.mrp, nextPrice);

    db.run('UPDATE products SET stock_qty = ?, selling_price = ?, mrp = ? WHERE id = ?', [
      nextStock,
      nextPrice,
      nextMrp,
      productId,
    ]);

    logAudit(
      db,
      req.user!.sub,
      'ADMIN_INVENTORY_UPDATE',
      req.ip,
      `product=${productId} stock=${nextStock} price=${nextPrice}`
    );

    if (broker) {
      broker.broadcastCatalog(existing.area_id, 'inventory:updated', {
        productId,
        stockQty: nextStock,
        sellingPrice: nextPrice,
        mrp: nextMrp,
        areaId: existing.area_id,
      });
    }

    res.json({ message: 'Inventory updated in real time.', stockQty: nextStock, sellingPrice: nextPrice, mrp: nextMrp });
  });

  router.patch('/shops/:id/toggle', (req: AuthenticatedRequest, res) => {
    const shopId = Number(req.params.id);
    const parsed = toggleShopSchema.safeParse(req.body);
    if (!Number.isFinite(shopId) || !parsed.success) {
      res.status(400).json({ error: 'Invalid shop toggle payload.' });
      return;
    }

    const shop = db.queryOne<{ id: number; area_id: number }>('SELECT id, area_id FROM shops WHERE id = ?', [shopId]);
    if (!shop) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }

    const openVal = parsed.data.isOpen ? 1 : 0;
    db.run('UPDATE shops SET is_open = ? WHERE id = ?', [openVal, shopId]);
    logAudit(db, req.user!.sub, 'ADMIN_SHOP_TOGGLE', req.ip, `shop=${shopId} open=${openVal}`);

    if (broker) {
      broker.broadcastCatalog(shop.area_id, 'shop:updated', {
        shopId,
        isOpen: parsed.data.isOpen,
        areaId: shop.area_id,
      });
    }

    res.json({ message: 'Shop status updated.', isOpen: parsed.data.isOpen });
  });

  router.post('/simulator/toggle', (req, res) => {
    const parsed = simulatorToggleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid simulator toggle.' });
      return;
    }
    if (simulator) {
      simulator.setEnabled(parsed.data.enabled);
    }
    res.json({ simulatorRunning: simulator ? simulator.isRunning() : false });
  });

  router.post('/simulator/tick', (_req, res) => {
    if (simulator) {
      simulator.tickAllActiveOrders();
    }
    res.json({ message: 'Live tick executed.' });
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
      const targetUserId = ticket.user_id ?? req.user!.sub;
      const result = db.transaction(() => {
        const { lines, primaryShopId, shopLat, shopLng } = loadOrderLinesFromDb(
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

        const area = db.queryOne<{ center_lat: number; center_lng: number }>(
          'SELECT center_lat, center_lng FROM areas WHERE id = ?',
          [ticket.area_id]
        );
        const destLat = Number((Number(area?.center_lat ?? 12.9784) + 0.0048).toFixed(6));
        const destLng = Number((Number(area?.center_lng ?? 77.6408) + 0.0055).toFixed(6));

        const orderNumber = `QC-${crypto.randomInt(3000, 9999)}`;
        const isOnline = parsed.data.paymentMethod !== 'COD';
        const orderInsert = db.run(
          `INSERT INTO orders (
            order_number, user_id, shop_id, area_id, delivery_address, contact_mobile,
            payment_method, payment_status, payment_ref, order_status, sub_status,
            delivery_mode, delivery_slot, rider_name, rider_phone, eta_mins, rider_progress,
            shop_lat, shop_lng, dest_lat, dest_lng, rider_lat, rider_lng, delivery_otp, auto_progress,
            items_subtotal, delivery_fee, platform_fee, total_amount,
            shop_payout, commission_earned, rider_payout, gateway_fee, net_profit, source
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLACED', 'CONFIRMED',
            'EXPRESS', 'Express 12 mins', 'Ramesh', '9845011223', 12, 12,
            ?, ?, ?, ?, ?, ?, '5190', 1,
            ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CALL_ORDER')`,
          [
            orderNumber,
            targetUserId,
            primaryShopId,
            ticket.area_id,
            parsed.data.deliveryAddress,
            ticket.contact_mobile,
            parsed.data.paymentMethod,
            isOnline ? 'PAID' : 'PENDING_COD',
            isOnline ? `CALL-UPI-${crypto.randomInt(100000, 999999)}` : null,
            shopLat,
            shopLng,
            destLat,
            destLng,
            shopLat,
            shopLng,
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

      if (broker) {
        const createdRow = loadOrderRowByNumber(db, result.orderNumber);
        if (createdRow) {
          broker.emitOrderUpdate(targetUserId, 'order:created', buildCustomerOrderDto(db, createdRow));
        }
        broker.emitAdminEvent('admin:call_order:updated', {
          ticketId: ticket.id,
          status: 'CONVERTED',
          linkedOrderNumber: result.orderNumber,
        });
      }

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
