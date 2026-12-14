import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Shop } from '../../core/models/quickcart.models';
import { CartService } from '../../core/services/cart.service';
import { StorefrontService } from '../../core/services/storefront.service';
import { CheckoutTrackerPanelComponent } from './checkout-tracker-panel.component';

interface SidebarCategory {
  key: string;
  label: string;
  image: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, CheckoutTrackerPanelComponent],
  template: `
    <!-- DESKTOP 3-COLUMN OPTION 2 WORKSPACE (Hidden when Mobile Preview toggled ON, or on < md screens) -->
    @if (!store.mobilePreviewMode()) {
      <div class="hidden md:block mx-auto max-w-[1440px] px-4 py-4">
        <div class="grid grid-cols-12 gap-5 items-start">
          <!-- LEFT CATEGORY SIDEBAR -->
          <aside class="col-span-2 sticky top-20 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
            <p class="px-2.5 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Categories
            </p>
            <nav class="space-y-1">
              @for (cat of sidebarCategories; track cat.key) {
                <button
                  type="button"
                  (click)="selectCategory(cat.key)"
                  class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition"
                  [class.bg-teal-50]="store.selectedCategory() === cat.key"
                  [class.text-teal-800]="store.selectedCategory() === cat.key"
                  [class.text-slate-700]="store.selectedCategory() !== cat.key"
                  [class.hover:bg-slate-50]="store.selectedCategory() !== cat.key"
                >
                  <img
                    [src]="cat.image"
                    [alt]="cat.label"
                    class="h-8 w-8 rounded-lg object-cover border border-slate-100 bg-white shrink-0"
                  />
                  <span class="truncate">{{ cat.label }}</span>
                </button>
              }
            </nav>

            <!-- Call & Order Promo in Left Rail -->
            <div class="mt-4 rounded-xl bg-gradient-to-br from-teal-700 to-emerald-700 p-3 text-white">
              <p class="text-xs font-bold">Need help ordering?</p>
              <p class="mt-0.5 text-[11px] text-teal-100">
                Call & Order directly on phone with COD!
              </p>
              <button
                type="button"
                (click)="store.openCallOrder()"
                class="mt-2 w-full rounded-lg bg-white py-1.5 text-[11px] font-bold text-teal-800 hover:bg-teal-50"
              >
                📞 Call & Order Now
              </button>
            </div>
          </aside>

          <!-- CENTER CATALOG / SHOPS ZONE -->
          <main class="col-span-6 lg:col-span-7 space-y-4">
            <!-- Filter Chips Bar -->
            <div class="flex flex-wrap items-center gap-2">
              <select
                [ngModel]="store.selectedShopId()"
                (ngModelChange)="selectShopFilter($event)"
                aria-label="Filter by shop"
                class="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
              >
                <option [ngValue]="null">Shop: All Shops ({{ store.shops().length }})</option>
                @for (shop of store.shops(); track shop.id) {
                  <option [ngValue]="shop.id">{{ shop.name }} ({{ shop.deliveryEtaMins }}m)</option>
                }
              </select>

              <button
                type="button"
                (click)="toggleUnder50()"
                class="rounded-full border px-3 py-1.5 text-xs font-semibold transition"
                [class.border-teal-700]="store.under50()"
                [class.bg-teal-50]="store.under50()"
                [class.text-teal-800]="store.under50()"
                [class.border-slate-200]="!store.under50()"
                [class.bg-white]="!store.under50()"
                [class.text-slate-700]="!store.under50()"
              >
                Under ₹50
              </button>

              <button
                type="button"
                (click)="toggleCodOnly()"
                class="rounded-full border px-3 py-1.5 text-xs font-semibold transition"
                [class.border-teal-700]="store.codOnly()"
                [class.bg-teal-50]="store.codOnly()"
                [class.text-teal-800]="store.codOnly()"
                [class.border-slate-200]="!store.codOnly()"
                [class.bg-white]="!store.codOnly()"
                [class.text-slate-700]="!store.codOnly()"
              >
                COD Eligible
              </button>

              <button
                type="button"
                (click)="toggleOrganicOnly()"
                class="rounded-full border px-3 py-1.5 text-xs font-semibold transition"
                [class.border-teal-700]="store.organicOnly()"
                [class.bg-teal-50]="store.organicOnly()"
                [class.text-teal-800]="store.organicOnly()"
                [class.border-slate-200]="!store.organicOnly()"
                [class.bg-white]="!store.organicOnly()"
                [class.text-slate-700]="!store.organicOnly()"
              >
                Organic
              </button>

              <select
                [ngModel]="store.sortBy()"
                (ngModelChange)="changeSort($event)"
                aria-label="Sort products"
                class="ml-auto rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
              >
                <option value="relevance">Sort: Recommended</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="eta">Fastest Delivery</option>
              </select>
            </div>

            <!-- Nearby Shops Strip when Local Shops or Shop Search active -->
            @if (store.selectedCategory() === 'Local Shops' || store.searchMode() === 'shops') {
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                @for (shop of store.shops(); track shop.id) {
                  <div
                    (click)="browseShop(shop)"
                    class="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm hover:border-teal-600 transition"
                  >
                    <img
                      [src]="shop.imageUrl"
                      [alt]="shop.name"
                      class="h-16 w-16 rounded-xl object-cover border border-slate-100"
                    />
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center justify-between gap-2">
                        <h3 class="truncate text-sm font-bold text-slate-900">{{ shop.name }}</h3>
                        <span class="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          ★ {{ shop.rating }}
                        </span>
                      </div>
                      <p class="text-xs text-slate-500">{{ shop.category }}</p>
                      <p class="mt-1 text-[11px] font-semibold text-teal-700">
                        {{ shop.deliveryEtaMins }} mins • {{ shop.distanceKm }} km • COD & UPI
                      </p>
                    </div>
                  </div>
                }
              </div>
            }

            <!-- 3-Column Product Grid -->
            @if (store.loadingCatalog()) {
              <div class="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
                @for (item of [1, 2, 3, 4, 5, 6]; track item) {
                  <div class="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-3"></div>
                }
              </div>
            } @else if (store.products().length === 0) {
              <div class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
                <p class="text-sm font-bold text-slate-800">No items match your search in {{ store.selectedArea()?.name }}</p>
                <p class="text-xs text-slate-500">
                  Try clearing filters, switching search scope to "All", or using Call & Order!
                </p>
                <button
                  type="button"
                  (click)="resetFilters()"
                  class="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Reset Filters
                </button>
              </div>
            } @else {
              <div class="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
                @for (product of store.products(); track product.id) {
                  <article class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3 shadow-sm hover:shadow-md transition">
                    <div>
                      <div class="relative mb-2.5 flex h-36 items-center justify-center overflow-hidden rounded-xl bg-white border border-slate-100">
                        <img
                          [src]="product.imageUrl"
                          [alt]="product.name"
                          class="h-full w-full object-contain p-2"
                        />
                        @if (product.isOrganic) {
                          <span class="absolute left-2 top-2 rounded-full bg-lime-100 px-2 py-0.5 text-[10px] font-bold text-lime-800">
                            Organic
                          </span>
                        }
                        <span class="absolute right-2 top-2 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {{ product.deliveryEtaMins }}m
                        </span>
                      </div>
                      <h3 class="text-sm font-bold text-slate-900 leading-snug">{{ product.name }}</h3>
                      <p class="text-xs text-slate-500">{{ product.unitLabel }}</p>
                    </div>

                    <div class="mt-3">
                      <div class="flex items-baseline gap-1.5">
                        <span class="text-base font-extrabold text-slate-900">₹{{ product.sellingPrice }}</span>
                        @if (product.mrp > product.sellingPrice) {
                          <span class="text-xs text-slate-400 line-through">₹{{ product.mrp }}</span>
                        }
                      </div>

                      <div class="mt-2 flex items-center justify-between gap-2">
                        <span class="truncate rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-teal-800">
                          {{ product.shopName }}
                        </span>

                        @if (cart.getQuantity(product.id) === 0) {
                          <button
                            type="button"
                            (click)="cart.addProduct(product)"
                            class="shrink-0 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800 transition"
                          >
                            + ADD
                          </button>
                        } @else {
                          <div class="flex items-center gap-2 rounded-lg bg-teal-700 px-2 py-1 text-xs font-bold text-white">
                            <button type="button" (click)="cart.decrementProduct(product.id)">−</button>
                            <span>{{ cart.getQuantity(product.id) }}</span>
                            <button type="button" (click)="cart.addProduct(product)">+</button>
                          </div>
                        }
                      </div>
                    </div>
                  </article>
                }
              </div>
            }
          </main>

          <!-- RIGHT PERSISTENT CHECKOUT & LIVE TRACKER PANEL -->
          <aside class="col-span-4 lg:col-span-3 sticky top-20">
            <app-checkout-tracker-panel orderSource="WEB"></app-checkout-tracker-panel>
          </aside>
        </div>
      </div>
    }

    <!-- MOBILE APP EXPERIENCE (Automatic on < md viewports, OR centered phone shell when desktop "Mobile App" toggle is ON) -->
    <div
      [class.md:hidden]="!store.mobilePreviewMode()"
      [class.py-4]="store.mobilePreviewMode()"
      [class.flex]="store.mobilePreviewMode()"
      [class.justify-center]="store.mobilePreviewMode()"
    >
      <div
        class="w-full bg-slate-50 pb-24"
        [class.max-w-[410px]]="store.mobilePreviewMode()"
        [class.rounded-[2rem]]="store.mobilePreviewMode()"
        [class.border-4]="store.mobilePreviewMode()"
        [class.border-slate-800]="store.mobilePreviewMode()"
        [class.shadow-2xl]="store.mobilePreviewMode()"
        [class.min-h-[680px]]="store.mobilePreviewMode()"
        [class.overflow-hidden]="store.mobilePreviewMode()"
        [class.relative]="store.mobilePreviewMode()"
      >
        @if (store.activeMobileTab() === 'home') {
          <div class="p-3 space-y-3">
            <!-- Mobile Quick Action Banner -->
            <div class="flex items-center justify-between rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-700 p-3 text-white shadow-sm">
              <div>
                <p class="text-xs font-bold">Fast {{ store.selectedArea()?.deliveryEtaMins || 12 }}-Min Delivery</p>
                <p class="text-[11px] text-teal-100">COD & UPI • Fresh Vegetables & Daily Needs</p>
              </div>
              <button
                type="button"
                (click)="store.openCallOrder()"
                class="rounded-xl bg-amber-400 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-900"
              >
                📞 Call Order
              </button>
            </div>

            <!-- Horizontal Category Strip -->
            <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              @for (cat of sidebarCategories; track cat.key) {
                <button
                  type="button"
                  (click)="selectCategory(cat.key)"
                  class="flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition"
                  [class.border-teal-700]="store.selectedCategory() === cat.key"
                  [class.bg-teal-50]="store.selectedCategory() === cat.key"
                  [class.text-teal-800]="store.selectedCategory() === cat.key"
                  [class.border-slate-200]="store.selectedCategory() !== cat.key"
                  [class.bg-white]="store.selectedCategory() !== cat.key"
                >
                  <img [src]="cat.image" [alt]="cat.label" class="h-5 w-5 rounded object-cover" />
                  <span>{{ cat.label }}</span>
                </button>
              }
            </div>

            <!-- Mobile Filter Pills -->
            <div class="flex gap-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                (click)="toggleUnder50()"
                class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold"
                [class.border-teal-700]="store.under50()"
                [class.bg-teal-50]="store.under50()"
                [class.bg-white]="!store.under50()"
              >
                Under ₹50
              </button>
              <button
                type="button"
                (click)="toggleCodOnly()"
                class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold"
                [class.border-teal-700]="store.codOnly()"
                [class.bg-teal-50]="store.codOnly()"
                [class.bg-white]="!store.codOnly()"
              >
                COD Eligible
              </button>
              <button
                type="button"
                (click)="toggleOrganicOnly()"
                class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold"
                [class.border-teal-700]="store.organicOnly()"
                [class.bg-teal-50]="store.organicOnly()"
                [class.bg-white]="!store.organicOnly()"
              >
                Organic
              </button>
            </div>

            <!-- 2-Column Mobile Product Grid -->
            <div class="grid grid-cols-2 gap-2.5">
              @for (product of store.products(); track product.id) {
                <article class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
                  <div>
                    <div class="mb-2 flex h-24 items-center justify-center rounded-xl bg-white border border-slate-100">
                      <img [src]="product.imageUrl" [alt]="product.name" class="h-full w-full object-contain p-1.5" />
                    </div>
                    <h3 class="text-xs font-bold text-slate-900 leading-tight">{{ product.name }}</h3>
                    <p class="text-[11px] text-slate-500">{{ product.unitLabel }} • {{ product.shopName }}</p>
                  </div>
                  <div class="mt-2 flex items-center justify-between">
                    <span class="text-sm font-extrabold text-slate-900">₹{{ product.sellingPrice }}</span>
                    @if (cart.getQuantity(product.id) === 0) {
                      <button
                        type="button"
                        (click)="cart.addProduct(product)"
                        class="rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        + ADD
                      </button>
                    } @else {
                      <div class="flex items-center gap-1.5 rounded-lg bg-teal-700 px-2 py-0.5 text-[11px] font-bold text-white">
                        <button type="button" (click)="cart.decrementProduct(product.id)">−</button>
                        <span>{{ cart.getQuantity(product.id) }}</span>
                        <button type="button" (click)="cart.addProduct(product)">+</button>
                      </div>
                    }
                  </div>
                </article>
              }
            </div>
          </div>
        } @else if (store.activeMobileTab() === 'shops') {
          <div class="p-3 space-y-2.5">
            <h2 class="text-sm font-bold text-slate-900">
              Nearby Shops in {{ store.selectedArea()?.name }}
            </h2>
            @for (shop of store.shops(); track shop.id) {
              <div
                (click)="browseShopMobile(shop)"
                class="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
              >
                <img [src]="shop.imageUrl" [alt]="shop.name" class="h-14 w-14 rounded-xl object-cover" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between">
                    <h3 class="truncate text-sm font-bold text-slate-900">{{ shop.name }}</h3>
                    <span class="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      ★ {{ shop.rating }}
                    </span>
                  </div>
                  <p class="text-xs text-slate-500">{{ shop.category }}</p>
                  <p class="mt-0.5 text-[11px] font-semibold text-teal-700">
                    {{ shop.deliveryEtaMins }} mins • COD & UPI
                  </p>
                </div>
              </div>
            }
          </div>
        } @else if (store.activeMobileTab() === 'track') {
          <div class="p-3">
            <app-checkout-tracker-panel
              [showCartSection]="false"
              [showTrackerSection]="true"
              orderSource="MOBILE"
            ></app-checkout-tracker-panel>
          </div>
        } @else if (store.activeMobileTab() === 'cart') {
          <div class="p-3">
            <app-checkout-tracker-panel
              [showCartSection]="true"
              [showTrackerSection]="false"
              orderSource="MOBILE"
            ></app-checkout-tracker-panel>
          </div>
        }

        <!-- Bottom Mobile App Navigation Bar -->
        <nav
          class="z-30 grid grid-cols-5 border-t border-slate-200 bg-white py-1.5 text-[10px] font-semibold text-slate-500 pb-safe"
          [class.fixed]="!store.mobilePreviewMode()"
          [class.bottom-0]="!store.mobilePreviewMode()"
          [class.left-0]="!store.mobilePreviewMode()"
          [class.right-0]="!store.mobilePreviewMode()"
          [class.absolute]="store.mobilePreviewMode()"
          [class.bottom-0]="store.mobilePreviewMode()"
          [class.inset-x-0]="store.mobilePreviewMode()"
        >
          <button
            type="button"
            (click)="store.activeMobileTab.set('home')"
            class="flex flex-col items-center py-1"
            [class.text-teal-700]="store.activeMobileTab() === 'home'"
          >
            <span class="text-base">🏠</span>
            <span>Home</span>
          </button>
          <button
            type="button"
            (click)="store.activeMobileTab.set('shops')"
            class="flex flex-col items-center py-1"
            [class.text-teal-700]="store.activeMobileTab() === 'shops'"
          >
            <span class="text-base">🏪</span>
            <span>Shops</span>
          </button>
          <button
            type="button"
            (click)="store.openCallOrder()"
            class="flex flex-col items-center py-1 text-amber-700"
          >
            <span class="text-base">📞</span>
            <span>Call Order</span>
          </button>
          <button
            type="button"
            (click)="store.activeMobileTab.set('track')"
            class="flex flex-col items-center py-1"
            [class.text-teal-700]="store.activeMobileTab() === 'track'"
          >
            <span class="text-base">🛵</span>
            <span>Track</span>
          </button>
          <button
            type="button"
            (click)="store.activeMobileTab.set('cart')"
            class="relative flex flex-col items-center py-1"
            [class.text-teal-700]="store.activeMobileTab() === 'cart'"
          >
            <span class="text-base">🛒</span>
            <span>Cart ({{ cart.itemCount() }})</span>
          </button>
        </nav>
      </div>
    </div>
  `,
})
export class HomeComponent implements OnInit {
  readonly store = inject(StorefrontService);
  readonly cart = inject(CartService);

