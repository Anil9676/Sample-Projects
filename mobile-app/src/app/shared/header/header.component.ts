import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import type { Area, SearchMode } from '../../core/models/quickcart.models';
import { AuthService } from '../../core/services/auth.service';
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
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M6 7h12l-1 12H7L6 7Z" />
                <path d="M9 7V5a3 3 0 0 1 6 0v2" />
              </svg>
            </a>

            <!-- Area Selector -->
            <div class="relative min-w-0" #areaWrap>
              <button
                type="button"
                (click)="areaMenuOpen.set(!areaMenuOpen())"
                class="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-teal-800 ring-1 ring-emerald-200 truncate"
              >
                <span class="truncate max-w-[140px]">
                  {{ store.selectedArea()?.name || 'Area' }} • {{ store.selectedArea()?.deliveryEtaMins || 12 }}m
                </span>
                <span>▾</span>
              </button>

              @if (areaMenuOpen()) {
                <div class="absolute left-0 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl z-50">
                  @for (area of store.areas(); track area.id) {
                    <button
                      type="button"
                      (click)="chooseArea(area)"
                      class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-teal-50"
                      [class.bg-teal-50]="store.selectedArea()?.id === area.id"
                    >
                      <span>
                        <span class="block font-bold text-slate-800">{{ area.name }}</span>
                        <span class="text-[11px] text-slate-500">{{ area.city }} • {{ area.pincode }}</span>
                      </span>
                      <span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                        {{ area.deliveryEtaMins }}m
                      </span>
                    </button>
                  }
                </div>
              }
            </div>
          </div>

          <!-- Quick App Icons -->
          <div class="flex items-center gap-1.5 shrink-0">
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
              title="Owner Profit"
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
                  Profit
                </a>
              }
              <button type="button" (click)="signOut()" class="font-bold text-rose-600">Sign Out</button>
            </div>
          </div>
        }

        <!-- Segmented Search Bar -->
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
            (ngModelChange)="onSearchInput($event)"
            placeholder="Search vegetable, daily item, or shop..."
            class="w-full bg-transparent px-2.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none"
          />
          @if (store.searchQuery()) {
            <button type="button" (click)="clearSearch()" class="px-2.5 text-xs text-slate-400">✕</button>
          }
        </div>
      </div>
    </header>
  `,
})
export class HeaderComponent {
  readonly store = inject(StorefrontService);
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly hostRef = inject(ElementRef);

  readonly areaMenuOpen = signal(false);
  readonly userMenuOpen = signal(false);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.hostRef.nativeElement.contains(event.target)) {
      this.areaMenuOpen.set(false);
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
    this.searchTimer = setTimeout(() => this.store.loadCatalog(), 220);
  }

  clearSearch(): void {
    this.store.searchQuery.set('');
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
    this.store.refreshMyOrders();
    this.router.navigate(['/']);
  }
}
