import { Injectable, inject, signal } from '@angular/core';
import type {
  Area,
  CategorySummary,
  Coupon,
  DeliverySlot,
  LiveToast,
  Order,
  Product,
  PublicCapabilities,
  SavedAddress,
  SearchMode,
  Shop,
} from '../models/quickcart.models';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';
import { RealtimeService } from './realtime.service';

@Injectable({ providedIn: 'root' })
export class StorefrontService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  readonly realtime = inject(RealtimeService);

  readonly areas = signal<Area[]>([]);
  readonly selectedArea = signal<Area | null>(null);
  readonly shops = signal<Shop[]>([]);
  readonly categories = signal<CategorySummary[]>([]);
  readonly products = signal<Product[]>([]);
  readonly slots = signal<DeliverySlot[]>([]);
  readonly coupons = signal<Coupon[]>([]);
  readonly capabilities = signal<PublicCapabilities | null>(null);
  readonly savedAddresses = signal<SavedAddress[]>([]);
  readonly loadingCatalog = signal<boolean>(false);

  readonly searchQuery = signal<string>('');
  readonly searchMode = signal<SearchMode>('all');
  readonly selectedCategory = signal<string>('All Items');
  readonly selectedShopId = signal<number | null>(null);
  readonly under50 = signal<boolean>(false);
  readonly codOnly = signal<boolean>(false);
  readonly organicOnly = signal<boolean>(false);
  readonly bestsellerOnly = signal<boolean>(false);
  readonly sortBy = signal<string>('relevance');

  readonly mobilePreviewMode = signal<boolean>(false);
  readonly activeMobileTab = signal<'home' | 'shops' | 'track' | 'cart'>('home');
  readonly authModalOpen = signal<boolean>(false);
  readonly authModalMode = signal<'login' | 'register'>('login');
  readonly callOrderModalOpen = signal<boolean>(false);
  readonly cartDrawerOpen = signal<boolean>(false);
  readonly selectedProductModal = signal<Product | null>(null);

  readonly myOrders = signal<Order[]>([]);
  readonly activeOrder = signal<Order | null>(null);
  readonly liveToasts = signal<LiveToast[]>([]);
  readonly detectingLocation = signal<boolean>(false);

  private realtimeInitialized = false;
  private nextToastId = 1;

  init(): void {
    this.setupRealtimeListeners();

    this.api.getPublicConfig().subscribe({
      next: (caps) => {
        this.capabilities.set(caps);
        if (caps.coupons?.length) {
          this.coupons.set(caps.coupons);
        }
      },
    });

    this.api.getAreas().subscribe({
      next: ({ areas }) => {
        this.areas.set(areas);
        const userAreaId = this.auth.currentUser()?.defaultAreaId;
        const initial = areas.find((a) => a.id === userAreaId) ?? areas[0] ?? null;
        if (initial) {
          this.selectedArea.set(initial);
          this.realtime.connectCatalog(initial.id);
          this.loadCatalog(true);
        }
      },
    });

    if (this.auth.isAuthenticated()) {
      this.onAuthenticated();
    }
  }

  onAuthenticated(): void {
    this.refreshMyOrders();
    this.loadSavedAddresses();
    this.realtime.connectUserOrders();
  }

  onSignedOut(): void {
    this.realtime.disconnectUserOrders();
    this.realtime.disconnectAdminOps();
    this.myOrders.set([]);
    this.activeOrder.set(null);
    this.savedAddresses.set([]);
  }

  private setupRealtimeListeners(): void {
    if (this.realtimeInitialized) return;
    this.realtimeInitialized = true;

    this.realtime.inventoryUpdated$.subscribe((evt) => {
      this.products.update((list) =>
        list.map((p) =>
          p.id === evt.productId
            ? {
                ...p,
                stockQty: evt.stockQty,
                sellingPrice: evt.sellingPrice ?? p.sellingPrice,
                mrp: evt.mrp ?? p.mrp,
              }
            : p
        )
      );
      this.cart.syncProductUpdates(evt.productId, evt.stockQty, evt.sellingPrice, evt.mrp);
      const modalProd = this.selectedProductModal();
      if (modalProd && modalProd.id === evt.productId) {
        this.selectedProductModal.set({
          ...modalProd,
          stockQty: evt.stockQty,
          sellingPrice: evt.sellingPrice ?? modalProd.sellingPrice,
          mrp: evt.mrp ?? modalProd.mrp,
        });
      }
    });

    this.realtime.shopUpdated$.subscribe((evt) => {
      this.loadCatalog(false);
      this.pushToast(
        'Store Status Updated',
        evt.isOpen ? 'A partner store just came online!' : 'A partner store paused new orders.',
        evt.isOpen ? 'emerald' : 'amber'
      );
    });

    this.realtime.orderEvent$.subscribe(({ type, order }) => {
      const prev = this.myOrders().find((o) => o.orderNumber === order.orderNumber);
      this.upsertOrder(order);

      if (type === 'order:created') {
        this.pushToast(
          `Order ${order.orderNumber} Confirmed`,
          `Rider ${order.riderName} assigned • ETA ${order.etaMins} mins`,
          'teal'
        );
      } else if (prev && prev.orderStatus !== order.orderStatus) {
        const msg =
          order.orderStatus === 'PACKED'
            ? 'Items packed & sealed at dark store'
            : order.orderStatus === 'OUT_FOR_DELIVERY'
            ? `Rider ${order.riderName} is on the way (${order.etaMins}m away)`
            : order.orderStatus === 'DELIVERED'
            ? 'Delivered at your doorstep!'
            : `Status: ${order.orderStatus}`;
        this.pushToast(`Order ${order.orderNumber}`, msg, 'emerald');
      }
    });
  }

  private upsertOrder(order: Order): void {
    this.myOrders.update((list) => {
      const idx = list.findIndex((o) => o.orderNumber === order.orderNumber);
      if (idx === -1) return [order, ...list];
      const next = [...list];
      next[idx] = order;
      return next;
    });

    const active = this.activeOrder();
    if (!active || active.orderNumber === order.orderNumber) {
      this.activeOrder.set(order);
    }
  }

  pushToast(title: string, detail: string, tone: LiveToast['tone'] = 'teal'): void {
    const id = this.nextToastId++;
    this.liveToasts.update((list) => [{ id, title, detail, tone }, ...list].slice(0, 3));
    setTimeout(() => {
      this.liveToasts.update((list) => list.filter((t) => t.id !== id));
    }, 4500);
  }

  dismissToast(id: number): void {
    this.liveToasts.update((list) => list.filter((t) => t.id !== id));
  }

  selectArea(area: Area): void {
    this.selectedArea.set(area);
    this.selectedShopId.set(null);
    this.realtime.connectCatalog(area.id);
    this.loadCatalog();
  }

  detectCurrentLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.pushToast('Location', 'Browser GPS unavailable. Choose locality manually.', 'amber');
      return;
    }
    this.detectingLocation.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.api.detectArea(pos.coords.latitude, pos.coords.longitude).subscribe({
          next: ({ area, distanceKm }) => {
            this.detectingLocation.set(false);
            if (area) {
              this.selectArea(area);
              this.pushToast(
                `Location: ${area.name}`,
                `Nearest 10-min dark store is ${distanceKm} km away`,
                'emerald'
              );
            }
          },
          error: () => this.detectingLocation.set(false),
        });
      },
      () => {
        this.detectingLocation.set(false);
        this.pushToast('GPS Permission', 'Allow location access or select your pincode above.', 'amber');
      },
      { timeout: 6000 }
    );
  }

  loadCatalog(seedDemoCart = false): void {
    const areaId = this.selectedArea()?.id;
    this.loadingCatalog.set(true);
    this.api
      .getCatalog({
        areaId,
        q: this.searchQuery(),
        searchMode: this.searchMode(),
        category: this.selectedCategory(),
        shopId: this.selectedShopId(),
        under50: this.under50(),
        codOnly: this.codOnly(),
        organicOnly: this.organicOnly(),
        bestseller: this.bestsellerOnly(),
        sort: this.sortBy(),
      })
      .subscribe({
        next: (res) => {
          this.selectedArea.set(res.area);
          this.shops.set(res.shops);
          this.categories.set(res.categories);
          this.products.set(res.products);
          if (res.slots) {
            this.slots.set(res.slots);
            if (!this.cart.deliverySlot() && res.slots[0]) {
              this.cart.deliverySlot.set(res.slots[0].label);
            }
          }
          if (res.coupons) {
            this.coupons.set(res.coupons);
          }
          this.loadingCatalog.set(false);
          if (seedDemoCart) {
            this.cart.seedDemoBasket(res.products);
          }
        },
        error: () => {
          this.loadingCatalog.set(false);
        },
      });
  }

  loadSavedAddresses(): void {
    if (!this.auth.isAuthenticated()) {
      this.savedAddresses.set([]);
      return;
    }
    this.api.getSavedAddresses().subscribe({
      next: ({ addresses }) => this.savedAddresses.set(addresses),
    });
  }

  refreshMyOrders(): void {
    if (!this.auth.isAuthenticated()) {
      this.myOrders.set([]);
      this.activeOrder.set(null);
      return;
    }
    this.api.getMyOrders().subscribe({
      next: ({ orders }) => {
        this.myOrders.set(orders);
        const current = this.activeOrder();
        if (current) {
          const updated = orders.find((o) => o.orderNumber === current.orderNumber);
          this.activeOrder.set(updated ?? orders[0] ?? null);
        } else {
          const ongoing = orders.find(
            (o) => o.orderStatus !== 'DELIVERED' && o.orderStatus !== 'CANCELLED'
          );
          this.activeOrder.set(ongoing ?? orders[0] ?? null);
        }
      },
    });
  }

  reorderPastOrder(orderNumber: string): void {
    this.api.reorder(orderNumber).subscribe({
      next: ({ items }) => {
        if (items.length === 0) {
          this.pushToast('Reorder', 'Items from this order are currently out of stock.', 'amber');
          return;
        }
        this.cart.replaceWithItems(items);
        this.pushToast('Cart Ready!', `Loaded ${items.length} items from ${orderNumber}`, 'emerald');
        if (this.mobilePreviewMode()) {
          this.activeMobileTab.set('cart');
        }
      },
    });
  }

  openAuth(mode: 'login' | 'register' = 'login'): void {
    this.authModalMode.set(mode);
    this.authModalOpen.set(true);
  }

  closeAuth(): void {
    this.authModalOpen.set(false);
  }

  openCallOrder(): void {
    this.callOrderModalOpen.set(true);
  }

  closeCallOrder(): void {
    this.callOrderModalOpen.set(false);
  }

  openProductDetail(product: Product): void {
    this.selectedProductModal.set(product);
  }

  closeProductDetail(): void {
    this.selectedProductModal.set(null);
  }

  toggleMobilePreview(): void {
    this.mobilePreviewMode.update((v) => !v);
  }
}
