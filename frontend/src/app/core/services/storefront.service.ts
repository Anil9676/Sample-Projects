import { Injectable, inject, signal } from '@angular/core';
import type {
  Area,
  CategorySummary,
  Order,
  Product,
  SearchMode,
  Shop,
} from '../models/quickcart.models';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';

@Injectable({ providedIn: 'root' })
export class StorefrontService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);

  readonly areas = signal<Area[]>([]);
  readonly selectedArea = signal<Area | null>(null);
  readonly shops = signal<Shop[]>([]);
  readonly categories = signal<CategorySummary[]>([]);
  readonly products = signal<Product[]>([]);
  readonly loadingCatalog = signal<boolean>(false);

  readonly searchQuery = signal<string>('');
  readonly searchMode = signal<SearchMode>('all');
  readonly selectedCategory = signal<string>('All Items');
  readonly selectedShopId = signal<number | null>(null);
  readonly under50 = signal<boolean>(false);
  readonly codOnly = signal<boolean>(false);
  readonly organicOnly = signal<boolean>(false);
  readonly sortBy = signal<string>('relevance');

  readonly mobilePreviewMode = signal<boolean>(false);
  readonly activeMobileTab = signal<'home' | 'shops' | 'track' | 'cart'>('home');
  readonly authModalOpen = signal<boolean>(false);
  readonly authModalMode = signal<'login' | 'register'>('login');
  readonly callOrderModalOpen = signal<boolean>(false);

  readonly myOrders = signal<Order[]>([]);
  readonly activeOrder = signal<Order | null>(null);

  init(): void {
    this.api.getAreas().subscribe({
      next: ({ areas }) => {
        this.areas.set(areas);
        const userAreaId = this.auth.currentUser()?.defaultAreaId;
        const initial = areas.find((a) => a.id === userAreaId) ?? areas[0] ?? null;
        if (initial) {
          this.selectedArea.set(initial);
          this.loadCatalog(true);
        }
      },
    });
    if (this.auth.isAuthenticated()) {
      this.refreshMyOrders();
    }
  }

  selectArea(area: Area): void {
    this.selectedArea.set(area);
    this.selectedShopId.set(null);
    this.loadCatalog();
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
        sort: this.sortBy(),
      })
      .subscribe({
        next: (res) => {
          this.selectedArea.set(res.area);
          this.shops.set(res.shops);
          this.categories.set(res.categories);
          this.products.set(res.products);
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

  toggleMobilePreview(): void {
    this.mobilePreviewMode.update((v) => !v);
  }
}
