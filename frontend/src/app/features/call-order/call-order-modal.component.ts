import { CommonModule } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { StorefrontService } from '../../core/services/storefront.service';

@Component({
  selector: 'app-call-order-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (store.callOrderModalOpen()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
        <div class="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <!-- Banner -->
          <div class="flex items-center justify-between bg-gradient-to-r from-teal-700 to-emerald-700 px-5 py-4 text-white">
            <div>
              <h2 class="text-base font-bold">Call & Order — Easy Phone Shopping</h2>
              <p class="text-xs text-teal-100">
                Prefer speaking on phone? Call directly or request a 2-minute callback!
              </p>
            </div>
            <button
              type="button"
              (click)="store.closeCallOrder()"
              class="rounded-lg p-1.5 text-teal-100 hover:bg-teal-600 hover:text-white"
            >
              ✕
            </button>
          </div>

          <div class="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
            <!-- Direct Tap-to-Call Box -->
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  Direct Order Desk Helpline
                </p>
                <p class="text-lg font-extrabold text-slate-900">+91 98765 01234</p>
                <p class="text-[11px] text-slate-600">Open Daily 6:00 AM – 11:00 PM • COD & UPI Accepted</p>
              </div>
              <a
                href="tel:+919876501234"
                class="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-600 transition"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2Z"/>
                </svg>
                Call Now
              </a>
            </div>

            @if (ticketSuccess()) {
              <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center space-y-1.5">
                <p class="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Callback Request Confirmed
                </p>
                <p class="text-lg font-extrabold text-slate-900">Ticket {{ ticketSuccess() }}</p>
                <p class="text-xs text-slate-600">
                  Our local order specialist will call your number within 2 minutes to confirm your items & doorstep delivery.
                </p>
                <button
                  type="button"
                  (click)="resetForm()"
                  class="mt-2 rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Place Another Call Order
                </button>
              </div>
            } @else {
              @if (errorMsg()) {
                <div class="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 border border-rose-200">
                  {{ errorMsg() }}
                </div>
              }

              <div class="space-y-3">
                <p class="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Or Request Instant Callback & Tell Us Your Items
                </p>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Your Name</label>
                    <input
                      type="text"
                      [(ngModel)]="customerName"
                      placeholder="e.g. Lakshmi Devi"
                      class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">10-Digit Mobile</label>
                    <input
                      type="tel"
                      maxlength="10"
                      [(ngModel)]="contactMobile"
                      placeholder="9876543210"
                      class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>
                </div>

                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Delivery Area</label>
                    <select
                      [(ngModel)]="areaId"
                      class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                    >
                      @for (area of store.areas(); track area.id) {
                        <option [ngValue]="area.id">{{ area.name }} ({{ area.pincode }})</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Preferred Shop (Optional)</label>
                    <select
                      [(ngModel)]="preferredShopId"
                      class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                    >
                      <option [ngValue]="null">Any Nearest Shop</option>
                      @for (shop of store.shops(); track shop.id) {
                        <option [ngValue]="shop.id">{{ shop.name }}</option>
                      }
                    </select>
                  </div>
                </div>

                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">
                    Items You Need (Vegetables / Daily Needs)
                  </label>
                  <textarea
                    rows="3"
                    [(ngModel)]="requestedItemsText"
                    placeholder="e.g. 1 kg Tomatoes, 1 kg Onions, 1 L Milk Carton, 1 Whole Wheat Bread"
                    class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  ></textarea>
                </div>

                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">Payment Preference</label>
                  <div class="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      (click)="paymentPreference = 'COD'"
                      class="rounded-xl border px-3 py-2 text-xs font-semibold transition"
                      [class.border-teal-700]="paymentPreference === 'COD'"
                      [class.bg-teal-50]="paymentPreference === 'COD'"
                      [class.text-teal-800]="paymentPreference === 'COD'"
                      [class.border-slate-200]="paymentPreference !== 'COD'"
                    >
                      Cash on Delivery (COD)
                    </button>
                    <button
                      type="button"
                      (click)="paymentPreference = 'UPI'"
                      class="rounded-xl border px-3 py-2 text-xs font-semibold transition"
                      [class.border-teal-700]="paymentPreference === 'UPI'"
                      [class.bg-teal-50]="paymentPreference === 'UPI'"
                      [class.text-teal-800]="paymentPreference === 'UPI'"
                      [class.border-slate-200]="paymentPreference !== 'UPI'"
                    >
                      UPI / PhonePe on Call
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  [disabled]="busy()"
                  (click)="submitCallOrder()"
                  class="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition"
                >
                  {{ busy() ? 'Submitting Request...' : 'Request 2-Min Call & Order' }}
                </button>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class CallOrderModalComponent {
  readonly store = inject(StorefrontService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);

  customerName = '';
  contactMobile = '';
  areaId = 1;
  preferredShopId: number | null = null;
  requestedItemsText = '';
  paymentPreference: 'COD' | 'UPI' = 'COD';

  readonly busy = signal(false);
  readonly errorMsg = signal('');
  readonly ticketSuccess = signal('');

  constructor() {
    effect(() => {
      const user = this.auth.currentUser();
      if (user) {
        if (!this.customerName) this.customerName = user.fullName;
        if (!this.contactMobile) this.contactMobile = user.mobile ?? '';
      }
      const area = this.store.selectedArea();
      if (area) {
        this.areaId = area.id;
      }
    });
  }

  submitCallOrder(): void {
    if (!this.customerName.trim() || !/^\d{10}$/.test(this.contactMobile.trim())) {
      this.errorMsg.set('Enter your name and a valid 10-digit mobile number.');
      return;
    }
    if (this.requestedItemsText.trim().length < 3) {
      this.errorMsg.set('Tell us at least one item you want delivered.');
      return;
    }
    const targetAreaId = this.areaId || this.store.selectedArea()?.id || 1;

    this.busy.set(true);
    this.errorMsg.set('');
    this.api
      .createCallOrder({
        customerName: this.customerName.trim(),
        contactMobile: this.contactMobile.trim(),
        areaId: targetAreaId,
        preferredShopId: this.preferredShopId,
        requestedItemsText: this.requestedItemsText.trim(),
        paymentPreference: this.paymentPreference,
      })
      .subscribe({
        next: (res) => {
          this.busy.set(false);
          this.ticketSuccess.set(res.ticketNumber);
        },
        error: (err) => {
          this.busy.set(false);
          this.errorMsg.set(err?.error?.error || 'Could not submit callback request.');
        },
      });
  }

  resetForm(): void {
    this.ticketSuccess.set('');
    this.requestedItemsText = '';
  }
}
