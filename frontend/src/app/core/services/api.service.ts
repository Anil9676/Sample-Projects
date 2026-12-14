import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { of, type Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  AdminProfitSummaryResponse,
  Area,
  CallOrderTicket,
  CatalogResponse,
  Order,
  OrderStatus,
  PaymentMethod,
  SearchMode,
} from '../models/quickcart.models';
import {
  STATIC_AREAS,
  STATIC_CALL_ORDERS,
  STATIC_ORDERS,
  STATIC_PRODUCTS,
  buildStaticProfitSummary,
  filterStaticCatalog,
  isStaticPagesHost,
} from './static-demo';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private demoOrders: Order[] = [...STATIC_ORDERS];
  private demoCallOrders: CallOrderTicket[] = [...STATIC_CALL_ORDERS];

  private get useStaticDemo(): boolean {
    return isStaticPagesHost() && !environment.apiBaseUrl;
  }

  getAreas(): Observable<{ areas: Area[] }> {
    if (this.useStaticDemo) return of({ areas: STATIC_AREAS });
    return this.http.get<{ areas: Area[] }>('/api/areas');
  }

  getCatalog(filters: {
    areaId?: number | null;
    q?: string;
    searchMode?: SearchMode;
    category?: string;
    shopId?: number | null;
    under50?: boolean;
    codOnly?: boolean;
    organicOnly?: boolean;
    sort?: string;
  }): Observable<CatalogResponse> {
    if (this.useStaticDemo) {
      return of(filterStaticCatalog(filters));
    }

    let params = new HttpParams();
    if (filters.areaId) params = params.set('areaId', String(filters.areaId));
    if (filters.q) params = params.set('q', filters.q);
    if (filters.searchMode) params = params.set('searchMode', filters.searchMode);
    if (filters.category && filters.category !== 'All Items' && filters.category !== 'Local Shops') {
      params = params.set('category', filters.category);
    }
    if (filters.shopId) params = params.set('shopId', String(filters.shopId));
    if (filters.under50) params = params.set('under50', 'true');
    if (filters.codOnly) params = params.set('codOnly', 'true');
    if (filters.organicOnly) params = params.set('organicOnly', 'true');
    if (filters.sort) params = params.set('sort', filters.sort);

    return this.http.get<CatalogResponse>('/api/catalog', { params });
  }

  placeOrder(payload: {
    areaId: number;
    deliveryAddress: string;
    contactMobile: string;
    paymentMethod: PaymentMethod;
    paymentRef?: string;
    source: 'WEB' | 'MOBILE';
    items: Array<{ productId: number; quantity: number }>;
  }): Observable<{ order: Order }> {
    if (this.useStaticDemo) {
      const orderItems = payload.items.map((item) => {
        const p = STATIC_PRODUCTS.find((prod) => prod.id === item.productId) ?? STATIC_PRODUCTS[0];
        return {
          productId: p.id,
          productName: p.name,
          unitLabel: p.unitLabel,
          quantity: item.quantity,
          unitPrice: p.sellingPrice,
          lineTotal: p.sellingPrice * item.quantity,
        };
      });
      const sub = orderItems.reduce((s, x) => s + x.lineTotal, 0);
      const delFee = sub >= 199 ? 0 : 20;
      const area = STATIC_AREAS.find((a) => a.id === payload.areaId) ?? STATIC_AREAS[0];
      const created: Order = {
        id: this.demoOrders.length + 1,
        orderNumber: `QC-${Math.floor(3000 + Math.random() * 6000)}`,
        shopId: 1,
        shopName: 'FreshMart',
        areaId: area.id,
        areaName: area.name,
        deliveryAddress: payload.deliveryAddress,
        contactMobile: payload.contactMobile,
        paymentMethod: payload.paymentMethod,
        paymentStatus: payload.paymentMethod === 'COD' ? 'PENDING_COD' : 'PAID',
        paymentRef: payload.paymentRef ?? null,
        orderStatus: 'PLACED',
        riderName: 'Ramesh',
        riderPhone: '9845011223',
        etaMins: area.deliveryEtaMins,
        itemsSubtotal: sub,
        deliveryFee: delFee,
        platformFee: 5,
        totalAmount: sub + delFee + 5,
        source: payload.source,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        items: orderItems,
        trackingSteps: [
          { key: 'PLACED', label: 'Placed', completed: true, active: true },
          { key: 'PACKED', label: 'Packed', completed: false, active: false },
          { key: 'OUT_FOR_DELIVERY', label: 'On the Way', completed: false, active: false },
          { key: 'DELIVERED', label: 'Delivered', completed: false, active: false },
        ],
      };
      this.demoOrders = [created, ...this.demoOrders];
      return of({ order: created });
    }

    return this.http.post<{ order: Order }>('/api/orders', payload);
  }

  getMyOrders(): Observable<{ orders: Order[] }> {
    if (this.useStaticDemo) return of({ orders: this.demoOrders });
    return this.http.get<{ orders: Order[] }>('/api/orders');
  }

  getOrderByNumber(orderNumber: string): Observable<{ order: Order }> {
    if (this.useStaticDemo) {
      return of({
        order: this.demoOrders.find((o) => o.orderNumber === orderNumber) ?? this.demoOrders[0],
      });
    }
    return this.http.get<{ order: Order }>(`/api/orders/${encodeURIComponent(orderNumber)}`);
  }

  advanceDemoOrder(orderNumber: string): Observable<{ order: Order }> {
    if (this.useStaticDemo) {
      const flow: OrderStatus[] = ['PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
      const target = this.demoOrders.find((o) => o.orderNumber === orderNumber);
      if (target) {
        const idx = flow.indexOf(target.orderStatus);
        const nextStatus = idx >= 0 && idx < flow.length - 1 ? flow[idx + 1] : target.orderStatus;
        target.orderStatus = nextStatus;
        target.etaMins = nextStatus === 'PACKED' ? 9 : nextStatus === 'OUT_FOR_DELIVERY' ? 5 : 0;
        const nextIdx = flow.indexOf(nextStatus);
        target.trackingSteps = flow.map((step, i) => ({
          key: step,
          label:
            step === 'PLACED'
              ? 'Placed'
              : step === 'PACKED'
              ? 'Packed'
              : step === 'OUT_FOR_DELIVERY'
              ? 'On the Way'
              : 'Delivered',
          completed: nextIdx >= i,
          active: nextIdx === i,
        }));
      }
      return of({ order: target ?? this.demoOrders[0] });
    }

    return this.http.post<{ order: Order }>(
      `/api/orders/${encodeURIComponent(orderNumber)}/demo-advance`,
      {}
    );
  }

  createCallOrder(payload: {
    customerName: string;
    contactMobile: string;
    areaId: number;
    preferredShopId?: number | null;
    requestedItemsText: string;
    paymentPreference: 'COD' | 'UPI';
    notes?: string;
  }): Observable<{
    ticketNumber: string;
    status: string;
    helplineNumber: string;
    estimatedCallbackMins: number;
    message: string;
  }> {
    if (this.useStaticDemo) {
      const ticketNumber = `CALL-${Math.floor(200 + Math.random() * 700)}`;
      const area = STATIC_AREAS.find((a) => a.id === payload.areaId) ?? STATIC_AREAS[0];
      this.demoCallOrders = [
        {
          id: this.demoCallOrders.length + 1,
          ticketNumber,
          customerName: payload.customerName,
          contactMobile: payload.contactMobile,
          areaId: area.id,
          areaName: area.name,
          preferredShopId: payload.preferredShopId ?? null,
          preferredShopName: null,
          requestedItemsText: payload.requestedItemsText,
          paymentPreference: payload.paymentPreference,
          status: 'PENDING_CALLBACK',
          notes: '',
          linkedOrderNumber: null,
          createdAt: new Date().toISOString(),
        },
        ...this.demoCallOrders,
      ];
      return of({
        ticketNumber,
        status: 'PENDING_CALLBACK',
        helplineNumber: '+91 98765 01234',
        estimatedCallbackMins: 2,
        message: 'Callback ticket created (Static Demo).',
      });
    }

    return this.http.post<{
      ticketNumber: string;
      status: string;
      helplineNumber: string;
      estimatedCallbackMins: number;
      message: string;
    }>('/api/call-orders', payload);
  }

  getMyCallOrders(): Observable<{ callOrders: CallOrderTicket[] }> {
    if (this.useStaticDemo) return of({ callOrders: this.demoCallOrders });
    return this.http.get<{ callOrders: CallOrderTicket[] }>('/api/call-orders/my');
  }

  getAdminProfitSummary(): Observable<AdminProfitSummaryResponse> {
    if (this.useStaticDemo) return of(buildStaticProfitSummary());
    return this.http.get<AdminProfitSummaryResponse>('/api/admin/profit-summary');
  }

  updateAdminOrderStatus(
    orderId: number,
    orderStatus: OrderStatus
  ): Observable<{ message: string; orderStatus: OrderStatus; etaMins: number }> {
    if (this.useStaticDemo) return of({ message: 'Updated', orderStatus, etaMins: 5 });
    return this.http.patch<{ message: string; orderStatus: OrderStatus; etaMins: number }>(
      `/api/admin/orders/${orderId}/status`,
      { orderStatus }
    );
  }

  getAdminCallOrders(): Observable<{ callOrders: CallOrderTicket[] }> {
    if (this.useStaticDemo) return of({ callOrders: this.demoCallOrders });
    return this.http.get<{ callOrders: CallOrderTicket[] }>('/api/admin/call-orders');
  }

  convertCallOrder(
    ticketId: number,
    payload: {
      deliveryAddress: string;
      paymentMethod: PaymentMethod;
      items: Array<{ productId: number; quantity: number }>;
    }
  ): Observable<{ orderNumber: string; totalAmount: number; netProfit: number }> {
    if (this.useStaticDemo) {
      const orderNumber = `QC-${Math.floor(3000 + Math.random() * 6000)}`;
      const t = this.demoCallOrders.find((x) => x.id === ticketId);
      if (t) {
        t.status = 'CONVERTED';
        t.linkedOrderNumber = orderNumber;
      }
      return of({ orderNumber, totalAmount: 87, netProfit: 19.54 });
    }

    return this.http.post<{ orderNumber: string; totalAmount: number; netProfit: number }>(
      `/api/admin/call-orders/${ticketId}/convert`,
      payload
    );
  }

  updateShopCommission(shopId: number, commissionRate: number): Observable<{ message: string }> {
    if (this.useStaticDemo) return of({ message: 'Updated' });
    return this.http.patch<{ message: string }>(`/api/admin/shops/${shopId}/commission`, {
      commissionRate,
    });
  }
}
