import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import type { AppDatabase } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { calculateOrderEconomics, type PricedLineInput } from '../utils/economics.js';
import { logAudit } from '../utils/security.js';

const ORDER_FLOW = ['PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

const RIDERS = [
  { name: 'Ramesh', phone: '9845011223' },
  { name: 'Suresh', phone: '9845099887' },
  { name: 'Kiran', phone: '9845044556' },
  { name: 'Venkat', phone: '9845077331' },
];

const estimateSchema = z.object({
  paymentMethod: z.enum(['COD', 'UPI', 'CARD']).default('COD'),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1)
    .max(40),
});

const placeOrderSchema = z.object({
  areaId: z.number().int().positive(),
  deliveryAddress: z.string().trim().min(5).max(260),
  contactMobile: z.string().trim().regex(/^\d{10}$/, 'Provide a valid 10-digit mobile number'),
  paymentMethod: z.enum(['COD', 'UPI', 'CARD']),
  paymentRef: z.string().trim().max(80).optional(),
  source: z.enum(['WEB', 'MOBILE']).default('WEB'),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1)
    .max(40),
});

interface ProductWithShopRow extends Record<string, unknown> {
  id: number;
  shop_id: number;
  area_id: number;
  name: string;
  unit_label: string;
  selling_price: number;
  stock_qty: number;
  commission_rate: number;
  cod_eligible: number;
  cod_enabled: number;
  upi_enabled: number;
  delivery_eta_mins: number;
}

export function buildCustomerOrderDto(db: AppDatabase, orderRow: Record<string, unknown>) {
  const items = db.queryAll(
    `SELECT product_id AS productId, product_name AS productName, unit_label AS unitLabel,
            quantity, unit_price AS unitPrice, line_total AS lineTotal
     FROM order_items WHERE order_id = ?`,
    [Number(orderRow.id)]
  );
  const currentIdx = ORDER_FLOW.indexOf(orderRow.order_status as (typeof ORDER_FLOW)[number]);
  return {
    id: orderRow.id,
    orderNumber: orderRow.order_number,
    shopId: orderRow.shop_id,
    shopName: orderRow.shop_name,
    areaId: orderRow.area_id,
    areaName: orderRow.area_name,
    deliveryAddress: orderRow.delivery_address,
    contactMobile: orderRow.contact_mobile,
    paymentMethod: orderRow.payment_method,
    paymentStatus: orderRow.payment_status,
    paymentRef: orderRow.payment_ref,
    orderStatus: orderRow.order_status,
    riderName: orderRow.rider_name,
    riderPhone: orderRow.rider_phone,
    etaMins: orderRow.eta_mins,
    itemsSubtotal: orderRow.items_subtotal,
    deliveryFee: orderRow.delivery_fee,
    platformFee: orderRow.platform_fee,
    totalAmount: orderRow.total_amount,
    source: orderRow.source,
    createdAt: orderRow.created_at,
    updatedAt: orderRow.updated_at,
    items,
    trackingSteps: ORDER_FLOW.map((step, index) => ({
      key: step,
      label:
        step === 'PLACED'
          ? 'Placed'
          : step === 'PACKED'
          ? 'Packed'
          : step === 'OUT_FOR_DELIVERY'
          ? 'On the Way'
          : 'Delivered',
      completed: currentIdx >= index,
      active: currentIdx === index,
    })),
  };
}

function loadOrderRowByNumber(db: AppDatabase, orderNumber: string) {
  return db.queryOne(
    `SELECT o.*, s.name AS shop_name, a.name AS area_name
     FROM orders o
     JOIN shops s ON s.id = o.shop_id
     JOIN areas a ON a.id = o.area_id
     WHERE o.order_number = ?`,
    [orderNumber]
  );
}

export function loadOrderLinesFromDb(
  db: AppDatabase,
  requestedItems: Array<{ productId: number; quantity: number }>,
  paymentMethod: 'COD' | 'UPI' | 'CARD'
): { lines: PricedLineInput[]; primaryShopId: number; maxEta: number } {
  const merged = new Map<number, number>();
  for (const item of requestedItems) {
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  }

  const lines: PricedLineInput[] = [];
  let primaryShopId = 0;
  let maxEta = 12;

  for (const [productId, quantity] of merged.entries()) {
    const prod = db.queryOne<ProductWithShopRow>(
      `SELECT p.id, p.shop_id, s.area_id, p.name, p.unit_label, p.selling_price, p.stock_qty,
              s.commission_rate, p.cod_eligible, s.cod_enabled, s.upi_enabled, s.delivery_eta_mins
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       WHERE p.id = ? AND s.is_open = 1`,
      [productId]
    );
    if (!prod) {
      throw Object.assign(new Error(`Product #${productId} is unavailable.`), { status: 404 });
    }
    if (prod.stock_qty < quantity) {
      throw Object.assign(new Error(`Insufficient stock for ${prod.name} (left: ${prod.stock_qty}).`), {
        status: 400,
      });
    }
    if (paymentMethod === 'COD' && (!prod.cod_eligible || !prod.cod_enabled)) {
      throw Object.assign(new Error(`${prod.name} is not eligible for Cash on Delivery.`), {
        status: 400,
      });
    }
    if (!primaryShopId) primaryShopId = prod.shop_id;
    if (prod.delivery_eta_mins > maxEta) maxEta = prod.delivery_eta_mins;

    lines.push({
      productId: prod.id,
      productName: prod.name,
      unitLabel: prod.unit_label,
      sellingPrice: prod.selling_price,
      quantity,
      commissionRate: prod.commission_rate,
    });
  }

  return { lines, primaryShopId, maxEta };
}

