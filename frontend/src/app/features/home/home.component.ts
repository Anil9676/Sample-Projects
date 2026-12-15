import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Product, Shop } from '../../core/models/quickcart.models';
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
    <!-- DESKTOP 3-COLUMN ZEPTO / BLINKIT / INSTAMART WORKSPACE -->
    @if (!store.mobilePreviewMode()) {
      <div class="hidden md:block mx-auto max-w-[1440px] px-4 py-4">
        <!-- Floating Instamart-Style Live Active Order Strip -->
        @if (ongoingOrder(); as liveOrd) {
          <div class="mb-4 flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-900 via-teal-900 to-emerald-800 px-4 py-2.5 text-white shadow-md">
            <div class="flex items-center gap-3">
              <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400 text-slate-900 text-base animate-pulse">
                🛵
              </span>
              <div>
                <p class="text-xs font-extrabold">
                  LIVE ORDER {{ liveOrd.orderNumber }} •
                  {{ liveOrd.orderStatus === 'OUT_FOR_DELIVERY' ? 'Arriving in ' + liveOrd.etaMins + ' mins' : liveOrd.orderStatus === 'PACKED' ? 'Packed & Ready' : 'Picking Items' }}
                </p>
                <p class="text-[11px] text-teal-100">
                  Rider {{ liveOrd.riderName }} • {{ liveOrd.items.length }} items • Handover PIN: <span class="font-mono font-bold text-amber-300">{{ liveOrd.deliveryOtp || '4821' }}</span>
                </p>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <div class="hidden lg:block w-40 h-2 rounded-full bg-white/20 overflow-hidden">
                <div class="h-full bg-amber-400 transition-all duration-700" [style.width.%]="liveOrd.riderProgress || 25"></div>
              </div>
              <span class="rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-400/30">
                ● LIVE SSE
              </span>
            </div>
          </div>
        }

        <div class="grid grid-cols-12 gap-5 items-start">
          <!-- LEFT CATEGORY RAIL -->
          <aside class="col-span-2 sticky top-20 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
            <p class="px-2.5 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Shop by Aisle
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

            <!-- Call & Order Promo -->
            <div class="mt-4 rounded-xl bg-gradient-to-br from-teal-700 to-emerald-700 p-3 text-white">
              <p class="text-xs font-bold">Need phone assistance?</p>
              <p class="mt-0.5 text-[11px] text-teal-100">
                Order via phone call in 2 mins with COD!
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

          <!-- CENTER CATALOG & QUICK-COMMERCE SHELVES -->
          <main class="col-span-6 lg:col-span-7 space-y-4">
            <!-- Hero Banner Strip (Zepto / Blinkit / BigBasket Inspired) -->
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div class="lg:col-span-2 rounded-2xl bg-gradient-to-r from-purple-700 via-indigo-700 to-teal-700 p-4 text-white shadow-sm flex items-center justify-between">
                <div>
                  <span class="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    {{ store.selectedArea()?.surgeNote || '⚡ Hyperlocal Express' }}
                  </span>
                  <h1 class="mt-1.5 text-lg font-extrabold leading-tight">
                    Groceries in {{ store.selectedArea()?.deliveryEtaMins || 10 }} Mins
                  </h1>
                  <p class="mt-0.5 text-xs text-indigo-100">
                    Use <span class="font-mono font-bold text-amber-300">QUICK50</span> for ₹50 OFF or <span class="font-mono font-bold text-amber-300">FREEDEL</span> for Free Delivery
                  </p>
                </div>
                <div class="hidden sm:flex flex-col items-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    (click)="toggleBestseller()"
                    class="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-900 hover:bg-amber-300"
                  >
                    ⚡ Steal Deals
                  </button>
                </div>
              </div>

              <div class="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 flex flex-col justify-between">
                <div>
                  <p class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">BigBasket-Style Mode</p>
                  <p class="mt-0.5 text-xs font-extrabold text-slate-900">Express or Scheduled Slot</p>
                </div>
                <div class="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    (click)="cart.deliveryMode.set('EXPRESS')"
                    class="flex-1 rounded-lg py-1.5 text-[11px] font-bold transition"
                    [class.bg-teal-700]="cart.deliveryMode() === 'EXPRESS'"
                    [class.text-white]="cart.deliveryMode() === 'EXPRESS'"
                    [class.bg-white]="cart.deliveryMode() !== 'EXPRESS'"
                    [class.text-slate-700]="cart.deliveryMode() !== 'EXPRESS'"
                  >
                    ⚡ 10m
                  </button>
                  <button
                    type="button"
                    (click)="cart.deliveryMode.set('SCHEDULED')"
                    class="flex-1 rounded-lg py-1.5 text-[11px] font-bold transition"
                    [class.bg-teal-700]="cart.deliveryMode() === 'SCHEDULED'"
                    [class.text-white]="cart.deliveryMode() === 'SCHEDULED'"
                    [class.bg-white]="cart.deliveryMode() !== 'SCHEDULED'"
                    [class.text-slate-700]="cart.deliveryMode() !== 'SCHEDULED'"
                  >
                    🕒 Slot
                  </button>
                </div>
              </div>
            </div>

            <!-- Filter Chips Bar -->
            <div class="flex flex-wrap items-center gap-2">
              <select
                [ngModel]="store.selectedShopId()"
                (ngModelChange)="selectShopFilter($event)"
                aria-label="Filter by shop"
                class="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
              >
                <option [ngValue]="null">Shop: All ({{ store.shops().length }})</option>
                @for (shop of store.shops(); track shop.id) {
                  <option [ngValue]="shop.id">{{ shop.name }} ({{ shop.deliveryEtaMins }}m)</option>
                }
              </select>

              <button
                type="button"
                (click)="toggleBestseller()"
                class="rounded-full border px-3 py-1.5 text-xs font-semibold transition"
                [class.border-teal-700]="store.bestsellerOnly()"
                [class.bg-teal-50]="store.bestsellerOnly()"
                [class.text-teal-800]="store.bestsellerOnly()"
                [class.border-slate-200]="!store.bestsellerOnly()"
                [class.bg-white]="!store.bestsellerOnly()"
              >
                🔥 Bestsellers
              </button>

              <button
                type="button"
                (click)="toggleUnder50()"
                class="rounded-full border px-3 py-1.5 text-xs font-semibold transition"
                [class.border-teal-700]="store.under50()"
                [class.bg-teal-50]="store.under50()"
                [class.text-teal-800]="store.under50()"
                [class.border-slate-200]="!store.under50()"
                [class.bg-white]="!store.under50()"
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
              >
                COD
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
              >
                🌿 Organic
              </button>

              <select
                [ngModel]="store.sortBy()"
                (ngModelChange)="changeSort($event)"
                aria-label="Sort products"
                class="ml-auto rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
              >
                <option value="relevance">Sort: Recommended</option>
                <option value="discount">Highest Discount</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="eta">Fastest Delivery</option>
              </select>
            </div>

            <!-- Nearby Partner Dark Stores -->
            @if (store.selectedCategory() === 'Local Shops' || store.searchMode() === 'shops') {
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                @for (shop of store.shops(); track shop.id) {
                  <div
                    (click)="browseShop(shop)"
                    class="flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm hover:border-teal-600 transition"
                    [class.opacity-60]="shop.isOpen === 0"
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
                        {{ shop.isOpen === 0 ? 'Currently Closed' : '⚡ ' + shop.deliveryEtaMins + ' mins • ' + shop.distanceKm + ' km' }}
                      </p>
                    </div>
                  </div>
                }
              </div>
            }

            <!-- 3-Column Blinkit / Zepto Product Cards -->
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
                  Try clearing filters, or use Call & Order to request items from nearby shops!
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
                  <article
                    class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3 shadow-sm hover:shadow-md transition"
                    [class.opacity-70]="product.stockQty <= 0"
                  >
                    <div>
                      <div
                        (click)="store.openProductDetail(product)"
                        class="relative mb-2.5 flex h-36 cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-slate-50/70 border border-slate-100"
                      >
                        <img
                          [src]="product.imageUrl"
                          [alt]="product.name"
                          class="h-full w-full object-contain p-2 transition hover:scale-105"
                        />
                        @if (discountPct(product) > 0) {
                          <span class="absolute left-2 top-2 rounded-md bg-indigo-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                            {{ discountPct(product) }}% OFF
                          </span>
                        } @else if (product.isOrganic) {
                          <span class="absolute left-2 top-2 rounded-full bg-lime-100 px-2 py-0.5 text-[10px] font-bold text-lime-800">
                            Organic
                          </span>
                        }
                        <span class="absolute right-2 top-2 rounded-full bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 shadow-sm">
                          ⚡ {{ product.deliveryEtaMins }}m
                        </span>
                        @if (product.stockQty <= 0) {
                          <div class="absolute inset-0 flex items-center justify-center bg-white/80 backdrop-blur-[1px]">
                            <span class="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white">
                              Out of Stock
                            </span>
                          </div>
                        } @else if (product.stockQty <= 8) {
                          <span class="absolute bottom-1.5 left-2 rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-700">
                            Only {{ product.stockQty }} left!
                          </span>
                        }
                      </div>

                      <p class="text-[10px] font-semibold text-slate-400 truncate">{{ product.brand || 'Farm Fresh' }}</p>
                      <h3
                        (click)="store.openProductDetail(product)"
                        class="cursor-pointer text-sm font-bold text-slate-900 leading-snug hover:text-teal-700"
                      >
                        {{ product.name }}
                      </h3>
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

                        @if (product.stockQty <= 0) {
                          <button
                            type="button"
                            disabled
                            class="shrink-0 rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500 cursor-not-allowed"
                          >
                            Sold Out
                          </button>
                        } @else if (cart.getQuantity(product.id) === 0) {
                          <button
                            type="button"
                            (click)="cart.addProduct(product)"
                            class="shrink-0 rounded-lg border border-teal-700 bg-teal-50 px-3.5 py-1 text-xs font-extrabold text-teal-800 hover:bg-teal-700 hover:text-white transition"
                          >
                            ADD
                          </button>
                        } @else {
                          <div class="flex items-center gap-2.5 rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-bold text-white">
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

          <!-- RIGHT PERSISTENT SMART CHECKOUT & LIVE GPS TRACKER -->
          <aside class="col-span-4 lg:col-span-3 sticky top-20">
            <app-checkout-tracker-panel orderSource="WEB"></app-checkout-tracker-panel>
          </aside>
        </div>
      </div>
    }

    <!-- MOBILE APP EXPERIENCE (Responsive < md OR Desktop "Mobile App" toggle) -->
    <div
      [class.md:hidden]="!store.mobilePreviewMode()"
      [class.py-4]="store.mobilePreviewMode()"
      [class.flex]="store.mobilePreviewMode()"
      [class.justify-center]="store.mobilePreviewMode()"
    >
      <div
        class="w-full bg-slate-50 pb-28"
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
            <!-- Mobile Live Order Pill -->
            @if (ongoingOrder(); as liveOrd) {
              <button
                type="button"
                (click)="store.activeMobileTab.set('track')"
                class="flex w-full items-center justify-between rounded-2xl bg-slate-900 px-3 py-2 text-left text-white shadow"
              >
                <div class="flex items-center gap-2">
                  <span class="animate-pulse">🛵</span>
                  <div>
                    <p class="text-[11px] font-extrabold">
                      {{ liveOrd.orderNumber }} • {{ liveOrd.etaMins }}m away
                    </p>
                    <p class="text-[10px] text-slate-300">Tap to watch live GPS & PIN {{ liveOrd.deliveryOtp || '4821' }}</p>
                  </div>
                </div>
                <span class="text-xs font-bold text-amber-400">Track →</span>
              </button>
            }

            <!-- Mobile Hero Banner -->
            <div class="flex items-center justify-between rounded-2xl bg-gradient-to-r from-purple-700 via-indigo-700 to-teal-700 p-3 text-white shadow-sm">
              <div>
                <p class="text-xs font-extrabold">⚡ Delivery in {{ store.selectedArea()?.deliveryEtaMins || 10 }} Mins</p>
                <p class="text-[10px] text-indigo-100">Code QUICK50 • Express or Scheduled Slot</p>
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
                (click)="toggleBestseller()"
                class="shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold"
                [class.border-teal-700]="store.bestsellerOnly()"
                [class.bg-teal-50]="store.bestsellerOnly()"
                [class.bg-white]="!store.bestsellerOnly()"
              >
                🔥 Bestsellers
              </button>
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
                    <div
                      (click)="store.openProductDetail(product)"
                      class="relative mb-2 flex h-24 cursor-pointer items-center justify-center rounded-xl bg-slate-50 border border-slate-100"
                    >
                      <img [src]="product.imageUrl" [alt]="product.name" class="h-full w-full object-contain p-1.5" />
                      @if (discountPct(product) > 0) {
                        <span class="absolute left-1 top-1 rounded bg-indigo-600 px-1 py-0.5 text-[9px] font-extrabold text-white">
                          {{ discountPct(product) }}% OFF
                        </span>
                      }
                      @if (product.stockQty <= 0) {
                        <span class="absolute inset-0 flex items-center justify-center rounded-xl bg-white/80 text-[10px] font-extrabold text-slate-700">
                          Out of Stock
                        </span>
                      }
                    </div>
                    <h3
                      (click)="store.openProductDetail(product)"
                      class="text-xs font-bold text-slate-900 leading-tight"
                    >
                      {{ product.name }}
                    </h3>
                    <p class="text-[11px] text-slate-500">{{ product.unitLabel }} • {{ product.shopName }}</p>
                  </div>
                  <div class="mt-2 flex items-center justify-between">
                    <div>
                      <span class="text-sm font-extrabold text-slate-900">₹{{ product.sellingPrice }}</span>
                      @if (product.mrp > product.sellingPrice) {
                        <span class="ml-1 text-[10px] text-slate-400 line-through">₹{{ product.mrp }}</span>
                      }
                    </div>
                    @if (product.stockQty <= 0) {
                      <span class="text-[10px] font-bold text-slate-400">OOS</span>
                    } @else if (cart.getQuantity(product.id) === 0) {
                      <button
                        type="button"
                        (click)="cart.addProduct(product)"
                        class="rounded-lg border border-teal-700 bg-teal-50 px-2.5 py-1 text-[11px] font-extrabold text-teal-800"
                      >
                        ADD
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
              Nearby Dark Stores in {{ store.selectedArea()?.name }}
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
                    ⚡ {{ shop.deliveryEtaMins }} mins • {{ shop.distanceKm }} km • COD & UPI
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

        <!-- Floating Blinkit / Zepto View Cart Bar above Bottom Nav -->
        @if (cart.itemCount() > 0 && store.activeMobileTab() !== 'cart') {
          <div
            class="z-30 px-3"
            [class.fixed]="!store.mobilePreviewMode()"
            [class.bottom-14]="!store.mobilePreviewMode()"
            [class.inset-x-0]="true"
            [class.absolute]="store.mobilePreviewMode()"
            [class.bottom-14]="store.mobilePreviewMode()"
          >
            <button
              type="button"
              (click)="store.activeMobileTab.set('cart')"
              class="flex w-full items-center justify-between rounded-2xl bg-teal-700 px-4 py-2.5 text-white shadow-xl"
            >
              <div class="text-left">
                <p class="text-xs font-extrabold">{{ cart.itemCount() }} items • ₹{{ cart.totalAmount() }}</p>
                <p class="text-[10px] text-teal-100">
                  {{ cart.totalSavings() > 0 ? 'Saving ₹' + cart.totalSavings() + '!' : 'Tap to checkout in 10s' }}
                </p>
              </div>
              <span class="text-xs font-extrabold">View Cart →</span>
            </button>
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

  readonly ongoingOrder = computed(() =>
    this.store
      .myOrders()
      .find((o) => o.orderStatus !== 'DELIVERED' && o.orderStatus !== 'CANCELLED') ?? null
  );

  readonly sidebarCategories: SidebarCategory[] = [
    { key: 'All Items', label: 'All Items', image: 'assets/products/onions.jpg' },
    { key: 'Vegetables', label: 'Fruits & Veg', image: 'assets/products/tomatoes.jpg' },
    { key: 'Leafy Greens', label: 'Leafy Greens', image: 'assets/products/spinach.jpg' },
    { key: 'Milk & Dairy', label: 'Dairy & Eggs', image: 'assets/products/milk.jpg' },
    { key: 'Rice & Oil', label: 'Atta, Rice & Oil', image: 'assets/products/atta.svg' },
    { key: 'Snacks & Drinks', label: 'Snacks & Drinks', image: 'assets/products/colddrink.svg' },
    { key: 'Daily Needs', label: 'Bakery & Needs', image: 'assets/products/bread.jpg' },
    { key: 'Home Care', label: 'Home Care', image: 'assets/products/detergent.svg' },
    { key: 'Local Shops', label: 'Local Shops', image: 'assets/shops/veg_mart.svg' },
  ];

  ngOnInit(): void {
    if (this.store.areas().length === 0) {
      this.store.init();
    }
  }

  discountPct(p: Product): number {
    if (p.mrp <= p.sellingPrice) return 0;
    return Math.round(((p.mrp - p.sellingPrice) / p.mrp) * 100);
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

  toggleBestseller(): void {
    this.store.bestsellerOnly.update((v) => !v);
    this.store.loadCatalog();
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
    this.store.bestsellerOnly.set(false);
    this.store.under50.set(false);
    this.store.codOnly.set(false);
    this.store.organicOnly.set(false);
    this.store.loadCatalog();
  }
}
