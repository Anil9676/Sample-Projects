import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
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

  ngOnInit(): void {
    this.store.init();
  }
}
