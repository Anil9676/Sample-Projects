import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AdminInventoryItem,
  AdminProfitSummaryResponse,
  Area,
  CallOrderTicket,
  CatalogResponse,
  CatalogSuggestResponse,
  DeliveryMode,
  Order,
  OrderEstimate,
  OrderStatus,
  PaymentIntentResponse,
  PaymentMethod,
  Product,
  PublicCapabilities,
  SavedAddress,
  SearchMode,
} from '../models/quickcart.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getPublicConfig(): Observable<PublicCapabilities> {
    return this.http.get<PublicCapabilities>('/api/config/public');
  }

  getAreas(): Observable<{ areas: Area[] }> {
    return this.http.get<{ areas: Area[] }>('/api/areas');
  }

  detectArea(lat: number, lng: number): Observable<{ area: Area; distanceKm: number }> {
    return this.http.get<{ area: Area; distanceKm: number }>(`/api/areas/detect?lat=${lat}&lng=${lng}`);
  }

  suggestCatalog(areaId: number, q: string): Observable<CatalogSuggestResponse> {
    const params = new HttpParams().set('areaId', String(areaId)).set('q', q);
    return this.http.get<CatalogSuggestResponse>('/api/catalog/suggest', { params });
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
    bestseller?: boolean;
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
    if (filters.bestseller) params = params.set('bestseller', 'true');
    if (filters.sort) params = params.set('sort', filters.sort);

    return this.http.get<CatalogResponse>('/api/catalog', { params });
  }

  getSavedAddresses(): Observable<{ addresses: SavedAddress[] }> {
    return this.http.get<{ addresses: SavedAddress[] }>('/api/addresses');
  }

  createAddress(payload: {
    label: 'Home' | 'Work' | 'Other';
    addressLine: string;
    landmark?: string;
    areaId: number;
    isDefault?: boolean;
  }): Observable<{ address: SavedAddress }> {
    return this.http.post<{ address: SavedAddress }>('/api/addresses', payload);
  }

  deleteAddress(addressId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`/api/addresses/${addressId}`);
  }

  estimateOrder(payload: {
    paymentMethod: PaymentMethod;
    deliveryMode: DeliveryMode;
    couponCode?: string;
    riderTip?: number;
    items: Array<{ productId: number; quantity: number }>;
  }): Observable<OrderEstimate> {
    return this.http.post<OrderEstimate>('/api/orders/estimate', payload);
  }

  createPaymentIntent(payload: {
    paymentMethod: 'UPI' | 'CARD';
    deliveryMode: DeliveryMode;
    couponCode?: string;
    riderTip?: number;
    items: Array<{ productId: number; quantity: number }>;
  }): Observable<PaymentIntentResponse> {
    return this.http.post<PaymentIntentResponse>('/api/payments/create-intent', payload);
  }

  placeOrder(payload: {
    areaId: number;
    deliveryAddress: string;
    contactMobile: string;
    paymentMethod: PaymentMethod;
    paymentRef?: string;
    source: 'WEB' | 'MOBILE';
    deliveryMode: DeliveryMode;
    deliverySlot?: string;
    deliveryInstructions?: string;
    riderTip?: number;
    couponCode?: string;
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

  reorder(orderNumber: string): Observable<{ items: Array<{ product: Product; quantity: number }> }> {
    return this.http.post<{ items: Array<{ product: Product; quantity: number }> }>(
      `/api/orders/${encodeURIComponent(orderNumber)}/reorder`,
      {}
    );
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

  getAdminInventory(): Observable<{ products: AdminInventoryItem[] }> {
    return this.http.get<{ products: AdminInventoryItem[] }>('/api/admin/inventory');
  }

  updateAdminProduct(
    productId: number,
    payload: { stockQty?: number; sellingPrice?: number; mrp?: number }
  ): Observable<{ message: string; stockQty: number; sellingPrice: number; mrp: number }> {
    return this.http.patch<{ message: string; stockQty: number; sellingPrice: number; mrp: number }>(
      `/api/admin/products/${productId}`,
      payload
    );
  }

  toggleAdminShop(shopId: number, isOpen: boolean): Observable<{ message: string; isOpen: boolean }> {
    return this.http.patch<{ message: string; isOpen: boolean }>(
      `/api/admin/shops/${shopId}/toggle`,
      { isOpen }
    );
  }

  assignOrderRider(orderId: number, riderId: number): Observable<{ message: string; riderName: string }> {
    return this.http.patch<{ message: string; riderName: string }>(
      `/api/admin/orders/${orderId}/assign-rider`,
      { riderId }
    );
  }

  toggleSimulator(enabled: boolean): Observable<{ simulatorRunning: boolean }> {
    return this.http.post<{ simulatorRunning: boolean }>('/api/admin/simulator/toggle', { enabled });
  }

  triggerSimulatorTick(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/admin/simulator/tick', {});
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
