import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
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

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getAreas(): Observable<{ areas: Area[] }> {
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
    return this.http.post<{ order: Order }>('/api/orders', payload);
  }

  getMyOrders(): Observable<{ orders: Order[] }> {
    return this.http.get<{ orders: Order[] }>('/api/orders');
  }

  getOrderByNumber(orderNumber: string): Observable<{ order: Order }> {
    return this.http.get<{ order: Order }>(`/api/orders/${encodeURIComponent(orderNumber)}`);
  }

  advanceDemoOrder(orderNumber: string): Observable<{ order: Order }> {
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
    return this.http.post<{
      ticketNumber: string;
      status: string;
      helplineNumber: string;
      estimatedCallbackMins: number;
      message: string;
    }>('/api/call-orders', payload);
  }

  getMyCallOrders(): Observable<{ callOrders: CallOrderTicket[] }> {
    return this.http.get<{ callOrders: CallOrderTicket[] }>('/api/call-orders/my');
  }

  getAdminProfitSummary(): Observable<AdminProfitSummaryResponse> {
    return this.http.get<AdminProfitSummaryResponse>('/api/admin/profit-summary');
  }

  updateAdminOrderStatus(
    orderId: number,
    orderStatus: OrderStatus
  ): Observable<{ message: string; orderStatus: OrderStatus; etaMins: number }> {
    return this.http.patch<{ message: string; orderStatus: OrderStatus; etaMins: number }>(
      `/api/admin/orders/${orderId}/status`,
      { orderStatus }
    );
  }

  getAdminCallOrders(): Observable<{ callOrders: CallOrderTicket[] }> {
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
    return this.http.post<{ orderNumber: string; totalAmount: number; netProfit: number }>(
      `/api/admin/call-orders/${ticketId}/convert`,
      payload
    );
  }

  updateShopCommission(shopId: number, commissionRate: number): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>(`/api/admin/shops/${shopId}/commission`, {
      commissionRate,
    });
  }
}
