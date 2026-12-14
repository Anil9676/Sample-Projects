import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { Area, SearchMode } from '../../core/models/quickcart.models';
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
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 7h12l-1 12H7L6 7Z" />
              <path d="M9 7V5a3 3 0 0 1 6 0v2" />
            </svg>
          </span>
          <span class="text-lg font-bold tracking-tight text-slate-900">QuickCart</span>
        </a>

        <!-- Area Selector Pill -->
        <div class="relative" #areaDropdownWrap>
          <button
            type="button"
            (click)="areaMenuOpen.set(!areaMenuOpen())"
            class="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-teal-800 ring-1 ring-emerald-200 hover:bg-emerald-100 transition"
          >
            <svg class="h-3.5 w-3.5 text-teal-700 shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z"/>
            </svg>
            <span class="truncate max-w-[180px] sm:max-w-none">
              {{ store.selectedArea()?.name || 'Select Area' }},
              {{ store.selectedArea()?.pincode || '' }}
              <span class="hidden sm:inline"> • {{ store.selectedArea()?.deliveryEtaMins || 12 }} Min Delivery</span>
            </span>
            <svg class="h-3.5 w-3.5 text-teal-700" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/>
            </svg>
          </button>

          @if (areaMenuOpen()) {
            <div class="absolute left-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl z-50">
              <p class="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Choose Delivery Locality
              </p>
              @for (area of store.areas(); track area.id) {
                <button
                  type="button"
                  (click)="chooseArea(area)"
                  class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-teal-50 transition"
                  [class.bg-teal-50]="store.selectedArea()?.id === area.id"
                >
                  <div>
                    <p class="font-semibold text-slate-800">{{ area.name }}</p>
                    <p class="text-xs text-slate-500">{{ area.city }} • {{ area.pincode }}</p>
                  </div>
                  <span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                    {{ area.deliveryEtaMins }} mins
                  </span>
                </button>
              }
            </div>
          }
        </div>

        <!-- Unified Segmented Search Bar (Area + Shop Name + Item Name) -->
        <div class="order-last w-full md:order-none md:w-auto md:flex-1 md:max-w-xl">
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
              (ngModelChange)="onSearchInput($event)"
              placeholder="Search item, vegetable, or shop name..."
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
        </div>

        <!-- Quick Nav & Actions -->
        <div class="ml-auto flex items-center gap-2">
          <!-- Desktop Quick Mode Pills -->
          <div class="hidden xl:flex items-center gap-1.5">
            <button
              type="button"
              (click)="quickFilter('Vegetables')"
              class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class.bg-teal-700]="store.selectedCategory() === 'Vegetables'"
              [class.text-white]="store.selectedCategory() === 'Vegetables'"
              [class.bg-white]="store.selectedCategory() !== 'Vegetables'"
              [class.text-slate-700]="store.selectedCategory() !== 'Vegetables'"
              [class.border]="store.selectedCategory() !== 'Vegetables'"
              [class.border-slate-200]="store.selectedCategory() !== 'Vegetables'"
            >
              Vegetables
            </button>
            <button
              type="button"
              (click)="quickFilter('Daily Needs')"
              class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class.bg-teal-700]="store.selectedCategory() === 'Daily Needs'"
              [class.text-white]="store.selectedCategory() === 'Daily Needs'"
              [class.bg-white]="store.selectedCategory() !== 'Daily Needs'"
              [class.text-slate-700]="store.selectedCategory() !== 'Daily Needs'"
              [class.border]="store.selectedCategory() !== 'Daily Needs'"
              [class.border-slate-200]="store.selectedCategory() !== 'Daily Needs'"
            >
              Daily Needs
            </button>
            <button
              type="button"
              (click)="quickFilter('Local Shops')"
              class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class.bg-teal-700]="store.selectedCategory() === 'Local Shops'"
              [class.text-white]="store.selectedCategory() === 'Local Shops'"
              [class.bg-white]="store.selectedCategory() !== 'Local Shops'"
              [class.text-slate-700]="store.selectedCategory() !== 'Local Shops'"
              [class.border]="store.selectedCategory() !== 'Local Shops'"
              [class.border-slate-200]="store.selectedCategory() !== 'Local Shops'"
            >
              Shops
            </button>
          </div>

          <!-- Call & Order CTA -->
          <button
            type="button"
            (click)="store.openCallOrder()"
            class="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 transition"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2Z"/>
            </svg>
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
            title="Switch between Desktop and Mobile App layout"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="7" y="2" width="10" height="20" rx="2"/><path d="M12 18h.01"/>
            </svg>
            <span>{{ store.mobilePreviewMode() ? 'Desktop View' : 'Mobile App' }}</span>
          </button>

          <!-- Profit & Admin Link -->
          <button
            type="button"
            (click)="goToAdminProfit()"
            class="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            title="Owner Profit & Order Operations"
          >
            <svg class="h-3.5 w-3.5 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>
            </svg>
            <span class="hidden lg:inline">Profit & Admin</span>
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
                      Owner Profit Dashboard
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

          <!-- Quick Cart Badge -->
          <button
            type="button"
            (click)="openMobileCart()"
            class="relative flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            aria-label="Open Cart"
          >
            <svg class="h-4 w-4 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/>
              <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>
            </svg>
            <span>{{ cart.itemCount() }}</span>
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
  private readonly router = inject(Router);
  private readonly hostRef = inject(ElementRef);

  readonly areaMenuOpen = signal(false);
  readonly userMenuOpen = signal(false);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.hostRef.nativeElement.contains(event.target)) {
      this.areaMenuOpen.set(false);
      this.userMenuOpen.set(false);
    }
  }

  chooseArea(area: Area): void {
    this.areaMenuOpen.set(false);
    this.store.selectArea(area);
  }

  onSearchModeChange(mode: SearchMode): void {
    this.store.searchMode.set(mode);
    this.store.loadCatalog();
  }

  onSearchInput(value: string): void {
    this.store.searchQuery.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.store.loadCatalog();
    }, 220);
  }

  clearSearch(): void {
    this.store.searchQuery.set('');
    this.store.loadCatalog();
  }

  quickFilter(category: string): void {
    const next = this.store.selectedCategory() === category ? 'All Items' : category;
    this.store.selectedCategory.set(next);
    this.store.selectedShopId.set(null);
    this.router.navigate(['/']);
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

  openMobileCart(): void {
    this.store.activeMobileTab.set('cart');
    this.router.navigate(['/']);
  }

  signOut(): void {
    this.userMenuOpen.set(false);
    this.auth.logout();
    this.store.refreshMyOrders();
    this.router.navigate(['/']);
  }
}
