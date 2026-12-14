import { config } from '../config.js';

export type PaymentMethod = 'COD' | 'UPI' | 'CARD';

export interface PricedLineInput {
  productId: number;
  productName: string;
  unitLabel: string;
  sellingPrice: number;
  quantity: number;
  commissionRate: number;
}

export interface PricedLineOutput extends PricedLineInput {
  lineTotal: number;
  shopPayoutLine: number;
  commissionLine: number;
}

export interface OrderEconomics {
  items: PricedLineOutput[];
  itemsSubtotal: number;
  deliveryFee: number;
  platformFee: number;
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
 * from verified DB product prices and shop commission rates.
 */
export function calculateOrderEconomics(
  lines: PricedLineInput[],
  paymentMethod: PaymentMethod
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
  const commissionEarned = round2(pricedLines.reduce((sum, item) => sum + item.commissionLine, 0));
  const shopPayout = round2(pricedLines.reduce((sum, item) => sum + item.shopPayoutLine, 0));

  const qualifiesFreeDelivery = itemsSubtotal >= config.economics.freeDeliveryThreshold;
  const deliveryFee = itemsSubtotal > 0 && !qualifiesFreeDelivery ? config.economics.deliveryFeeFlat : 0;
  const platformFee = itemsSubtotal > 0 ? config.economics.platformFee : 0;
  const totalAmount = round2(itemsSubtotal + deliveryFee + platformFee);

  const riderPayout = itemsSubtotal > 0 ? config.economics.riderPayoutPerOrder : 0;
  const gatewayFee =
    paymentMethod === 'COD' ? 0 : round2(totalAmount * config.economics.onlineGatewayFeeRate);

  const netProfit = round2(
    commissionEarned + platformFee + deliveryFee - riderPayout - gatewayFee
  );
  const profitMarginPercent = totalAmount > 0 ? round2((netProfit / totalAmount) * 100) : 0;
  const freeDeliveryShortfall = qualifiesFreeDelivery
    ? 0
    : round2(config.economics.freeDeliveryThreshold - itemsSubtotal);

  return {
    items: pricedLines,
    itemsSubtotal,
    deliveryFee,
    platformFee,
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
