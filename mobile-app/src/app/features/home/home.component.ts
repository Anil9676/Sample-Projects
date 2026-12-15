import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Product, Shop } from '../../core/models/quickcart.models';
import { CartService } from '../../core/services/cart.service';
import { StorefrontService } from '../../core/services/storefront.service';
import { CheckoutTrackerPanelComponent } from './checkout-tracker-panel.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, CheckoutTrackerPanelComponent],
  template: `
    <div class="mx-auto max-w-2xl bg-slate-50 pb-28">
      @if (store.activeMobileTab() === 'home') {
        <div class="p-3 space-y-3">
          <!-- Floating Live Active Order Strip -->
          @if (ongoingOrder(); as liveOrd) {
            <button
              type="button"
              (click)="store.activeMobileTab.set('track')"
              class="flex w-full items-center justify-between rounded-2xl bg-slate-900 px-3 py-2.5 text-left text-white shadow"
            >
              <div class="flex items-center gap-2.5">
                <span class="animate-pulse text-base">🛵</span>
                <div>
                  <p class="text-xs font-extrabold">
                    {{ liveOrd.orderNumber }} • Arriving in {{ liveOrd.etaMins }} mins
                  </p>
                  <p class="text-[10px] text-slate-300">
                    Rider {{ liveOrd.riderName }} • Handover PIN {{ liveOrd.deliveryOtp || '4821' }}
                  </p>
                </div>
              </div>
              <span class="text-xs font-extrabold text-amber-400">Live Map →</span>
            </button>
          }

          <!-- Mobile Zepto / Blinkit Hero Banner -->
          <div class="flex items-center justify-between rounded-2xl bg-gradient-to-r from-purple-700 via-indigo-700 to-teal-700 p-3.5 text-white shadow-sm">
            <div>
              <p class="text-xs font-extrabold">
                ⚡ Door Delivery in {{ store.selectedArea()?.deliveryEtaMins || 10 }} Mins
              </p>
              <p class="text-[11px] text-indigo-100">Use QUICK50 • Express or Scheduled Slot</p>
            </div>
            <button
              type="button"
              (click)="store.openCallOrder()"
              class="rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-900"
            >
              📞 Call Order
            </button>
          </div>

          <!-- Horizontal Category Strip -->
          <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            @for (cat of mobileCategories; track cat.key) {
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

          <!-- Quick Filter Pills -->
          <div class="flex gap-2 overflow-x-auto no-scrollbar">
            <select
              [ngModel]="store.selectedShopId()"
              (ngModelChange)="selectShopFilter($event)"
              aria-label="Filter by shop"
              class="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
            >
              <option [ngValue]="null">All Shops ({{ store.shops().length }})</option>
              @for (shop of store.shops(); track shop.id) {
                <option [ngValue]="shop.id">{{ shop.name }}</option>
              }
            </select>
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
                    class="relative mb-2 flex h-28 cursor-pointer items-center justify-center rounded-xl bg-slate-50 border border-slate-100"
                  >
                    <img [src]="product.imageUrl" [alt]="product.name" class="h-full w-full object-contain p-1.5" />
                    @if (discountPct(product) > 0) {
                      <span class="absolute left-1.5 top-1.5 rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                        {{ discountPct(product) }}% OFF
                      </span>
                    }
                    <span class="absolute right-1.5 top-1.5 rounded-full bg-white/95 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 shadow-sm">
                      ⚡ {{ product.deliveryEtaMins }}m
                    </span>
                    @if (product.stockQty <= 0) {
                      <span class="absolute inset-0 flex items-center justify-center rounded-xl bg-white/80 text-[10px] font-extrabold text-slate-700">
                        Out of Stock
                      </span>
                    }
                  </div>
                  <h3 (click)="store.openProductDetail(product)" class="text-xs font-bold text-slate-900 leading-tight">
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
            Local Dark Stores in {{ store.selectedArea()?.name }}
          </h2>
          @for (shop of store.shops(); track shop.id) {
            <div
              (click)="browseShop(shop)"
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

      <!-- Floating View Cart Bar -->
      @if (cart.itemCount() > 0 && store.activeMobileTab() !== 'cart') {
        <div class="fixed bottom-14 inset-x-0 z-30 mx-auto max-w-2xl px-3">
          <button
            type="button"
            (click)="store.activeMobileTab.set('cart')"
            class="flex w-full items-center justify-between rounded-2xl bg-teal-700 px-4 py-2.5 text-white shadow-xl"
          >
            <div class="text-left">
              <p class="text-xs font-extrabold">{{ cart.itemCount() }} items • ₹{{ cart.totalAmount() }}</p>
              <p class="text-[10px] text-teal-100">
                {{ cart.totalSavings() > 0 ? 'Saving ₹' + cart.totalSavings() + '!' : 'Tap to checkout' }}
              </p>
            </div>
            <span class="text-xs font-extrabold">View Cart →</span>
          </button>
        </div>
      }

      <!-- Fixed Native Bottom Tab Bar -->
      <nav class="fixed bottom-0 inset-x-0 z-30 mx-auto max-w-2xl grid grid-cols-5 border-t border-slate-200 bg-white py-1.5 text-[10px] font-semibold text-slate-500 pb-safe">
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
          class="flex flex-col items-center py-1"
          [class.text-teal-700]="store.activeMobileTab() === 'cart'"
        >
          <span class="text-base">🛒</span>
          <span>Cart ({{ cart.itemCount() }})</span>
        </button>
      </nav>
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

  readonly mobileCategories = [
    { key: 'All Items', label: 'All Items', image: 'assets/products/onions.jpg' },
    { key: 'Vegetables', label: 'Fruits & Veg', image: 'assets/products/tomatoes.jpg' },
    { key: 'Leafy Greens', label: 'Leafy Greens', image: 'assets/products/spinach.jpg' },
    { key: 'Milk & Dairy', label: 'Dairy & Eggs', image: 'assets/products/milk.jpg' },
    { key: 'Rice & Oil', label: 'Atta & Oil', image: 'assets/products/atta.svg' },
    { key: 'Snacks & Drinks', label: 'Snacks', image: 'assets/products/colddrink.svg' },
    { key: 'Daily Needs', label: 'Daily Needs', image: 'assets/products/bread.jpg' },
    { key: 'Home Care', label: 'Home Care', image: 'assets/products/detergent.svg' },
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
    this.store.loadCatalog();
  }

  selectShopFilter(shopId: number | null): void {
    this.store.selectedShopId.set(shopId);
    this.store.loadCatalog();
  }

  browseShop(shop: Shop): void {
    this.store.selectedShopId.set(shop.id);
    this.store.selectedCategory.set('All Items');
    this.store.activeMobileTab.set('home');
    this.store.loadCatalog();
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
}
