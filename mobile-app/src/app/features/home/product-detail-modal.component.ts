import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import type { Product } from '../../core/models/quickcart.models';
import { CartService } from '../../core/services/cart.service';
import { StorefrontService } from '../../core/services/storefront.service';

@Component({
  selector: 'app-product-detail-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (store.selectedProductModal(); as product) {
      <div
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 p-0 sm:p-4 backdrop-blur-sm"
        (click)="store.closeProductDetail()"
      >
        <div
          class="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
          (click)="$event.stopPropagation()"
        >
          <div class="relative flex h-56 items-center justify-center bg-slate-50 border-b border-slate-100 p-6">
            <img [src]="product.imageUrl" [alt]="product.name" class="h-full w-full object-contain" />
            @if (discountPct(product) > 0) {
              <span class="absolute left-4 top-4 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
                {{ discountPct(product) }}% OFF
              </span>
            }
            <button
              type="button"
              (click)="store.closeProductDetail()"
              class="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-600 shadow hover:bg-slate-100"
              aria-label="Close product details"
            >
              ✕
            </button>
          </div>

          <div class="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                  {{ product.brand || 'Farm Fresh' }} • {{ product.category }}
                </p>
                <h2 class="mt-0.5 text-lg font-extrabold text-slate-900">{{ product.name }}</h2>
                <p class="text-xs text-slate-500">
                  {{ product.shopName }} • ⚡ {{ product.deliveryEtaMins }} mins delivery
                </p>
              </div>
              <div class="text-right shrink-0">
                <p class="text-xl font-extrabold text-slate-900">₹{{ product.sellingPrice }}</p>
                @if (product.mrp > product.sellingPrice) {
                  <p class="text-xs text-slate-400 line-through">MRP ₹{{ product.mrp }}</p>
                }
              </div>
            </div>

            <!-- Pack Size Variants (Blinkit/Zepto style) -->
            @if (variants().length > 1) {
              <div class="space-y-1.5">
                <p class="text-xs font-bold text-slate-700">Select Pack Size</p>
                <div class="flex flex-wrap gap-2">
                  @for (v of variants(); track v.id) {
                    <button
                      type="button"
                      (click)="store.openProductDetail(v)"
                      class="rounded-xl border px-3 py-2 text-left text-xs transition"
                      [class.border-teal-700]="v.id === product.id"
                      [class.bg-teal-50]="v.id === product.id"
                      [class.border-slate-200]="v.id !== product.id"
                    >
                      <span class="block font-bold text-slate-900">{{ v.unitLabel }}</span>
                      <span class="text-[11px] font-semibold text-teal-800">₹{{ v.sellingPrice }}</span>
                    </button>
                  }
                </div>
              </div>
            }

            <p class="text-xs leading-relaxed text-slate-600">
              {{ product.description || 'Quality-checked fresh inventory packed hygienically at your nearby QuickCart partner dark store.' }}
            </p>

            <div class="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center text-[11px]">
              <div>
                <p class="text-slate-400 font-medium">Shelf Life</p>
                <p class="font-bold text-slate-800 mt-0.5">{{ product.shelfLife || '2-3 days' }}</p>
              </div>
              <div>
                <p class="text-slate-400 font-medium">Live Stock</p>
                <p
                  class="font-bold mt-0.5"
                  [class.text-rose-600]="product.stockQty <= 8"
                  [class.text-emerald-700]="product.stockQty > 8"
                >
                  {{ product.stockQty > 0 ? product.stockQty + ' left' : 'Out of Stock' }}
                </p>
              </div>
              <div>
                <p class="text-slate-400 font-medium">Payment</p>
                <p class="font-bold text-slate-800 mt-0.5">
                  {{ product.codEligible ? 'COD & UPI' : 'Online Only' }}
                </p>
              </div>
            </div>

            <div class="flex items-center justify-between gap-3 pt-1">
              <div>
                <p class="text-[11px] text-slate-500">Selected: {{ product.unitLabel }}</p>
                <p class="text-base font-extrabold text-slate-900">₹{{ product.sellingPrice }}</p>
              </div>

              @if (product.stockQty <= 0) {
                <button
                  type="button"
                  disabled
                  class="rounded-xl bg-slate-200 px-6 py-3 text-xs font-bold text-slate-500 cursor-not-allowed"
                >
                  Currently Out of Stock
                </button>
              } @else if (cart.getQuantity(product.id) === 0) {
                <button
                  type="button"
                  (click)="cart.addProduct(product)"
                  class="rounded-xl bg-teal-700 px-8 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-800 transition"
                >
                  + Add to Cart
                </button>
              } @else {
                <div class="flex items-center gap-4 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm">
                  <button type="button" (click)="cart.decrementProduct(product.id)" class="px-1">−</button>
                  <span>{{ cart.getQuantity(product.id) }}</span>
                  <button type="button" (click)="cart.addProduct(product)" class="px-1">+</button>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class ProductDetailModalComponent {
  readonly store = inject(StorefrontService);
  readonly cart = inject(CartService);

  readonly variants = computed(() => {
    const current = this.store.selectedProductModal();
    if (!current || !current.skuGroup) return current ? [current] : [];
    const matches = this.store.products().filter((p) => p.skuGroup === current.skuGroup);
    return matches.length > 0 ? matches : [current];
  });

  discountPct(p: Product): number {
    if (p.mrp <= p.sellingPrice) return 0;
    return Math.round(((p.mrp - p.sellingPrice) / p.mrp) * 100);
  }
}
