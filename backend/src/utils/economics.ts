import { config } from '../config.js';

export type PaymentMethod = 'COD' | 'UPI' | 'CARD';
export type DeliveryMode = 'EXPRESS' | 'SCHEDULED';

export interface PricedLineInput {
  productId: number;
  productName: string;
  unitLabel: string;
  sellingPrice: number;
  mrp?: number;
  quantity: number;
  commissionRate: number;
}

export interface PricedLineOutput extends PricedLineInput {
  lineTotal: number;
  shopPayoutLine: number;
  commissionLine: number;
}

export interface CouponInput {
  code: string;
  discountType: 'FLAT' | 'PERCENT' | 'FREE_DELIVERY';
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount?: number;
}

export interface OrderEconomicsOptions {
  deliveryMode?: DeliveryMode;
  riderTip?: number;
  coupon?: CouponInput | null;
}

export interface OrderEconomics {
  items: PricedLineOutput[];
  itemsSubtotal: number;
  mrpTotal: number;
  mrpSavings: number;
  discountAmount: number;
  couponCode: string | null;
  deliveryFee: number;
  platformFee: number;
  riderTip: number;
  totalAmount: number;
  shopPayout: number;
  commissionEarned: number;
  riderPayout: number;
  gatewayFee: number;
  netProfit: number;
  profitMarginPercent: number;
  freeDeliveryShortfall: number;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Computes authoritative customer totals and platform profit server-side
 * from verified DB product prices, shop commission rates, coupons, and tips.
 */
export function calculateOrderEconomics(
  lines: PricedLineInput[],
  paymentMethod: PaymentMethod,
  options: OrderEconomicsOptions = {}
): OrderEconomics {
  const pricedLines: PricedLineOutput[] = lines.map((line) => {
    const lineTotal = round2(line.sellingPrice * line.quantity);
    const commissionLine = round2(lineTotal * line.commissionRate);
    const shopPayoutLine = round2(lineTotal - commissionLine);
    return {
      ...line,
      lineTotal,
      commissionLine,
      shopPayoutLine,
    };
  });

  const itemsSubtotal = round2(pricedLines.reduce((sum, item) => sum + item.lineTotal, 0));
  const mrpTotal = round2(
    pricedLines.reduce((sum, item) => sum + (item.mrp ?? item.sellingPrice) * item.quantity, 0)
  );
  const mrpSavings = Math.max(0, round2(mrpTotal - itemsSubtotal));
  const commissionEarned = round2(pricedLines.reduce((sum, item) => sum + item.commissionLine, 0));
  const shopPayout = round2(pricedLines.reduce((sum, item) => sum + item.shopPayoutLine, 0));

  let discountAmount = 0;
  let couponCode: string | null = null;
  let couponFreeDelivery = false;

  if (options.coupon && itemsSubtotal > 0) {
    const minReq = options.coupon.minOrderAmount ?? 0;
    if (itemsSubtotal >= minReq) {
      couponCode = options.coupon.code;
      if (options.coupon.discountType === 'FLAT') {
        discountAmount = Math.min(itemsSubtotal, round2(options.coupon.discountValue));
      } else if (options.coupon.discountType === 'PERCENT') {
        const rawPct = round2((itemsSubtotal * options.coupon.discountValue) / 100);
        const cap = options.coupon.maxDiscount ?? rawPct;
        discountAmount = Math.min(itemsSubtotal, round2(Math.min(rawPct, cap)));
      } else if (options.coupon.discountType === 'FREE_DELIVERY') {
        couponFreeDelivery = true;
      }
    }
  }

  const deliveryMode: DeliveryMode = options.deliveryMode ?? 'EXPRESS';
  const qualifiesFreeDelivery =
    itemsSubtotal >= config.economics.freeDeliveryThreshold ||
    deliveryMode === 'SCHEDULED' ||
    couponFreeDelivery;

  const deliveryFee =
    itemsSubtotal > 0 && !qualifiesFreeDelivery ? config.economics.deliveryFeeFlat : 0;
  const platformFee = itemsSubtotal > 0 ? config.economics.platformFee : 0;
  const riderTip = itemsSubtotal > 0 ? Math.max(0, round2(options.riderTip ?? 0)) : 0;

  const totalAmount = Math.max(
    0,
    round2(itemsSubtotal - discountAmount + deliveryFee + platformFee + riderTip)
  );

  const baseRiderPayout = itemsSubtotal > 0 ? config.economics.riderPayoutPerOrder : 0;
  const riderPayout = round2(baseRiderPayout + riderTip);
  const gatewayFee =
    paymentMethod === 'COD' ? 0 : round2(totalAmount * config.economics.onlineGatewayFeeRate);

  const netProfit = round2(
    commissionEarned + platformFee + deliveryFee - discountAmount - baseRiderPayout - gatewayFee
  );
  const profitMarginPercent = totalAmount > 0 ? round2((netProfit / totalAmount) * 100) : 0;
  const freeDeliveryShortfall =
    deliveryMode === 'SCHEDULED' || couponFreeDelivery || itemsSubtotal >= config.economics.freeDeliveryThreshold
      ? 0
      : round2(config.economics.freeDeliveryThreshold - itemsSubtotal);

  return {
    items: pricedLines,
    itemsSubtotal,
    mrpTotal,
    mrpSavings,
    discountAmount,
    couponCode,
    deliveryFee,
    platformFee,
    riderTip,
    totalAmount,
    shopPayout,
    commissionEarned,
    riderPayout,
    gatewayFee,
    netProfit,
    profitMarginPercent,
    freeDeliveryShortfall,
  };
}