export function createOrdersRouter(db: AppDatabase): Router {
  const router = Router();

  router.post('/estimate', (req, res) => {
    const parsed = estimateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart estimate request.' });
      return;
    }

    try {
      const { lines } = loadOrderLinesFromDb(db, parsed.data.items, parsed.data.paymentMethod);
      const economics = calculateOrderEconomics(lines, parsed.data.paymentMethod);
      res.json({
        itemsSubtotal: economics.itemsSubtotal,
        deliveryFee: economics.deliveryFee,
        platformFee: economics.platformFee,
        totalAmount: economics.totalAmount,
        freeDeliveryShortfall: economics.freeDeliveryShortfall,
        freeDeliveryThreshold: config.economics.freeDeliveryThreshold,
      });
    } catch (err) {
      const status = (err as { status?: number }).status ?? 400;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  router.post('/', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = placeOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order details.', details: parsed.error.flatten() });
      return;
    }

    const area = db.queryOne<{ id: number; delivery_eta_mins: number }>(
      'SELECT id, delivery_eta_mins FROM areas WHERE id = ? AND is_active = 1',
      [parsed.data.areaId]
    );
    if (!area) {
      res.status(404).json({ error: 'Selected delivery area is unavailable.' });
      return;
    }

    try {
      const orderDto = db.transaction(() => {
        const { lines, primaryShopId, maxEta } = loadOrderLinesFromDb(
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
        const rider = RIDERS[crypto.randomInt(0, RIDERS.length)];
        const isOnline = parsed.data.paymentMethod !== 'COD';
        const paymentStatus = isOnline ? 'PAID' : 'PENDING_COD';
        const paymentRef = isOnline
          ? parsed.data.paymentRef || `${parsed.data.paymentMethod}-${crypto.randomInt(1000000, 9999999)}`
          : null;

        const inserted = db.run(
          `INSERT INTO orders (
            order_number, user_id, shop_id, area_id, delivery_address, contact_mobile,
            payment_method, payment_status, payment_ref, order_status,
            rider_name, rider_phone, eta_mins,
            items_subtotal, delivery_fee, platform_fee, total_amount,
            shop_payout, commission_earned, rider_payout, gateway_fee, net_profit, source
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLACED', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            orderNumber,
            req.user!.sub,
            primaryShopId,
            area.id,
            parsed.data.deliveryAddress,
            parsed.data.contactMobile,
            parsed.data.paymentMethod,
            paymentStatus,
            paymentRef,
            rider.name,
            rider.phone,
            Math.max(area.delivery_eta_mins, maxEta),
            economics.itemsSubtotal,
            economics.deliveryFee,
            economics.platformFee,
            economics.totalAmount,
            economics.shopPayout,
            economics.commissionEarned,
            economics.riderPayout,
            economics.gatewayFee,
            economics.netProfit,
            parsed.data.source,
          ],
          true
        );

        for (const line of economics.items) {
          db.run(
            `INSERT INTO order_items (order_id, product_id, product_name, unit_label, quantity, unit_price, line_total, shop_payout_line, commission_line)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              inserted.lastInsertRowid,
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

        logAudit(db, req.user!.sub, 'ORDER_PLACED', req.ip, `${orderNumber} (${parsed.data.paymentMethod})`);

        const createdRow = loadOrderRowByNumber(db, orderNumber)!;
        return buildCustomerOrderDto(db, createdRow);
      });

      res.status(201).json({ order: orderDto });
    } catch (err) {
      const status = (err as { status?: number }).status ?? 400;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db.queryAll(
      `SELECT o.*, s.name AS shop_name, a.name AS area_name
       FROM orders o
       JOIN shops s ON s.id = o.shop_id
       JOIN areas a ON a.id = o.area_id
       WHERE o.user_id = ?
       ORDER BY o.id DESC`,
      [req.user!.sub]
    );
    res.json({ orders: rows.map((row) => buildCustomerOrderDto(db, row)) });
  });

  router.get('/:orderNumber', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = loadOrderRowByNumber(db, req.params.orderNumber);
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (Number(row.user_id) !== req.user!.sub && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'You are not authorized to view this order.' });
      return;
    }
    res.json({ order: buildCustomerOrderDto(db, row) });
  });

  // Non-production live tracking demo helper for testing step transitions on own order
  router.post('/:orderNumber/demo-advance', requireAuth, (req: AuthenticatedRequest, res) => {
    if (config.nodeEnv === 'production' && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Only admins/riders can advance orders in production.' });
      return;
    }

    const row = loadOrderRowByNumber(db, req.params.orderNumber);
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (Number(row.user_id) !== req.user!.sub && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const idx = ORDER_FLOW.indexOf(row.order_status as (typeof ORDER_FLOW)[number]);
    if (idx === -1 || idx >= ORDER_FLOW.length - 1) {
      res.json({ order: buildCustomerOrderDto(db, row) });
      return;
    }

    const nextStatus = ORDER_FLOW[idx + 1];
    const nextEta =
      nextStatus === 'PACKED' ? 9 : nextStatus === 'OUT_FOR_DELIVERY' ? 5 : 0;
    const nextPaymentStatus =
      nextStatus === 'DELIVERED' && row.payment_method === 'COD'
        ? 'PAID'
        : String(row.payment_status);

    db.run(
      `UPDATE orders SET order_status = ?, eta_mins = ?, payment_status = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [nextStatus, nextEta, nextPaymentStatus, Number(row.id)]
    );

    const updated = loadOrderRowByNumber(db, req.params.orderNumber)!;
    res.json({ order: buildCustomerOrderDto(db, updated) });
  });

  return router;
}
