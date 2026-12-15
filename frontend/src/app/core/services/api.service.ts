import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { of, type Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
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
import {
  STATIC_ADDRESSES,
  STATIC_AREAS,
  STATIC_CALL_ORDERS,
  STATIC_COUPONS,
  STATIC_ORDERS,
  STATIC_PRODUCTS,
  buildStaticCapabilities,
  buildStaticInventory,
  buildStaticProfitSummary,
  filterStaticCatalog,
  isStaticPagesHost,
} from './static-demo';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private demoOrders: Order[] = [...STATIC_ORDERS];
  private demoCallOrders: CallOrderTicket[] = [...STATIC_CALL_ORDERS];
  private demoAddresses: SavedAddress[] = [...STATIC_ADDRESSES];

  private get useStaticDemo(): boolean {
    return isStaticPagesHost() && !environment.apiBaseUrl;
  }

  getPublicConfig(): Observable<PublicCapabilities> {
    if (this.useStaticDemo) return of(buildStaticCapabilities());
    return this.http.get<PublicCapabilities>('/api/config/public');
  }

  getAreas(): Observable<{ areas: Area[] }> {
    if (this.useStaticDemo) return of({ areas: STATIC_AREAS });
    return this.http.get<{ areas: Area[] }>('/api/areas');
  }

  detectArea(lat: number, lng: number): Observable<{ area: Area; distanceKm: number }> {
    if (this.useStaticDemo) return of({ area: STATIC_AREAS[0], distanceKm: 0.6 });
    return this.http.get<{ area: Area; distanceKm: number }>(`/api/areas/detect?lat=${lat}&lng=${lng}`);
  }

  suggestCatalog(areaId: number, q: string): Observable<CatalogSuggestResponse> {
    if (this.useStaticDemo) {
      const lower = q.trim().toLowerCase();
      return of({
        products: STATIC_PRODUCTS.filter((p) => p.name.toLowerCase().includes(lower)).slice(0, 6),
        shops: [],
        trending: ['Tomatoes', 'Milk', 'Onions', 'Paneer', 'Atta', 'Eggs'],
      });
    }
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
    if (filters.bestseller) params = params.set('bestseller', 'true');
    if (filters.sort) params = params.set('sort', filters.sort);

    return this.http.get<CatalogResponse>('/api/catalog', { params });
  }

  getSavedAddresses(): Observable<{ addresses: SavedAddress[] }> {
    if (this.useStaticDemo) return of({ addresses: this.demoAddresses });
    return this.http.get<{ addresses: SavedAddress[] }>('/api/addresses');
  }

  createAddress(payload: {
    label: 'Home' | 'Work' | 'Other';
    addressLine: string;
    landmark?: string;
    areaId: number;
    isDefault?: boolean;
  }): Observable<{ address: SavedAddress }> {
    if (this.useStaticDemo) {
      const area = STATIC_AREAS.find((a) => a.id === payload.areaId) ?? STATIC_AREAS[0];
      const created: SavedAddress = {
        id: this.demoAddresses.length + 1,
        label: payload.label,
        addressLine: payload.addressLine,
        landmark: payload.landmark ?? '',
        areaId: area.id,
        areaName: area.name,
        pincode: area.pincode,
        lat: area.centerLat ?? 12.9784,
        lng: area.centerLng ?? 77.6408,
        isDefault: payload.isDefault ? 1 : 0,
      };
      this.demoAddresses = [created, ...this.demoAddresses];
      return of({ address: created });
    }
    return this.http.post<{ address: SavedAddress }>('/api/addresses', payload);
  }

  deleteAddress(addressId: number): Observable<{ message: string }> {
    if (this.useStaticDemo) {
      this.demoAddresses = this.demoAddresses.filter((a) => a.id !== addressId);
      return of({ message: 'Deleted' });
    }
    return this.http.delete<{ message: string }>(`/api/addresses/${addressId}`);
  }

  estimateOrder(payload: {
    paymentMethod: PaymentMethod;
    deliveryMode: DeliveryMode;
    couponCode?: string;
    riderTip?: number;
    items: Array<{ productId: number; quantity: number }>;
  }): Observable<OrderEstimate> {
    if (this.useStaticDemo) {
      const sub = payload.items.reduce((sum, item) => {
        const p = STATIC_PRODUCTS.find((x) => x.id === item.productId);
        return sum + (p?.sellingPrice ?? 0) * item.quantity;
      }, 0);
      const coupon = STATIC_COUPONS.find(
        (c) => c.code === (payload.couponCode || '').toUpperCase() && sub >= c.minOrderAmount
      );
      let discount = 0;
      if (coupon?.discountType === 'FLAT') discount = coupon.discountValue;
      else if (coupon?.discountType === 'PERCENT') {
        discount = Math.min(coupon.maxDiscount, Math.round((sub * coupon.discountValue) / 100));
      }
      const deliveryFee =
        payload.deliveryMode === 'SCHEDULED' || coupon?.discountType === 'FREE_DELIVERY' || sub >= 199
          ? 0
          : 20;
      const tip = payload.riderTip ?? 0;
      return of({
        itemsSubtotal: sub,
        mrpSavings: 18,
        discountAmount: discount,
        couponCode: coupon?.code ?? null,
        couponMessage: payload.couponCode ? (coupon ? `${coupon.code} applied!` : 'Not eligible') : null,
        deliveryFee,
        platformFee: 5,
        riderTip: tip,
        totalAmount: Math.max(0, sub - discount + deliveryFee + 5 + tip),
        freeDeliveryShortfall: deliveryFee === 0 ? 0 : Math.max(0, 199 - sub),
        freeDeliveryThreshold: 199,
      });
    }
    return this.http.post<OrderEstimate>('/api/orders/estimate', payload);
  }

  createPaymentIntent(payload: {
    paymentMethod: 'UPI' | 'CARD';
    deliveryMode: DeliveryMode;
    couponCode?: string;
    riderTip?: number;
    items: Array<{ productId: number; quantity: number }>;
  }): Observable<PaymentIntentResponse> {
    if (this.useStaticDemo) {
      return of({
        intent: {
          provider: 'BUILT_IN_SANDBOX',
          intentId: `QC-${payload.paymentMethod}-884920`,
          keyId: null,
          amountPaise: 14300,
          currency: 'INR',
          upiDeepLink: null,
        },
        totalAmount: 143,
      });
    }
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
      const delFee = payload.deliveryMode === 'SCHEDULED' || sub >= 199 ? 0 : 20;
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
        subStatus: 'CONFIRMED',
        deliveryMode: payload.deliveryMode,
        deliverySlot: payload.deliverySlot ?? `Express ${area.deliveryEtaMins} mins`,
        deliveryInstructions: payload.deliveryInstructions ?? '',
        riderTip: payload.riderTip ?? 0,
        couponCode: payload.couponCode ?? null,
        discountAmount: 0,
        riderName: 'Ramesh',
        riderPhone: '9845011223',
        etaMins: area.deliveryEtaMins,
        riderProgress: 12,
        riderLat: 12.9748,
        riderLng: 77.6365,
        shopLat: 12.9748,
        shopLng: 77.6365,
        destLat: 12.9805,
        destLng: 77.6448,
        deliveryOtp: '4821',
        itemsSubtotal: sub,
        deliveryFee: delFee,
        platformFee: 5,
        totalAmount: sub + delFee + 5 + (payload.riderTip ?? 0),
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

  reorder(orderNumber: string): Observable<{ items: Array<{ product: Product; quantity: number }> }> {
    if (this.useStaticDemo) {
      return of({
        items: STATIC_PRODUCTS.slice(0, 2).map((product) => ({ product, quantity: 1 })),
      });
    }
    return this.http.post<{ items: Array<{ product: Product; quantity: number }> }>(
      `/api/orders/${encodeURIComponent(orderNumber)}/reorder`,
      {}
    );
  }

  advanceDemoOrder(orderNumber: string): Observable<{ order: Order }> {
    if (this.useStaticDemo) {
      const flow: OrderStatus[] = ['PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
      const target = this.demoOrders.find((o) => o.orderNumber === orderNumber);
      if (target) {
        const idx = flow.indexOf(target.orderStatus);
        const nextStatus = idx >= 0 && idx < flow.length - 1 ? flow[idx + 1] : target.orderStatus;
        target.orderStatus = nextStatus;
        target.etaMins = nextStatus === 'PACKED' ? 8 : nextStatus === 'OUT_FOR_DELIVERY' ? 4 : 0;
        target.riderProgress = nextStatus === 'PACKED' ? 42 : nextStatus === 'OUT_FOR_DELIVERY' ? 76 : 100;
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

  getAdminInventory(): Observable<{ products: AdminInventoryItem[] }> {
    if (this.useStaticDemo) return of({ products: buildStaticInventory() });
    return this.http.get<{ products: AdminInventoryItem[] }>('/api/admin/inventory');
  }

  updateAdminProduct(
    productId: number,
    payload: { stockQty?: number; sellingPrice?: number; mrp?: number }
  ): Observable<{ message: string; stockQty: number; sellingPrice: number; mrp: number }> {
    if (this.useStaticDemo) {
      return of({
        message: 'Updated',
        stockQty: payload.stockQty ?? 50,
        sellingPrice: payload.sellingPrice ?? 40,
        mrp: payload.mrp ?? 45,
      });
    }
    return this.http.patch<{ message: string; stockQty: number; sellingPrice: number; mrp: number }>(
      `/api/admin/products/${productId}`,
      payload
    );
  }

  toggleAdminShop(shopId: number, isOpen: boolean): Observable<{ message: string; isOpen: boolean }> {
    if (this.useStaticDemo) return of({ message: 'Updated', isOpen });
    return this.http.patch<{ message: string; isOpen: boolean }>(
      `/api/admin/shops/${shopId}/toggle`,
      { isOpen }
    );
  }

  assignOrderRider(orderId: number, riderId: number): Observable<{ message: string; riderName: string }> {
    if (this.useStaticDemo) return of({ message: 'Assigned', riderName: 'Suresh' });
    return this.http.patch<{ message: string; riderName: string }>(
      `/api/admin/orders/${orderId}/assign-rider`,
      { riderId }
    );
  }

  toggleSimulator(enabled: boolean): Observable<{ simulatorRunning: boolean }> {
    if (this.useStaticDemo) return of({ simulatorRunning: enabled });
    return this.http.post<{ simulatorRunning: boolean }>('/api/admin/simulator/toggle', { enabled });
  }

  triggerSimulatorTick(): Observable<{ message: string }> {
    if (this.useStaticDemo) return of({ message: 'Ticked' });
    return this.http.post<{ message: string }>('/api/admin/simulator/tick', {});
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