  readonly sidebarCategories: SidebarCategory[] = [
    { key: 'All Items', label: 'All Items', image: 'assets/products/onions.jpg' },
    { key: 'Vegetables', label: 'Vegetables', image: 'assets/products/tomatoes.jpg' },
    { key: 'Leafy Greens', label: 'Leafy Greens', image: 'assets/products/spinach.jpg' },
    { key: 'Milk & Dairy', label: 'Milk & Dairy', image: 'assets/products/milk.jpg' },
    { key: 'Rice & Oil', label: 'Rice & Oil', image: 'assets/products/rice.jpg' },
    { key: 'Daily Needs', label: 'Daily Needs', image: 'assets/products/bread.jpg' },
    { key: 'Local Shops', label: 'Local Shops', image: 'assets/shops/veg_mart.svg' },
  ];

  ngOnInit(): void {
    if (this.store.areas().length === 0) {
      this.store.init();
    }
  }

  selectCategory(cat: string): void {
    this.store.selectedCategory.set(cat);
    if (cat === 'Local Shops') {
      this.store.selectedShopId.set(null);
    }
    this.store.loadCatalog();
  }

  selectShopFilter(shopId: number | null): void {
    this.store.selectedShopId.set(shopId);
    this.store.loadCatalog();
  }

  browseShop(shop: Shop): void {
    this.store.selectedShopId.set(shop.id);
    this.store.selectedCategory.set('All Items');
    this.store.loadCatalog();
  }

  browseShopMobile(shop: Shop): void {
    this.browseShop(shop);
    this.store.activeMobileTab.set('home');
  }

  toggleUnder50(): void {
    this.store.under50.update((v) => !v);
    this.store.loadCatalog();
  }

  toggleCodOnly(): void {
    this.store.codOnly.update((v) => !v);
    this.store.loadCatalog();
  }

  toggleOrganicOnly(): void {
    this.store.organicOnly.update((v) => !v);
    this.store.loadCatalog();
  }

  changeSort(sort: string): void {
    this.store.sortBy.set(sort);
    this.store.loadCatalog();
  }

  resetFilters(): void {
    this.store.searchQuery.set('');
    this.store.searchMode.set('all');
    this.store.selectedCategory.set('All Items');
    this.store.selectedShopId.set(null);
    this.store.under50.set(false);
    this.store.codOnly.set(false);
    this.store.organicOnly.set(false);
    this.store.loadCatalog();
  }
}
