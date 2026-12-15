import { CommonModule, Location } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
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

      @if (store.liveToasts().length > 0) {
        <div class="fixed right-3 top-20 z-50 flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-2 pointer-events-none">
          @for (toast of store.liveToasts(); track toast.id) {
            <div class="pointer-events-auto flex items-start justify-between gap-2 rounded-2xl border border-teal-200 bg-white p-3 shadow-xl">
              <div>
                <p class="text-xs font-extrabold text-slate-900">{{ toast.title }}</p>
                <p class="text-[11px] text-slate-600 mt-0.5">{{ toast.detail }}</p>
              </div>
              <button type="button" (click)="store.dismissToast(toast.id)" class="text-xs text-slate-400">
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
  private readonly location = inject(Location);

  ngOnInit(): void {
    this.store.init();
    this.initNativeBridge();
  }

  private async initNativeBridge(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;

    try {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setBackgroundColor({ color: '#0f766e' });
      await SplashScreen.hide();

      CapacitorApp.addListener('backButton', ({ canGoBack }) => {
        if (this.store.selectedProductModal()) {
          this.store.closeProductDetail();
          return;
        }
        if (this.store.authModalOpen()) {
          this.store.closeAuth();
          return;
        }
        if (this.store.callOrderModalOpen()) {
          this.store.closeCallOrder();
          return;
        }
        if (this.store.activeMobileTab() !== 'home') {
          this.store.activeMobileTab.set('home');
          return;
        }
        if (canGoBack) {
          this.location.back();
        } else {
          CapacitorApp.exitApp();
        }
      });
    } catch {
      // Ignore native bridge errors when running outside device runtime
    }
  }
}
