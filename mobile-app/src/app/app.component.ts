import { Location } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { StorefrontService } from './core/services/storefront.service';
import { AuthModalComponent } from './features/auth/auth-modal.component';
import { CallOrderModalComponent } from './features/call-order/call-order-modal.component';
import { HeaderComponent } from './shared/header/header.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, AuthModalComponent, CallOrderModalComponent],
  template: `
    <div class="min-h-screen bg-slate-50 text-slate-900">
      <app-header></app-header>
      <router-outlet></router-outlet>
      <app-auth-modal></app-auth-modal>
      <app-call-order-modal></app-call-order-modal>
    </div>
  `,
})
export class AppComponent implements OnInit {
  private readonly store = inject(StorefrontService);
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
