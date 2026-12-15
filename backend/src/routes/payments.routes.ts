import { Router } from 'express';
import { z } from 'zod';
import type { AppDatabase } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { createPaymentIntent, verifyRazorpaySignature } from '../services/providers.js';
import { calculateOrderEconomics } from '../utils/economics.js';
import { loadCouponByCode, loadOrderLinesFromDb } from './orders.routes.js';

const createIntentSchema = z.object({
  paymentMethod: z.enum(['UPI', 'CARD']),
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

const verifyPaymentSchema = z.object({
  provider: z.enum(['BUILT_IN_SANDBOX', 'RAZORPAY']),
  intentId: z.string().min(4),
  paymentId: z.string().optional(),
  signature: z.string().optional(),
});

export function createPaymentsRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(requireAuth);

  router.post('/create-intent', async (req: AuthenticatedRequest, res) => {
    const parsed = createIntentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment intent payload.' });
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

      const intent = await createPaymentIntent({
        amountInr: economics.totalAmount,
        method: parsed.data.paymentMethod,
        receipt: `rcpt_${req.user!.sub}_${Date.now()}`,
      });

      res.json({
        intent,
        totalAmount: economics.totalAmount,
      });
    } catch (err) {
      const status = (err as { status?: number }).status ?? 400;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  router.post('/verify', (req, res) => {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment verification payload.' });
      return;
    }

    if (parsed.data.provider === 'RAZORPAY') {
      const ok = verifyRazorpaySignature(
        parsed.data.intentId,
        parsed.data.paymentId ?? '',
        parsed.data.signature ?? ''
      );
      if (!ok) {
        res.status(400).json({ verified: false, error: 'Payment signature mismatch.' });
        return;
      }
      res.json({ verified: true, paymentRef: parsed.data.paymentId || parsed.data.intentId });
      return;
    }

    res.json({ verified: true, paymentRef: parsed.data.intentId });
  });

  return router;
}
