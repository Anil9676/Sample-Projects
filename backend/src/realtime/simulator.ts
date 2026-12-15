import { config } from '../config.js';
import type { AppDatabase } from '../db/database.js';
import type { RealtimeBroker } from './broker.js';

export interface ActiveOrderRow extends Record<string, unknown> {
  id: number;
  order_number: string;
  user_id: number;
  shop_id: number;
  area_id: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  sub_status: string;
  eta_mins: number;
  rider_id: number | null;
  rider_name: string;
  rider_progress: number;
  shop_lat: number | null;
  shop_lng: number | null;
  dest_lat: number | null;
  dest_lng: number | null;
  rider_lat: number | null;
  rider_lng: number | null;
  auto_progress: number;
}

export type OrderDtoBuilder = (db: AppDatabase, orderRow: Record<string, unknown>) => unknown;

/**
 * Computes interpolated GPS coordinates between shop and destination with a realistic
 * two-leg city street turn so rider movement feels authentic on the live map.
 */
export function interpolateRiderCoords(
  shopLat: number,
  shopLng: number,
  destLat: number,
  destLng: number,
  progressPercent: number
): { lat: number; lng: number } {
  const t = Math.max(0, Math.min(1, progressPercent / 100));
  // Mid-way corner point simulates a right-angle city road turn
  const cornerLat = shopLat + (destLat - shopLat) * 0.55;
  const cornerLng = shopLng + (destLng - shopLng) * 0.25;

  let lat: number;
  let lng: number;
  if (t <= 0.5) {
    const legT = t / 0.5;
    lat = shopLat + (cornerLat - shopLat) * legT;
    lng = shopLng + (cornerLng - shopLng) * legT;
  } else {
    const legT = (t - 0.5) / 0.5;
    lat = cornerLat + (destLat - cornerLat) * legT;
    lng = cornerLng + (destLng - cornerLng) * legT;
  }
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

export class RealtimeOrderSimulator {
  private timer: ReturnType<typeof setInterval> | null = null;
  private globalEnabled: boolean;

  constructor(
    private readonly db: AppDatabase,
    private readonly broker: RealtimeBroker,
    private readonly buildOrderDto: OrderDtoBuilder
  ) {
    this.globalEnabled = config.realtime.autoSimulateOrders;
  }

  isRunning(): boolean {
    return this.globalEnabled;
  }

  setEnabled(enabled: boolean): void {
    this.globalEnabled = enabled;
    this.broker.emitAdminEvent('admin:simulator:state', { enabled });
  }

  start(): void {
    if (this.timer || config.nodeEnv === 'test') return;
    this.timer = setInterval(() => {
      if (!this.globalEnabled) return;
      this.tickAllActiveOrders();
    }, config.realtime.tickIntervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  tickAllActiveOrders(): void {
    const activeOrders = this.db.queryAll<ActiveOrderRow>(
      `SELECT * FROM orders
       WHERE auto_progress = 1
         AND delivery_mode = 'EXPRESS'
         AND order_status IN ('PLACED', 'PACKED', 'OUT_FOR_DELIVERY')`
    );

    for (const order of activeOrders) {
      this.advanceSingleTick(order);
    }
  }

  advanceSingleTick(order: ActiveOrderRow): void {
    let nextStatus = order.order_status;
    let nextSub = order.sub_status || 'CONFIRMED';
    let nextProgress = Number(order.rider_progress ?? 10);
    let nextEta = Number(order.eta_mins ?? 10);
    let nextPaymentStatus = order.payment_status;

    if (order.order_status === 'PLACED') {
      if (nextProgress < 24) {
        nextSub = 'PICKING_ITEMS';
        nextProgress = 24;
        nextEta = Math.max(8, nextEta - 1);
      } else {
        nextStatus = 'PACKED';
        nextSub = 'RIDER_ASSIGNED';
        nextProgress = 38;
        nextEta = Math.max(6, nextEta - 1);
      }
    } else if (order.order_status === 'PACKED') {
      if (nextProgress < 46) {
        nextSub = 'QUALITY_CHECK';
        nextProgress = 46;
      } else {
        nextStatus = 'OUT_FOR_DELIVERY';
        nextSub = 'PICKED_UP';
        nextProgress = 56;
        nextEta = Math.max(4, Math.min(nextEta, 6));
      }
    } else if (order.order_status === 'OUT_FOR_DELIVERY') {
      if (nextProgress < 96) {
        nextProgress = Math.min(100, nextProgress + 14);
        if (nextProgress >= 95) {
          nextSub = 'ARRIVED';
          nextEta = 1;
        } else if (nextProgress >= 80) {
          nextSub = 'NEARBY';
          nextEta = 2;
        } else {
          nextSub = 'PICKED_UP';
          nextEta = Math.max(2, nextEta - 1);
        }
      } else {
        nextStatus = 'DELIVERED';
        nextSub = 'DELIVERED';
        nextProgress = 100;
        nextEta = 0;
        if (order.payment_method === 'COD') {
          nextPaymentStatus = 'PAID';
        }
      }
    }

    const shopLat = Number(order.shop_lat ?? 12.9748);
    const shopLng = Number(order.shop_lng ?? 77.6365);
    const destLat = Number(order.dest_lat ?? 12.9805);
    const destLng = Number(order.dest_lng ?? 77.6448);

    const routeRatio =
      nextStatus === 'PLACED' || nextStatus === 'PACKED'
        ? 0
        : nextStatus === 'DELIVERED'
        ? 100
        : Math.max(0, ((nextProgress - 46) / 54) * 100);

    const coords = interpolateRiderCoords(shopLat, shopLng, destLat, destLng, routeRatio);

    this.db.run(
      `UPDATE orders
       SET order_status = ?, sub_status = ?, rider_progress = ?, eta_mins = ?,
           payment_status = ?, rider_lat = ?, rider_lng = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        nextStatus,
        nextSub,
        nextProgress,
        nextEta,
        nextPaymentStatus,
        coords.lat,
        coords.lng,
        order.id,
      ]
    );

    if (order.rider_id) {
      this.db.run(
        `UPDATE riders SET current_lat = ?, current_lng = ?, status = ? WHERE id = ?`,
        [
          coords.lat,
          coords.lng,
          nextStatus === 'DELIVERED' ? 'AVAILABLE' : 'BUSY',
          order.rider_id,
        ]
      );
    }

    const freshRow = this.db.queryOne(
      `SELECT o.*, s.name AS shop_name, a.name AS area_name
       FROM orders o
       JOIN shops s ON s.id = o.shop_id
       JOIN areas a ON a.id = o.area_id
       WHERE o.id = ?`,
      [order.id]
    );
    if (freshRow) {
      const dto = this.buildOrderDto(this.db, freshRow);
      this.broker.emitOrderUpdate(order.user_id, 'order:updated', dto);
    }
  }
}
