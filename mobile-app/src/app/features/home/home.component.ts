import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Shop } from '../../core/models/quickcart.models';
import { CartService } from '../../core/services/cart.service';
import { StorefrontService } from '../../core/services/storefront.service';
import { CheckoutTrackerPanelComponent } from './checkout-tracker-panel.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, CheckoutTrackerPanelComponent],
  template: `
    <div class="mx-auto max-w-2xl bg-slate-50 pb-24">
      @if (store.activeMobileTab() === 'home') {
        <div class="p-3 space-y-3">
          <!-- Mobile Hero Banner -->
          <div class="flex items-center justify-between rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-700 p-3.5 text-white shadow-sm">
            <div>
              <p class="text-xs font-bold">
                Door Delivery in {{ store.selectedArea()?.deliveryEtaMins || 12 }} Mins
              </p>
              <p class="text-[11px] text-teal-100">Vegetables, Daily Needs • COD & UPI</p>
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
                  <div class="relative mb-2 flex h-28 items-center justify-center rounded-xl bg-white border border-slate-100">
                    <img [src]="product.imageUrl" [alt]="product.name" class="h-full w-full object-contain p-1.5" />
                    <span class="absolute right-1.5 top-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {{ product.deliveryEtaMins }}m
                    </span>
                  </div>
                  <h3 class="text-xs font-bold text-slate-900 leading-tight">{{ product.name }}</h3>
                  <p class="text-[11px] text-slate-500">{{ product.unitLabel }} • {{ product.shopName }}</p>
                </div>

                <div class="mt-2 flex items-center justify-between">
                  <div>
                    <span class="text-sm font-extrabold text-slate-900">₹{{ product.sellingPrice }}</span>
                    @if (product.mrp > product.sellingPrice) {
                      <span class="ml-1 text-[10px] text-slate-400 line-through">₹{{ product.mrp }}</span>
                    }
                  </div>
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
            Local Shops in {{ store.selectedArea()?.name }}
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
                  {{ shop.deliveryEtaMins }} mins • {{ shop.distanceKm }} km • COD & UPI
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

  readonly mobileCategories = [
    { key: 'All Items', label: 'All Items', image: 'assets/products/onions.jpg' },
    { key: 'Vegetables', label: 'Vegetables', image: 'assets/products/tomatoes.jpg' },
    { key: 'Leafy Greens', label: 'Leafy Greens', image: 'assets/products/spinach.jpg' },
    { key: 'Milk & Dairy', label: 'Milk & Dairy', image: 'assets/products/milk.jpg' },
    { key: 'Rice & Oil', label: 'Rice & Oil', image: 'assets/products/rice.jpg' },
    { key: 'Daily Needs', label: 'Daily Needs', image: 'assets/products/bread.jpg' },
  ];

  ngOnInit(): void {
    if (this.store.areas().length === 0) {
      this.store.init();
    }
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
