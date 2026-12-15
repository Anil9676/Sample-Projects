import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { CallOrderTicket, Order } from '../models/quickcart.models';
import { AuthService } from './auth.service';
import { isStaticPagesHost } from './static-demo';

export interface CatalogInventoryEvent {
  productId: number;
  stockQty: number;
  sellingPrice?: number;
  mrp?: number;
  areaId: number;
}

export interface CatalogShopEvent {
  shopId: number;
  isOpen: boolean;
  areaId: number;
}

export interface OrderRealtimeEvent {
  type: 'order:created' | 'order:updated';
  order: Order;
}

export interface AdminRealtimeEvent {
  type:
    | 'order:created'
    | 'order:updated'
    | 'admin:call_order:created'
    | 'admin:call_order:updated'
    | 'admin:simulator:state';
  payload: {
    order?: Order;
    callOrder?: CallOrderTicket;
    enabled?: boolean;
  };
}

@Injectable({ providedIn: 'root' })
export class RealtimeService implements OnDestroy {
  private readonly auth = inject(AuthService);

  readonly catalogConnected = signal(false);
  readonly orderStreamConnected = signal(false);
  readonly adminStreamConnected = signal(false);

  readonly inventoryUpdated$ = new Subject<CatalogInventoryEvent>();
  readonly shopUpdated$ = new Subject<CatalogShopEvent>();
  readonly orderEvent$ = new Subject<OrderRealtimeEvent>();
  readonly adminEvent$ = new Subject<AdminRealtimeEvent>();

  private catalogController: AbortController | null = null;
  private ordersController: AbortController | null = null;
  private adminController: AbortController | null = null;
  private reconnectTimers: ReturnType<typeof setTimeout>[] = [];
  private destroyed = false;

  private get useStaticDemo(): boolean {
    return isStaticPagesHost() && !environment.apiBaseUrl;
  }

  private resolveUrl(path: string): string {
    return environment.apiBaseUrl
      ? `${environment.apiBaseUrl.replace(/\/$/, '')}${path}`
      : path;
  }

  connectCatalog(areaId: number): void {
    if (this.useStaticDemo || this.destroyed) {
      this.catalogConnected.set(true);
      return;
    }
    this.catalogController?.abort();
    const controller = new AbortController();
    this.catalogController = controller;

    this.listenSseStream(
      this.resolveUrl(`/api/realtime/catalog-stream?areaId=${areaId}`),
      controller.signal,
      undefined,
      () => this.catalogConnected.set(true),
      (event, data) => {
        if (event === 'inventory:updated' && data) {
          this.inventoryUpdated$.next(data as CatalogInventoryEvent);
        } else if (event === 'shop:updated' && data) {
          this.shopUpdated$.next(data as CatalogShopEvent);
        }
      },
      () => {
        this.catalogConnected.set(false);
        if (!controller.signal.aborted && !this.destroyed) {
          this.scheduleReconnect(() => this.connectCatalog(areaId), 3000);
        }
      }
    );
  }

  connectUserOrders(): void {
    if (this.useStaticDemo || this.destroyed) {
      this.orderStreamConnected.set(true);
      return;
    }
    const token = this.auth.accessToken();
    if (!token) {
      this.disconnectUserOrders();
      return;
    }

    this.ordersController?.abort();
    const controller = new AbortController();
    this.ordersController = controller;

    this.listenSseStream(
      this.resolveUrl('/api/realtime/orders-stream'),
      controller.signal,
      token,
      () => this.orderStreamConnected.set(true),
      (event, data) => {
        const parsed = data as { order?: Order } | null;
        if ((event === 'order:created' || event === 'order:updated') && parsed?.order) {
          this.orderEvent$.next({ type: event, order: parsed.order });
        }
      },
      () => {
        this.orderStreamConnected.set(false);
        if (!controller.signal.aborted && !this.destroyed && this.auth.isAuthenticated()) {
          this.scheduleReconnect(() => this.connectUserOrders(), 3500);
        }
      }
    );
  }

  disconnectUserOrders(): void {
    this.ordersController?.abort();
    this.ordersController = null;
    this.orderStreamConnected.set(false);
  }

  connectAdminOps(): void {
    if (this.useStaticDemo || this.destroyed) {
      this.adminStreamConnected.set(true);
      return;
    }
    const token = this.auth.accessToken();
    if (!token || !this.auth.isAdmin()) return;

    this.adminController?.abort();
    const controller = new AbortController();
    this.adminController = controller;

    this.listenSseStream(
      this.resolveUrl('/api/realtime/admin-stream'),
      controller.signal,
      token,
      () => this.adminStreamConnected.set(true),
      (event, data) => {
        if (
          event === 'order:created' ||
          event === 'order:updated' ||
          event === 'admin:call_order:created' ||
          event === 'admin:call_order:updated' ||
          event === 'admin:simulator:state'
        ) {
          this.adminEvent$.next({
            type: event,
            payload: (data as AdminRealtimeEvent['payload']) ?? {},
          });
        }
      },
      () => {
        this.adminStreamConnected.set(false);
        if (!controller.signal.aborted && !this.destroyed && this.auth.isAdmin()) {
          this.scheduleReconnect(() => this.connectAdminOps(), 3500);
        }
      }
    );
  }

  disconnectAdminOps(): void {
    this.adminController?.abort();
    this.adminController = null;
    this.adminStreamConnected.set(false);
  }

  private scheduleReconnect(fn: () => void, delayMs: number): void {
    const t = setTimeout(fn, delayMs);
    this.reconnectTimers.push(t);
  }

  private async listenSseStream(
    url: string,
    signalAbort: AbortSignal,
    bearerToken: string | undefined,
    onOpen: () => void,
    onEvent: (event: string, data: unknown) => void,
    onClose: () => void
  ): Promise<void> {
    try {
      const headers: Record<string, string> = { Accept: 'text/event-stream' };
      if (bearerToken) {
        headers['Authorization'] = `Bearer ${bearerToken}`;
      }

      const response = await fetch(url, {
        method: 'GET',
        headers,
        signal: signalAbort,
        credentials: 'include',
      });

      if (!response.ok || !response.body) {
        onClose();
        return;
      }

      onOpen();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!signalAbort.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let sepIdx = buffer.indexOf('\n\n');
        while (sepIdx !== -1) {
          const rawBlock = buffer.slice(0, sepIdx);
          buffer = buffer.slice(sepIdx + 2);
          this.parseSseBlock(rawBlock, onEvent);
          sepIdx = buffer.indexOf('\n\n');
        }
      }
    } catch {
      // Aborted or network disconnected
    } finally {
      onClose();
    }
  }

  private parseSseBlock(block: string, onEvent: (event: string, data: unknown) => void): void {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataParts: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataParts.push(line.slice(5).trim());
      }
    }

    if (dataParts.length === 0) return;
    const rawData = dataParts.join('\n');
    try {
      onEvent(eventName, JSON.parse(rawData));
    } catch {
      onEvent(eventName, rawData);
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.catalogController?.abort();
    this.ordersController?.abort();
    this.adminController?.abort();
    for (const t of this.reconnectTimers) clearTimeout(t);
  }
}
