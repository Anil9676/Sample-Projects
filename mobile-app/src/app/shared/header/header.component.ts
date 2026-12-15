import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { Area, Product, SearchMode, Shop } from '../../core/models/quickcart.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { StorefrontService } from '../../core/services/storefront.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <header class="sticky top-0 z-40 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)]">
      <div class="mx-auto max-w-2xl px-3 py-2.5 space-y-2">
        <!-- Top Native App Bar -->
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <a routerLink="/" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </a>

            <!-- Area Selector -->
            <div class="relative min-w-0" #areaWrap>
              <button
                type="button"
                (click)="areaMenuOpen.set(!areaMenuOpen())"
                class="flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1 text-left ring-1 ring-emerald-200 truncate"
              >
                <div>
                  <span class="block text-[10px] font-extrabold text-teal-900 leading-tight">
                    ⚡ {{ store.selectedArea()?.deliveryEtaMins || 10 }}m Delivery
                  </span>
                  <span class="block truncate max-w-[145px] text-[11px] font-semibold text-teal-700">
                    {{ store.selectedArea()?.name || 'Area' }} ▾
                  </span>
                </div>
              </button>

              @if (areaMenuOpen()) {
                <div class="absolute left-0 mt-1.5 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl z-50 space-y-1">
                  <button
                    type="button"
                    (click)="detectGps()"
                    class="flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2 text-xs font-bold text-white"
                  >
                    📍 Use Current GPS Location
                  </button>
                  @for (area of store.areas(); track area.id) {
                    <button
                      type="button"
                      (click)="chooseArea(area)"
                      class="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-teal-50"
                      [class.bg-teal-50]="store.selectedArea()?.id === area.id"
                    >
                      <span>
                        <span class="block font-bold text-slate-800">{{ area.name }}</span>
                        <span class="text-[11px] text-slate-500">{{ area.city }} • {{ area.pincode }}</span>
                      </span>
                      <span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                        ⚡ {{ area.deliveryEtaMins }}m
                      </span>
                    </button>
                  }
                </div>
              }
            </div>
          </div>

          <!-- Quick App Icons -->
          <div class="flex items-center gap-1.5 shrink-0">
            <span
              class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold"
              [class.bg-emerald-100]="store.realtime.catalogConnected()"
              [class.text-emerald-800]="store.realtime.catalogConnected()"
              [class.bg-slate-100]="!store.realtime.catalogConnected()"
            >
              ● LIVE
            </span>

            <button
              type="button"
              (click)="store.openCallOrder()"
              class="rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200"
            >
              📞 Call
            </button>

            <button
              type="button"
              (click)="goToAdmin()"
              class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700"
              title="Live Ops & Profit"
            >
              📊
            </button>

            @if (auth.isAuthenticated()) {
              <button
                type="button"
                (click)="userMenuOpen.set(!userMenuOpen())"
                class="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white"
              >
                {{ auth.currentUser()?.fullName?.charAt(0)?.toUpperCase() || 'U' }}
              </button>
            } @else {
              <button
                type="button"
                (click)="store.openAuth('login')"
                class="rounded-lg bg-teal-700 px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                Sign In
              </button>
            }
          </div>
        </div>

        @if (userMenuOpen() && auth.isAuthenticated()) {
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-2.5 flex items-center justify-between text-xs">
            <div>
              <p class="font-bold text-slate-900">{{ auth.currentUser()?.fullName }}</p>
              <p class="text-[11px] text-slate-500">{{ auth.currentUser()?.mobile || auth.currentUser()?.email }}</p>
            </div>
            <div class="flex items-center gap-2">
              @if (auth.isAdmin()) {
                <a routerLink="/admin" (click)="userMenuOpen.set(false)" class="font-bold text-teal-700">
                  Live Ops
                </a>
              }
              <button type="button" (click)="signOut()" class="font-bold text-rose-600">Sign Out</button>
            </div>
          </div>
        }

        <!-- Segmented Search Bar with Typeahead -->
        <div class="relative">
          <div class="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-teal-600 focus-within:bg-white">
            <select
              [ngModel]="store.searchMode()"
              (ngModelChange)="onSearchModeChange($event)"
              aria-label="Search scope"
              class="border-r border-slate-200 bg-transparent py-2 pl-2.5 pr-1.5 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="all">All</option>
              <option value="items">Items</option>
              <option value="shops">Shops</option>
            </select>
            <input
              type="text"
              [ngModel]="store.searchQuery()"
              (focus)="openSuggestions()"
              (ngModelChange)="onSearchInput($event)"
              placeholder='Search "tomatoes", "paneer", "milk"...'
              class="w-full bg-transparent px-2.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none"
            />
            @if (store.searchQuery()) {
              <button type="button" (click)="clearSearch()" class="px-2.5 text-xs text-slate-400">✕</button>
            }
          </div>

          @if (suggestOpen()) {
            <div class="absolute left-0 right-0 mt-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xl z-50 max-h-80 overflow-y-auto space-y-2">
              @if (!store.searchQuery().trim()) {
                <div class="flex flex-wrap gap-1.5">
                  @for (tag of trendingTags(); track tag) {
                    <button
                      type="button"
                      (click)="applyTrending(tag)"
                      class="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      🔍 {{ tag }}
                    </button>
                  }
                </div>
              } @else {
                @for (p of suggestProducts(); track p.id) {
                  <div class="flex items-center justify-between gap-2 rounded-xl p-1">
                    <button
                      type="button"
                      (click)="inspectSuggested(p)"
                      class="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <img [src]="p.imageUrl" [alt]="p.name" class="h-8 w-8 rounded border border-slate-100 object-contain" />
                      <div class="min-w-0">
                        <p class="truncate text-xs font-bold text-slate-900">{{ p.name }}</p>
                        <p class="text-[10px] text-slate-500">{{ p.unitLabel }} • ₹{{ p.sellingPrice }}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      [disabled]="p.stockQty <= 0"
                      (click)="cart.addProduct(p)"
                      class="rounded-lg bg-teal-700 px-2.5 py-1 text-[10px] font-bold text-white disabled:opacity-40"
                    >
                      + ADD
                    </button>
                  </div>
                }
                @for (s of suggestShops(); track s.id) {
                  <button
                    type="button"
                    (click)="pickSuggestedShop(s)"
                    class="flex w-full items-center justify-between rounded-xl px-2 py-1 text-left text-xs hover:bg-teal-50"
                  >
                    <span class="font-bold text-slate-800">🏪 {{ s.name }}</span>
                    <span class="text-[10px] font-semibold text-teal-700">⚡ {{ s.deliveryEtaMins }}m</span>
                  </button>
                }
              }
            </div>
          }
        </div>
      </div>
    </header>
  `,
})
export class HeaderComponent {
  readonly store = inject(StorefrontService);
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly hostRef = inject(ElementRef);

  readonly areaMenuOpen = signal(false);
  readonly userMenuOpen = signal(false);
  readonly suggestOpen = signal(false);
  readonly suggestProducts = signal<Product[]>([]);
  readonly suggestShops = signal<Shop[]>([]);
  readonly trendingTags = signal<string[]>(['Tomatoes', 'Milk', 'Onions', 'Paneer', 'Atta', 'Eggs']);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.hostRef.nativeElement.contains(event.target)) {
      this.areaMenuOpen.set(false);
      this.suggestOpen.set(false);
    }
  }

  chooseArea(area: Area): void {
    this.areaMenuOpen.set(false);
    this.store.selectArea(area);
  }

  detectGps(): void {
    this.areaMenuOpen.set(false);
    this.store.detectCurrentLocation();
  }

  openSuggestions(): void {
    this.suggestOpen.set(true);
  }

  onSearchModeChange(mode: SearchMode): void {
    this.store.searchMode.set(mode);
    this.store.loadCatalog();
  }

  onSearchInput(value: string): void {
    this.store.searchQuery.set(value);
    this.suggestOpen.set(true);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.store.loadCatalog();
      const areaId = this.store.selectedArea()?.id ?? 1;
      this.api.suggestCatalog(areaId, value).subscribe({
        next: (res) => {
          this.suggestProducts.set(res.products);
          this.suggestShops.set(res.shops);
        },
      });
    }, 200);
  }

  applyTrending(tag: string): void {
    this.store.searchQuery.set(tag);
    this.suggestOpen.set(false);
    this.store.loadCatalog();
  }

  inspectSuggested(p: Product): void {
    this.suggestOpen.set(false);
    this.store.openProductDetail(p);
  }

  pickSuggestedShop(s: Shop): void {
    this.suggestOpen.set(false);
    this.store.selectedShopId.set(s.id);
    this.store.selectedCategory.set('All Items');
    this.store.loadCatalog();
  }

  clearSearch(): void {
    this.store.searchQuery.set('');
    this.suggestProducts.set([]);
    this.suggestShops.set([]);
    this.store.loadCatalog();
  }

  goToAdmin(): void {
    if (this.auth.isAdmin()) {
      this.router.navigate(['/admin']);
    } else {
      this.store.openAuth('login');
    }
  }

  signOut(): void {
    this.userMenuOpen.set(false);
    this.auth.logout();
    this.store.onSignedOut();
    this.router.navigate(['/']);
  }
}
