import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { StorefrontService } from './core/services/storefront.service';
import { AuthModalComponent } from './features/auth/auth-modal.component';
import { CallOrderModalComponent } from './features/call-order/call-order-modal.component';
import { ProductDetailModalComponent } from './features/home/product-detail-modal.component';
import { HeaderComponent } from './shared/header/header.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    HeaderComponent,
    AuthModalComponent,
    CallOrderModalComponent,
    ProductDetailModalComponent,
  ],
  template: `
    <div class="min-h-screen bg-slate-50 text-slate-900">
      <app-header></app-header>

      <!-- Live Real-Time Toast Stack -->
      @if (store.liveToasts().length > 0) {
        <div class="fixed right-4 top-20 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 pointer-events-none">
          @for (toast of store.liveToasts(); track toast.id) {
            <div
              class="pointer-events-auto flex items-start justify-between gap-2 rounded-2xl border bg-white p-3 shadow-xl transition"
              [class.border-emerald-300]="toast.tone === 'emerald'"
              [class.border-teal-300]="toast.tone === 'teal'"
              [class.border-amber-300]="toast.tone === 'amber'"
              [class.border-rose-300]="toast.tone === 'rose'"
            >
              <div>
                <p class="text-xs font-extrabold text-slate-900">{{ toast.title }}</p>
                <p class="text-[11px] text-slate-600 mt-0.5">{{ toast.detail }}</p>
              </div>
              <button
                type="button"
                (click)="store.dismissToast(toast.id)"
                class="text-xs text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>
          }
        </div>
      }

      <router-outlet></router-outlet>
      <app-auth-modal></app-auth-modal>
      <app-call-order-modal></app-call-order-modal>
      <app-product-detail-modal></app-product-detail-modal>
    </div>
  `,
})
export class AppComponent implements OnInit {
  readonly store = inject(StorefrontService);

  ngOnInit(): void {
    this.store.init();
  }
}
