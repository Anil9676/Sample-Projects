import crypto from 'node:crypto';
import { config } from '../config.js';
import type { AppDatabase } from '../db/database.js';

export interface DeliverySlotOption {
  id: string;
  label: string;
  windowText: string;
  badge: string;
  deliveryFee: number;
  mode: 'EXPRESS' | 'SCHEDULED';
}

export function getDeliverySlots(areaEtaMins: number): DeliverySlotOption[] {
  return [
    {
      id: 'EXPRESS_NOW',
      label: `Express ${areaEtaMins}-${areaEtaMins + 2} mins`,
      windowText: `Arrives in ~${areaEtaMins} mins (Live GPS)`,
      badge: '⚡ Blinkit / Zepto Speed',
      deliveryFee: config.economics.deliveryFeeFlat,
      mode: 'EXPRESS',
    },
    {
      id: 'SLOT_TODAY_5_7',
      label: 'Today, 5:00 PM - 7:00 PM',
      windowText: 'Scheduled Evening Slot • Free Delivery',
      badge: '🕒 BigBasket Slot',
      deliveryFee: 0,
      mode: 'SCHEDULED',
    },
    {
      id: 'SLOT_TODAY_7_9',
      label: 'Today, 7:00 PM - 9:00 PM',
      windowText: 'Scheduled Night Slot • Free Delivery',
      badge: '🕒 Zero Delivery Fee',
      deliveryFee: 0,
      mode: 'SCHEDULED',
    },
    {
      id: 'SLOT_TOMORROW_7_9',
      label: 'Tomorrow, 7:00 AM - 9:00 AM',
      windowText: 'Morning Farm Fresh Slot • Free Delivery',
      badge: '🌿 Morning Harvest',
      deliveryFee: 0,
      mode: 'SCHEDULED',
    },
  ];
}

export function getPublicCapabilities(db: AppDatabase) {
  const coupons = db.queryAll(
    `SELECT id, code, title, description, discount_type AS discountType,
            discount_value AS discountValue, max_discount AS maxDiscount,
            min_order_amount AS minOrderAmount
     FROM coupons WHERE is_active = 1 ORDER BY min_order_amount ASC`
  );

  const hasRazorpay = Boolean(config.integrations.razorpayKeyId && config.integrations.razorpayKeySecret);
  const hasStripe = Boolean(config.integrations.stripePublishableKey && config.integrations.stripeSecretKey);
  const hasGoogleMaps = Boolean(config.integrations.googleMapsApiKey);

  return {
    maps: {
      provider: hasGoogleMaps ? 'GOOGLE_MAPS' : 'INTERACTIVE_LOCAL',
      googleMapsApiKey: hasGoogleMaps ? config.integrations.googleMapsApiKey : null,
    },
    payments: {
      provider: hasRazorpay ? 'RAZORPAY' : hasStripe ? 'STRIPE' : 'BUILT_IN_SANDBOX',
      razorpayKeyId: hasRazorpay ? config.integrations.razorpayKeyId : null,
      stripePublishableKey: hasStripe ? config.integrations.stripePublishableKey : null,
      supportedMethods: ['COD', 'UPI', 'CARD'],
    },
    realtime: {
      transport: 'SSE',
      autoSimulationActive: config.realtime.autoSimulateOrders,
    },
    coupons,
    freeDeliveryThreshold: config.economics.freeDeliveryThreshold,
    deliveryFeeFlat: config.economics.deliveryFeeFlat,
    platformFee: config.economics.platformFee,
  };
}

export async function createPaymentIntent(params: {
  amountInr: number;
  method: 'UPI' | 'CARD';
  receipt: string;
}) {
  const amountPaise = Math.max(100, Math.round(params.amountInr * 100));

  if (config.integrations.razorpayKeyId && config.integrations.razorpayKeySecret) {
    const auth = Buffer.from(
      `${config.integrations.razorpayKeyId}:${config.integrations.razorpayKeySecret}`
    ).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: params.receipt,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Razorpay order creation failed: ${errText}`);
    }

    const rzpOrder = (await response.json()) as { id: string; amount: number; currency: string };
    return {
      provider: 'RAZORPAY' as const,
      intentId: rzpOrder.id,
      keyId: config.integrations.razorpayKeyId,
      amountPaise: rzpOrder.amount,
      currency: rzpOrder.currency,
      upiDeepLink: null,
    };
  }

  // Built-in local/sandbox instant payment intent (works with zero API keys)
  const intentId = `${params.method === 'UPI' ? 'QC-UPI' : 'QC-CARD'}-${crypto.randomInt(100000, 999999)}`;
  const upiDeepLink =
    params.method === 'UPI'
      ? `upi://pay?pa=quickcart@okicici&pn=QuickCart%20Express&am=${params.amountInr.toFixed(2)}&cu=INR&tn=${encodeURIComponent(intentId)}`
      : null;

  return {
    provider: 'BUILT_IN_SANDBOX' as const,
    intentId,
    keyId: null,
    amountPaise,
    currency: 'INR',
    upiDeepLink,
  };
}

export function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string): boolean {
  if (!config.integrations.razorpayKeySecret) return true;
  const expected = crypto
    .createHmac('sha256', config.integrations.razorpayKeySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const bufA = Buffer.from(expected);
  const bufB = Buffer.from(signature);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
