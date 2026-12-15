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
    <header class="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div class="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-3 py-2.5 sm:px-5">
        <!-- Brand -->
        <a routerLink="/" class="flex items-center gap-2 shrink-0">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-sm">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
          </span>
          <div class="leading-none">
            <span class="block text-base font-extrabold tracking-tight text-slate-900">QuickCart</span>
            <span class="flex items-center gap-1 text-[10px] font-bold text-teal-700">
              <span
                class="inline-block h-1.5 w-1.5 rounded-full"
                [class.bg-emerald-500]="store.realtime.catalogConnected()"
                [class.animate-pulse]="store.realtime.catalogConnected()"
                [class.bg-amber-400]="!store.realtime.catalogConnected()"
              ></span>
              {{ store.realtime.catalogConnected() ? 'LIVE 10-MIN' : 'CONNECTING' }}
            </span>
          </div>
        </a>

        <!-- Blinkit / Zepto Area + Live ETA Pill -->
        <div class="relative" #areaDropdownWrap>
          <button
            type="button"
            (click)="areaMenuOpen.set(!areaMenuOpen())"
            class="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-left ring-1 ring-emerald-200 hover:bg-emerald-100 transition"
          >
            <div>
              <p class="text-[11px] font-extrabold text-teal-900 leading-tight">
                ⚡ Delivery in {{ store.selectedArea()?.deliveryEtaMins || 10 }} mins
              </p>
              <p class="truncate max-w-[165px] sm:max-w-[230px] text-[11px] font-medium text-teal-700">
                {{ store.selectedArea()?.name || 'Select Area' }}, {{ store.selectedArea()?.pincode || '' }} ▾
              </p>
            </div>
          </button>

          @if (areaMenuOpen()) {
            <div class="absolute left-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xl z-50 space-y-1.5">
              <button
                type="button"
                (click)="detectGps()"
                [disabled]="store.detectingLocation()"
                class="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60 transition"
              >
                <span>📍</span>
                <span>{{ store.detectingLocation() ? 'Detecting GPS...' : 'Use Current GPS Location' }}</span>
              </button>

              <p class="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Serviceable Hyperlocal Zones
              </p>
              @for (area of store.areas(); track area.id) {
                <button
                  type="button"
                  (click)="chooseArea(area)"
                  class="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-teal-50 transition"
                  [class.bg-teal-50]="store.selectedArea()?.id === area.id"
                >
                  <div>
                    <p class="font-bold text-slate-800">{{ area.name }}</p>
                    <p class="text-[11px] text-slate-500">{{ area.city }} • {{ area.pincode }}</p>
                  </div>
                  <span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                    ⚡ {{ area.deliveryEtaMins }}m
                  </span>
                </button>
              }
            </div>
          }
        </div>

        <!-- Unified Instant Typeahead Search Bar -->
        <div class="relative order-last w-full md:order-none md:w-auto md:flex-1 md:max-w-xl" #searchWrap>
          <div class="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus-within:border-teal-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-600/15">
            <select
              [ngModel]="store.searchMode()"
              (ngModelChange)="onSearchModeChange($event)"
              aria-label="Search scope"
              class="border-r border-slate-200 bg-transparent py-2 pl-3 pr-2 text-xs font-semibold text-slate-700 outline-none cursor-pointer"
            >
              <option value="all">All</option>
              <option value="items">Items</option>
              <option value="shops">Shops</option>
            </select>
            <svg class="ml-2.5 h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
            </svg>
            <input
              type="text"
              [ngModel]="store.searchQuery()"
              (focus)="openSuggestions()"
              (ngModelChange)="onSearchInput($event)"
              placeholder='Search "tomatoes", "paneer", "milk", or shop...'
              class="w-full bg-transparent px-2.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 outline-none"
            />
            @if (store.searchQuery()) {
              <button
                type="button"
                (click)="clearSearch()"
                class="mr-2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                aria-label="Clear search"
              >
                ✕
              </button>
            }
          </div>

          <!-- Blinkit / Zepto Live Typeahead Dropdown -->
          @if (suggestOpen()) {
            <div class="absolute left-0 right-0 mt-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl z-50 max-h-96 overflow-y-auto space-y-3">
              @if (!store.searchQuery().trim()) {
                <div>
                  <p class="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Trending in {{ store.selectedArea()?.name }}
                  </p>
                  <div class="flex flex-wrap gap-1.5">
                    @for (tag of trendingTags(); track tag) {
                      <button
                        type="button"
                        (click)="applyTrending(tag)"
                        class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:bg-teal-50"
                      >
                        🔍 {{ tag }}
                      </button>
                    }
                  </div>
                </div>
              } @else {
                @if (suggestProducts().length > 0) {
                  <div class="space-y-1.5">
                    <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Instant Item Results</p>
                    @for (p of suggestProducts(); track p.id) {
                      <div class="flex items-center justify-between gap-2 rounded-xl p-1.5 hover:bg-slate-50">
                        <button
                          type="button"
                          (click)="inspectSuggested(p)"
                          class="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <img [src]="p.imageUrl" [alt]="p.name" class="h-9 w-9 rounded-lg border border-slate-100 object-contain p-0.5 bg-white" />
                          <div class="min-w-0">
                            <p class="truncate text-xs font-bold text-slate-900">{{ p.name }}</p>
                            <p class="text-[11px] text-slate-500">{{ p.unitLabel }} • {{ p.shopName }} • ₹{{ p.sellingPrice }}</p>
                          </div>
                        </button>
                        @if (cart.getQuantity(p.id) === 0) {
                          <button
                            type="button"
                            [disabled]="p.stockQty <= 0"
                            (click)="cart.addProduct(p)"
                            class="rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-800 disabled:opacity-40"
                          >
                            {{ p.stockQty > 0 ? '+ ADD' : 'OOS' }}
                          </button>
                        } @else {
                          <div class="flex items-center gap-1.5 rounded-lg bg-teal-700 px-2 py-1 text-[11px] font-bold text-white">
                            <button type="button" (click)="cart.decrementProduct(p.id)">−</button>
                            <span>{{ cart.getQuantity(p.id) }}</span>
                            <button type="button" (click)="cart.addProduct(p)">+</button>
                          </div>
                        }
                      </div>
                    }
                  </div>
                }
                @if (suggestShops().length > 0) {
                  <div class="space-y-1 border-t border-slate-100 pt-2">
                    <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Partner Shops</p>
                    @for (s of suggestShops(); track s.id) {
                      <button
                        type="button"
                        (click)="pickSuggestedShop(s)"
                        class="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-left text-xs hover:bg-teal-50"
                      >
                        <span class="font-bold text-slate-800">🏪 {{ s.name }}</span>
                        <span class="text-[11px] font-semibold text-teal-700">⚡ {{ s.deliveryEtaMins }}m</span>
                      </button>
                    }
                  </div>
                }
                @if (suggestProducts().length === 0 && suggestShops().length === 0) {
                  <p class="py-2 text-center text-xs text-slate-500">
                    No instant match. Try Call & Order for special neighborhood requests!
                  </p>
                }
              }
            </div>
          }
        </div>

        <!-- Quick Nav & Actions -->
        <div class="ml-auto flex items-center gap-2">
          <!-- Call & Order CTA -->
          <button
            type="button"
            (click)="store.openCallOrder()"
            class="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 transition"
          >
            <span>📞</span>
            <span class="hidden sm:inline">Call & Order</span>
          </button>

          <!-- Mobile App Preview Toggle (Desktop only) -->
          <button
            type="button"
            (click)="toggleMobileView()"
            class="hidden md:flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition"
            [class.border-teal-600]="store.mobilePreviewMode()"
            [class.bg-teal-50]="store.mobilePreviewMode()"
            [class.text-teal-800]="store.mobilePreviewMode()"
            [class.border-slate-200]="!store.mobilePreviewMode()"
            [class.text-slate-700]="!store.mobilePreviewMode()"
          >
            <span>📱</span>
            <span>{{ store.mobilePreviewMode() ? 'Desktop View' : 'Mobile App' }}</span>
          </button>

          <!-- Profit & Admin Live Ops Link -->
          <button
            type="button"
            (click)="goToAdminProfit()"
            class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            title="Live Operations, Inventory & Owner Profit"
          >
            <span>📊</span>
            <span class="hidden lg:inline">Live Ops & Profit</span>
          </button>

          <!-- Account / Auth -->
          @if (auth.isAuthenticated()) {
            <div class="relative" #userMenuWrap>
              <button
                type="button"
                (click)="userMenuOpen.set(!userMenuOpen())"
                class="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 transition"
              >
                <span class="flex h-5 w-5 items-center justify-center rounded-full bg-teal-700 text-[10px] font-bold text-white">
                  {{ auth.currentUser()?.fullName?.charAt(0)?.toUpperCase() || 'U' }}
                </span>
                <span class="hidden sm:inline max-w-[90px] truncate">{{ auth.currentUser()?.fullName }}</span>
              </button>

              @if (userMenuOpen()) {
                <div class="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl z-50">
                  <div class="border-b border-slate-100 px-2.5 py-2">
                    <p class="text-xs font-bold text-slate-900">{{ auth.currentUser()?.fullName }}</p>
                    <p class="text-[11px] text-slate-500">
                      {{ auth.currentUser()?.mobile || auth.currentUser()?.email }}
                    </p>
                    <span class="mt-1 inline-block rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
                      {{ auth.currentUser()?.role }}
                    </span>
                  </div>
                  @if (auth.isAdmin()) {
                    <a
                      routerLink="/admin"
                      (click)="userMenuOpen.set(false)"
                      class="mt-1 block rounded-lg px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                    >
                      Live Ops & Profit Dashboard
                    </a>
                  }
                  <a
                    routerLink="/"
                    (click)="userMenuOpen.set(false)"
                    class="mt-1 block rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Storefront & Orders
                  </a>
                  <button
                    type="button"
                    (click)="signOut()"
                    class="mt-1 w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Sign Out
                  </button>
                </div>
              }
            </div>
          } @else {
            <button
              type="button"
              (click)="store.openAuth('login')"
              class="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition"
            >
              Sign In
            </button>
          }

          <!-- Quick Cart Pill -->
          <button
            type="button"
            (click)="openCartTab()"
            class="relative flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-teal-800 transition"
            aria-label="Open Cart"
          >
            <span>🛒</span>
            <span>{{ cart.itemCount() }}</span>
            @if (cart.totalAmount() > 0) {
              <span class="hidden sm:inline border-l border-teal-500 pl-1.5">₹{{ cart.totalAmount() }}</span>
            }
          </button>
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
  readonly trendingTags = signal<string[]>([
    'Tomatoes',
    'Milk',
    'Onions',
    'Paneer',
    'Atta',
    'Eggs',
    'Cold Drink',
  ]);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.hostRef.nativeElement.contains(event.target)) {
      this.areaMenuOpen.set(false);
      this.userMenuOpen.set(false);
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
    const areaId = this.store.selectedArea()?.id ?? 1;
    if (this.store.searchQuery().trim()) {
      this.fetchSuggestions(areaId, this.store.searchQuery());
    }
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
      this.fetchSuggestions(areaId, value);
    }, 180);
  }

  private fetchSuggestions(areaId: number, q: string): void {
    this.api.suggestCatalog(areaId, q).subscribe({
      next: (res) => {
        this.suggestProducts.set(res.products);
        this.suggestShops.set(res.shops);
        if (res.trending?.length) this.trendingTags.set(res.trending);
      },
    });
  }

  applyTrending(tag: string): void {
    this.store.searchQuery.set(tag);
    this.suggestOpen.set(false);
    this.router.navigate(['/']);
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
    this.router.navigate(['/']);
    this.store.loadCatalog();
  }

  clearSearch(): void {
    this.store.searchQuery.set('');
    this.suggestProducts.set([]);
    this.suggestShops.set([]);
    this.store.loadCatalog();
  }

  toggleMobileView(): void {
    this.router.navigate(['/']);
    this.store.toggleMobilePreview();
  }

  goToAdminProfit(): void {
    if (this.auth.isAdmin()) {
      this.router.navigate(['/admin']);
    } else {
      this.store.openAuth('login');
    }
  }

  openCartTab(): void {
    this.store.activeMobileTab.set('cart');
    this.router.navigate(['/']);
  }

  signOut(): void {
    this.userMenuOpen.set(false);
    this.auth.logout();
    this.store.onSignedOut();
    this.router.navigate(['/']);
  }
}
