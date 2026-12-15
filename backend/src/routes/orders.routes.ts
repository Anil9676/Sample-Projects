import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import type { AppDatabase } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import type { RealtimeBroker } from '../realtime/broker.js';
import { interpolateRiderCoords } from '../realtime/simulator.js';
import { calculateOrderEconomics, type CouponInput, type PricedLineInput } from '../utils/economics.js';
import { logAudit } from '../utils/security.js';

const ORDER_FLOW = ['PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

const FALLBACK_RIDERS = [
  { name: 'Ramesh', phone: '9845011223' },
  { name: 'Suresh', phone: '9845099887' },
  { name: 'Kiran', phone: '9845044556' },
  { name: 'Venkat', phone: '9845077331' },
];

const estimateSchema = z.object({
  paymentMethod: z.enum(['COD', 'UPI', 'CARD']).default('COD'),
  deliveryMode: z.enum(['EXPRESS', 'SCHEDULED']).default('EXPRESS'),
  couponCode: z.string().trim().max(32).optional(),
  riderTip: z.number().min(0).max(500).default(0),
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
  deliveryMode: z.enum(['EXPRESS', 'SCHEDULED']).default('EXPRESS'),
  deliverySlot: z.string().trim().max(80).optional(),
  deliveryInstructions: z.string().trim().max(200).optional(),
  riderTip: z.number().min(0).max(500).default(0),
  couponCode: z.string().trim().max(32).optional(),
  destLat: z.number().optional(),
  destLng: z.number().optional(),
  autoProgress: z.boolean().optional(),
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
  mrp: number;
  stock_qty: number;
  commission_rate: number;
  cod_eligible: number;
  cod_enabled: number;
  upi_enabled: number;
  delivery_eta_mins: number;
  shop_lat: number;
  shop_lng: number;
}

export function loadCouponByCode(db: AppDatabase, rawCode?: string | null): CouponInput | null {
  const code = rawCode?.trim().toUpperCase();
  if (!code) return null;
  const row = db.queryOne<{
    code: string;
    discount_type: 'FLAT' | 'PERCENT' | 'FREE_DELIVERY';
    discount_value: number;
    max_discount: number;
    min_order_amount: number;
  }>(
    `SELECT code, discount_type, discount_value, max_discount, min_order_amount
     FROM coupons WHERE UPPER(code) = ? AND is_active = 1`,
    [code]
  );
  if (!row) return null;
  return {
    code: row.code,
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    maxDiscount: Number(row.max_discount),
    minOrderAmount: Number(row.min_order_amount),
  };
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
    subStatus: orderRow.sub_status || 'CONFIRMED',
    deliveryMode: orderRow.delivery_mode || 'EXPRESS',
    deliverySlot: orderRow.delivery_slot || 'Express 10-12 mins',
    deliveryInstructions: orderRow.delivery_instructions || '',
    riderTip: Number(orderRow.rider_tip ?? 0),
    couponCode: orderRow.coupon_code ?? null,
    discountAmount: Number(orderRow.discount_amount ?? 0),
    riderName: orderRow.rider_name,
    riderPhone: orderRow.rider_phone,
    etaMins: orderRow.eta_mins,
    riderProgress: Number(orderRow.rider_progress ?? 10),
    riderLat: orderRow.rider_lat ? Number(orderRow.rider_lat) : null,
    riderLng: orderRow.rider_lng ? Number(orderRow.rider_lng) : null,
    shopLat: orderRow.shop_lat ? Number(orderRow.shop_lat) : null,
    shopLng: orderRow.shop_lng ? Number(orderRow.shop_lng) : null,
    destLat: orderRow.dest_lat ? Number(orderRow.dest_lat) : null,
    destLng: orderRow.dest_lng ? Number(orderRow.dest_lng) : null,
    deliveryOtp: orderRow.delivery_otp || '4821',
    autoProgress: Boolean(orderRow.auto_progress ?? 1),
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

export function loadOrderRowByNumber(db: AppDatabase, orderNumber: string) {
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
): { lines: PricedLineInput[]; primaryShopId: number; maxEta: number; shopLat: number; shopLng: number } {
  const merged = new Map<number, number>();
  for (const item of requestedItems) {
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  }

  const lines: PricedLineInput[] = [];
  let primaryShopId = 0;
  let maxEta = 10;
  let shopLat = 12.9748;
  let shopLng = 77.6365;

  for (const [productId, quantity] of merged.entries()) {
    const prod = db.queryOne<ProductWithShopRow>(
      `SELECT p.id, p.shop_id, s.area_id, p.name, p.unit_label, p.selling_price, p.mrp, p.stock_qty,
              s.commission_rate, p.cod_eligible, s.cod_enabled, s.upi_enabled, s.delivery_eta_mins,
              s.lat AS shop_lat, s.lng AS shop_lng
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
    if (!primaryShopId) {
      primaryShopId = prod.shop_id;
      shopLat = Number(prod.shop_lat || 12.9748);
      shopLng = Number(prod.shop_lng || 77.6365);
    }
    if (prod.delivery_eta_mins > maxEta) maxEta = prod.delivery_eta_mins;

    lines.push({
      productId: prod.id,
      productName: prod.name,
      unitLabel: prod.unit_label,
      sellingPrice: prod.selling_price,
      mrp: prod.mrp,
      quantity,
      commissionRate: prod.commission_rate,
    });
  }

  return { lines, primaryShopId, maxEta, shopLat, shopLng };
}

export function createOrdersRouter(db: AppDatabase, broker?: RealtimeBroker): Router {
  const router = Router();

  router.post('/estimate', (req, res) => {
    const parsed = estimateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart estimate request.' });
      return;
    }

    try {
      const { lines } = loadOrderLinesFromDb(db, parsed.data.items, parsed.data.paymentMethod);
      const coupon = parsed.data.couponCode ? loadCouponByCode(db, parsed.data.couponCode) : null;
      const economics = calculateOrderEconomics(lines, parsed.data.paymentMethod, {
        deliveryMode: parsed.data.deliveryMode,
        riderTip: parsed.data.riderTip,
        coupon,
      });

      let couponMessage: string | null = null;
      if (parsed.data.couponCode) {
        if (!coupon) {
          couponMessage = 'Invalid or expired coupon code.';
        } else if (!economics.couponCode) {
          couponMessage = `Add ₹${Math.max(1, Math.ceil((coupon.minOrderAmount ?? 0) - economics.itemsSubtotal))} more to apply ${coupon.code}.`;
        } else {
          couponMessage = `${coupon.code} applied!`;
        }
      }

      res.json({
        itemsSubtotal: economics.itemsSubtotal,
        mrpSavings: economics.mrpSavings,
        discountAmount: economics.discountAmount,
        couponCode: economics.couponCode,
        couponMessage,
        deliveryFee: economics.deliveryFee,
        platformFee: economics.platformFee,
        riderTip: economics.riderTip,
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

    const area = db.queryOne<{
      id: number;
      delivery_eta_mins: number;
      center_lat: number;
      center_lng: number;
    }>(
      'SELECT id, delivery_eta_mins, center_lat, center_lng FROM areas WHERE id = ? AND is_active = 1',
      [parsed.data.areaId]
    );
    if (!area) {
      res.status(404).json({ error: 'Selected delivery area is unavailable.' });
      return;
    }

    try {
      const stockUpdates: Array<{ productId: number; stockQty: number }> = [];

      const orderDto = db.transaction(() => {
        const { lines, primaryShopId, maxEta, shopLat, shopLng } = loadOrderLinesFromDb(
          db,
          parsed.data.items,
          parsed.data.paymentMethod
        );
        const coupon = parsed.data.couponCode ? loadCouponByCode(db, parsed.data.couponCode) : null;
        const economics = calculateOrderEconomics(lines, parsed.data.paymentMethod, {
          deliveryMode: parsed.data.deliveryMode,
          riderTip: parsed.data.riderTip,
          coupon,
        });

        for (const item of economics.items) {
          db.run(
            'UPDATE products SET stock_qty = stock_qty - ? WHERE id = ? AND stock_qty >= ?',
            [item.quantity, item.productId, item.quantity],
            true
          );
          const updatedProd = db.queryOne<{ stock_qty: number }>(
            'SELECT stock_qty FROM products WHERE id = ?',
            [item.productId]
          );
          if (updatedProd) {
            stockUpdates.push({ productId: item.productId, stockQty: Number(updatedProd.stock_qty) });
          }
        }

        const riderRow = db.queryOne<{ id: number; name: string; phone: string }>(
          `SELECT id, name, phone FROM riders
           WHERE status != 'OFFLINE'
           ORDER BY (area_id = ?) DESC, (status = 'AVAILABLE') DESC, id ASC LIMIT 1`,
          [area.id]
        );
        const fallbackRider = FALLBACK_RIDERS[crypto.randomInt(0, FALLBACK_RIDERS.length)];
        const riderId = riderRow?.id ?? null;
        const riderName = riderRow?.name ?? fallbackRider.name;
        const riderPhone = riderRow?.phone ?? fallbackRider.phone;

        const orderNumber = `QC-${crypto.randomInt(3000, 9999)}`;
        const isOnline = parsed.data.paymentMethod !== 'COD';
        const paymentStatus = isOnline ? 'PAID' : 'PENDING_COD';
        const paymentRef = isOnline
          ? parsed.data.paymentRef || `${parsed.data.paymentMethod}-${crypto.randomInt(1000000, 9999999)}`
          : null;

        const destLat = parsed.data.destLat ?? Number((Number(area.center_lat) + 0.0052).toFixed(6));
        const destLng = parsed.data.destLng ?? Number((Number(area.center_lng) + 0.0064).toFixed(6));
        const deliveryOtp = String(crypto.randomInt(1000, 9999));
        const deliverySlot =
          parsed.data.deliverySlot ||
          (parsed.data.deliveryMode === 'SCHEDULED'
            ? 'Today, 5:00 PM - 7:00 PM'
            : `Express ${Math.max(area.delivery_eta_mins, maxEta)} mins`);
        const autoProgressFlag =
          parsed.data.autoProgress === false
            ? 0
            : parsed.data.deliveryMode === 'EXPRESS'
            ? 1
            : 0;

        const inserted = db.run(
          `INSERT INTO orders (
            order_number, user_id, shop_id, area_id, delivery_address, contact_mobile,
            payment_method, payment_status, payment_ref, order_status, sub_status,
            delivery_mode, delivery_slot, delivery_instructions, rider_tip, coupon_code, discount_amount,
            rider_id, rider_name, rider_phone, eta_mins, rider_progress,
            shop_lat, shop_lng, dest_lat, dest_lng, rider_lat, rider_lng, delivery_otp, auto_progress,
            items_subtotal, delivery_fee, platform_fee, total_amount,
            shop_payout, commission_earned, rider_payout, gateway_fee, net_profit, source
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PLACED', 'CONFIRMED',
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, 12,
            ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
            parsed.data.deliveryMode,
            deliverySlot,
            parsed.data.deliveryInstructions ?? '',
            economics.riderTip,
            economics.couponCode,
            economics.discountAmount,
            riderId,
            riderName,
            riderPhone,
            parsed.data.deliveryMode === 'SCHEDULED' ? 45 : Math.max(area.delivery_eta_mins, maxEta),
            shopLat,
            shopLng,
            destLat,
            destLng,
            shopLat,
            shopLng,
            deliveryOtp,
            autoProgressFlag,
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

        if (riderId) {
          db.run(`UPDATE riders SET status = 'BUSY' WHERE id = ?`, [riderId], true);
        }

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

      if (broker) {
        for (const s of stockUpdates) {
          broker.broadcastCatalog(area.id, 'inventory:updated', {
            productId: s.productId,
            stockQty: s.stockQty,
            areaId: area.id,
          });
        }
        broker.emitOrderUpdate(req.user!.sub, 'order:created', orderDto);
      }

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

  router.post('/:orderNumber/reorder', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = loadOrderRowByNumber(db, req.params.orderNumber);
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (Number(row.user_id) !== req.user!.sub && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }

    const orderItems = db.queryAll<{ product_id: number; quantity: number }>(
      'SELECT product_id, quantity FROM order_items WHERE order_id = ?',
      [Number(row.id)]
    );

    const readyItems: Array<{ product: Record<string, unknown>; quantity: number }> = [];
    for (const oi of orderItems) {
      const prod = db.queryOne(
        `SELECT p.id, p.shop_id AS shopId, s.name AS shopName, s.delivery_eta_mins AS deliveryEtaMins,
                s.rating AS shopRating, s.cod_enabled AS shopCodEnabled,
                p.name, p.category, p.unit_label AS unitLabel,
                p.selling_price AS sellingPrice, p.mrp, p.stock_qty AS stockQty,
                p.image_url AS imageUrl, p.is_organic AS isOrganic, p.cod_eligible AS codEligible,
                p.sku_group AS skuGroup, p.brand, p.description, p.shelf_life AS shelfLife,
                p.badge, p.is_bestseller AS isBestseller
         FROM products p
         JOIN shops s ON s.id = p.shop_id
         WHERE p.id = ? AND s.is_open = 1 AND p.stock_qty > 0`,
        [oi.product_id]
      );
      if (prod) {
        readyItems.push({
          product: prod,
          quantity: Math.min(Number(oi.quantity), Number(prod.stockQty)),
        });
      }
    }

    res.json({ items: readyItems });
  });

  // Live step progression helper (also emits real-time SSE update)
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
    const nextSub =
      nextStatus === 'PACKED'
        ? 'RIDER_ASSIGNED'
        : nextStatus === 'OUT_FOR_DELIVERY'
        ? 'PICKED_UP'
        : 'DELIVERED';
    const nextProgress = nextStatus === 'PACKED' ? 42 : nextStatus === 'OUT_FOR_DELIVERY' ? 76 : 100;
    const nextEta = nextStatus === 'PACKED' ? 8 : nextStatus === 'OUT_FOR_DELIVERY' ? 4 : 0;
    const nextPaymentStatus =
      nextStatus === 'DELIVERED' && row.payment_method === 'COD'
        ? 'PAID'
        : String(row.payment_status);

    const routeRatio = nextStatus === 'PACKED' ? 0 : nextStatus === 'OUT_FOR_DELIVERY' ? 60 : 100;
    const coords = interpolateRiderCoords(
      Number(row.shop_lat ?? 12.9748),
      Number(row.shop_lng ?? 77.6365),
      Number(row.dest_lat ?? 12.9805),
      Number(row.dest_lng ?? 77.6448),
      routeRatio
    );

    db.run(
      `UPDATE orders
       SET order_status = ?, sub_status = ?, rider_progress = ?, eta_mins = ?,
           payment_status = ?, rider_lat = ?, rider_lng = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [nextStatus, nextSub, nextProgress, nextEta, nextPaymentStatus, coords.lat, coords.lng, Number(row.id)]
    );

    if (nextStatus === 'DELIVERED' && row.rider_id) {
      db.run(`UPDATE riders SET status = 'AVAILABLE' WHERE id = ?`, [Number(row.rider_id)]);
    }

    const updated = loadOrderRowByNumber(db, req.params.orderNumber)!;
    const dto = buildCustomerOrderDto(db, updated);
    if (broker) {
      broker.emitOrderUpdate(Number(row.user_id), 'order:updated', dto);
    }
    res.json({ order: dto });
  });

  return router;
}
