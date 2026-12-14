import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Order, PaymentMethod } from '../../core/models/quickcart.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { StorefrontService } from '../../core/services/storefront.service';

@Component({
  selector: 'app-checkout-tracker-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-4">
      <!-- CART & CHECKOUT CARD -->
      @if (showCartSection) {
        <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 class="text-sm font-bold text-slate-900">
              Your Cart ({{ cart.itemCount() }} {{ cart.itemCount() === 1 ? 'Item' : 'Items' }})
            </h2>
            @if (cart.items().length > 0) {
              <button
                type="button"
                (click)="cart.clear()"
                class="text-[11px] font-semibold text-slate-400 hover:text-rose-600"
              >
                Clear
              </button>
            }
          </div>

          @if (cart.items().length === 0) {
            <div class="py-6 text-center space-y-2">
              <p class="text-xs font-medium text-slate-500">
                Your basket is empty. Tap <span class="font-bold text-teal-700">+ ADD</span> on vegetables or daily needs to start!
              </p>
              <button
                type="button"
                (click)="store.openCallOrder()"
                class="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
              >
                Or Call & Order by Phone
              </button>
            </div>
          } @else {
            <!-- Cart Lines -->
            <div class="mt-3 space-y-2.5 max-h-52 overflow-y-auto pr-1">
              @for (entry of cart.items(); track entry.product.id) {
                <div class="flex items-center justify-between gap-2 text-xs">
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-semibold text-slate-800">{{ entry.product.name }}</p>
                    <p class="text-[11px] text-slate-400">
                      {{ entry.product.unitLabel }} • {{ entry.product.shopName }}
                    </p>
                  </div>
                  <div class="flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-50 px-1.5 py-0.5 text-teal-800">
                    <button
                      type="button"
                      (click)="cart.decrementProduct(entry.product.id)"
                      class="px-1 font-bold hover:text-teal-950"
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span class="min-w-[14px] text-center font-bold">{{ entry.quantity }}</span>
                    <button
                      type="button"
                      (click)="cart.addProduct(entry.product)"
                      class="px-1 font-bold hover:text-teal-950"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                  <span class="w-12 text-right font-bold text-slate-800">
                    ₹{{ entry.product.sellingPrice * entry.quantity }}
                  </span>
                </div>
              }
            </div>

            <!-- Free Delivery Nudge -->
            <div class="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-medium text-teal-800">
              @if (cart.freeDeliveryShortfall() > 0) {
                Add <span class="font-bold">₹{{ cart.freeDeliveryShortfall() }}</span> more for
                <span class="font-bold">FREE Delivery</span> (orders ₹{{ cart.freeDeliveryThreshold }}+)
              } @else {
                <span class="font-bold">Free Delivery Unlocked!</span> Fast doorstep arrival in
                {{ store.selectedArea()?.deliveryEtaMins || 12 }} mins
              }
            </div>

            <!-- Bill Totals -->
            <div class="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
              <div class="flex justify-between">
                <span>Items Subtotal</span>
                <span class="font-semibold text-slate-800">₹{{ cart.itemsSubtotal() }}</span>
              </div>
              <div class="flex justify-between">
                <span>Delivery Fee</span>
                <span class="font-semibold" [class.text-emerald-700]="cart.deliveryFee() === 0">
                  {{ cart.deliveryFee() === 0 ? 'FREE' : '₹' + cart.deliveryFee() }}
                </span>
              </div>
              <div class="flex justify-between">
                <span>Platform Handling Fee</span>
                <span>₹{{ cart.platformFee() }}</span>
              </div>
              <div class="flex justify-between border-t border-slate-100 pt-1.5 text-sm font-bold text-slate-900">
                <span>Total Payable</span>
                <span>₹{{ cart.totalAmount() }}</span>
              </div>
            </div>

            <!-- Address & Mobile -->
            <div class="mt-3 space-y-2 border-t border-slate-100 pt-3">
              <div>
                <label class="mb-1 block text-[11px] font-semibold text-slate-600">
                  Door Delivery Address ({{ store.selectedArea()?.name }})
                </label>
                <input
                  type="text"
                  [(ngModel)]="deliveryAddress"
                  placeholder="House / Flat No, Street, Landmark"
                  class="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label class="mb-1 block text-[11px] font-semibold text-slate-600">
                  Contact Mobile (10 digits)
                </label>
                <input
                  type="tel"
                  maxlength="10"
                  [(ngModel)]="contactMobile"
                  placeholder="9876543210"
                  class="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <!-- Payment Mode Selector (COD vs UPI / Card) -->
            <div class="mt-3 space-y-2">
              <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Payment Options
              </p>
              <button
                type="button"
                (click)="setPayment('COD')"
                class="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition"
                [class.border-teal-700]="cart.paymentMethod() === 'COD'"
                [class.bg-teal-50]="cart.paymentMethod() === 'COD'"
                [class.border-slate-200]="cart.paymentMethod() !== 'COD'"
              >
                <span
                  class="flex h-4 w-4 items-center justify-center rounded-full border"
                  [class.border-teal-700]="cart.paymentMethod() === 'COD'"
                  [class.border-slate-300]="cart.paymentMethod() !== 'COD'"
                >
                  @if (cart.paymentMethod() === 'COD') {
                    <span class="h-2 w-2 rounded-full bg-teal-700"></span>
                  }
                </span>
                <span class="block">
                  <span class="block font-bold text-slate-900">Cash on Delivery (COD)</span>
                  <span class="block text-[10px] text-slate-500">Pay cash or scan QR when rider arrives</span>
                </span>
              </button>

              <button
                type="button"
                (click)="setPayment('UPI')"
                class="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition"
                [class.border-teal-700]="cart.paymentMethod() !== 'COD'"
                [class.bg-teal-50]="cart.paymentMethod() !== 'COD'"
                [class.border-slate-200]="cart.paymentMethod() === 'COD'"
              >
                <span
                  class="flex h-4 w-4 items-center justify-center rounded-full border"
                  [class.border-teal-700]="cart.paymentMethod() !== 'COD'"
                  [class.border-slate-300]="cart.paymentMethod() === 'COD'"
                >
                  @if (cart.paymentMethod() !== 'COD') {
                    <span class="h-2 w-2 rounded-full bg-teal-700"></span>
                  }
                </span>
                <span class="block">
                  <span class="block font-bold text-slate-900">UPI / Card / NetBanking</span>
                  <span class="block text-[10px] text-slate-500">GPay, PhonePe, Paytm, Visa / Mastercard</span>
                </span>
              </button>

              @if (cart.paymentMethod() !== 'COD') {
                <div class="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                  <div class="flex gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      (click)="setPayment('UPI')"
                      class="flex-1 rounded-lg py-1"
                      [class.bg-teal-700]="cart.paymentMethod() === 'UPI'"
                      [class.text-white]="cart.paymentMethod() === 'UPI'"
                      [class.bg-white]="cart.paymentMethod() !== 'UPI'"
                    >
                      UPI App
                    </button>
                    <button
                      type="button"
                      (click)="setPayment('CARD')"
                      class="flex-1 rounded-lg py-1"
                      [class.bg-teal-700]="cart.paymentMethod() === 'CARD'"
                      [class.text-white]="cart.paymentMethod() === 'CARD'"
                      [class.bg-white]="cart.paymentMethod() !== 'CARD'"
                    >
                      Debit / Credit Card
                    </button>
                  </div>
                  <input
                    type="text"
                    [(ngModel)]="onlinePayRef"
                    [placeholder]="cart.paymentMethod() === 'UPI' ? 'Enter UPI ID (e.g. anil@okaxis)' : 'Card ending / Last 4 digits (e.g. 4242)'"
                    class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
                  />
                </div>
              }
            </div>

            @if (orderError()) {
              <div class="mt-2.5 rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 border border-rose-200">
                {{ orderError() }}
              </div>
            }
            @if (orderSuccessBanner()) {
              <div class="mt-2.5 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800 border border-emerald-200">
                {{ orderSuccessBanner() }}
              </div>
            }

            <button
              type="button"
              [disabled]="placing()"
              (click)="placeOrder()"
              class="mt-3 w-full rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50 transition"
            >
              @if (placing()) {
                Placing Order...
              } @else if (!auth.isAuthenticated()) {
                Sign In to Place Order (₹{{ cart.totalAmount() }})
              } @else {
                Place {{ cart.paymentMethod() }} Order • ₹{{ cart.totalAmount() }}
              }
            </button>
          }
        </section>
      }

      <!-- LIVE DELIVERY TRACKER CARD -->
      @if (showTrackerSection) {
        <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold text-slate-900">Live Delivery Tracker</h2>
              @if (trackedOrder()) {
                <p class="text-[11px] text-slate-500">
                  Order <span class="font-bold text-slate-800">{{ trackedOrder()!.orderNumber }}</span>
                  • {{ trackedOrder()!.paymentMethod }} ₹{{ trackedOrder()!.totalAmount }}
                </p>
              }
            </div>
            @if (store.myOrders().length > 1) {
              <select
                [ngModel]="trackedOrder()?.orderNumber"
                (ngModelChange)="selectTrackedOrder($event)"
                aria-label="Select order to track"
                class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700"
              >
                @for (ord of store.myOrders(); track ord.id) {
                  <option [value]="ord.orderNumber">{{ ord.orderNumber }} ({{ ord.orderStatus }})</option>
                }
              </select>
            }
          </div>

          @if (trackedOrder(); as order) {
            <!-- Interactive SVG Neighborhood Delivery Map -->
            <div class="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <svg viewBox="0 0 320 130" class="w-full h-32 block">
                <rect width="320" height="130" fill="#eef2f6"/>
                <!-- Street grid -->
                <path d="M0 32 H320 M0 74 H320 M0 108 H320 M55 0 V130 M145 0 V130 M240 0 V130" stroke="#ffffff" stroke-width="6"/>
                <rect x="70" y="42" width="60" height="22" rx="4" fill="#d9f99d" opacity="0.65"/>
                <rect x="160" y="10" width="65" height="16" rx="4" fill="#dbeafe" opacity="0.7"/>
                <!-- Delivery route path -->
                <path
                  d="M44 88 L95 88 L95 48 L205 48 L205 32 L274 32"
                  fill="none"
                  stroke="#94a3b8"
                  stroke-width="3"
                  stroke-dasharray="5 4"
                />
                <path
                  d="M44 88 L95 88 L95 48 L205 48 L205 32 L274 32"
                  fill="none"
                  stroke="#0f766e"
                  stroke-width="3.5"
                  stroke-linecap="round"
                  [attr.stroke-dasharray]="'320'"
                  [attr.stroke-dashoffset]="320 - (320 * routeProgress() / 100)"
                />
                <!-- Shop Pin -->
                <circle cx="44" cy="88" r="11" fill="#0f766e"/>
                <text x="44" y="92" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="bold">S</text>
                <!-- Customer Home Pin -->
                <circle cx="274" cy="32" r="11" fill="#15803d"/>
                <text x="274" y="36" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="bold">H</text>
                <!-- Live Rider Position -->
                <g [attr.transform]="'translate(' + riderCoords().x + ',' + riderCoords().y + ')'">
                  <circle r="12" fill="#f59e0b" opacity="0.25"/>
                  <circle r="7" fill="#f59e0b" stroke="#ffffff" stroke-width="2"/>
                </g>
              </svg>
              <span class="absolute bottom-1.5 left-2 rounded bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700 shadow-sm">
                {{ order.shopName }} → {{ order.areaName }}
              </span>
            </div>

            <!-- Rider Strip -->
            <div class="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 border border-slate-100">
              <div class="flex items-center gap-2.5">
                <span class="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
                  {{ order.riderName.charAt(0) }}
                </span>
                <div>
                  <p class="text-xs font-bold text-slate-900">
                    Rider: {{ order.riderName }}
                    <span class="font-semibold text-teal-700">
                      • {{ order.orderStatus === 'DELIVERED' ? 'Delivered' : order.etaMins + ' mins away' }}
                    </span>
                  </p>
                  <p class="text-[11px] text-slate-500">
                    {{ order.items.length }} items • {{ order.paymentStatus === 'PAID' ? 'Paid Online' : 'Pay COD at Door' }}
                  </p>
                </div>
              </div>
              <a
                [href]="'tel:+91' + order.riderPhone"
                class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                Call Rider
              </a>
            </div>

            <!-- 4-Step Progress Tracker -->
            <div class="pt-1">
              <div class="flex items-center justify-between">
                @for (step of order.trackingSteps; track step.key; let last = $last) {
                  <div class="flex flex-1 items-center" [class.flex-none]="last">
                    <div class="flex flex-col items-center">
                      <span
                        class="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition"
                        [class.bg-teal-700]="step.completed"
                        [class.text-white]="step.completed"
                        [class.ring-4]="step.active"
                        [class.ring-teal-100]="step.active"
                        [class.bg-slate-200]="!step.completed"
                        [class.text-slate-500]="!step.completed"
                      >
                        {{ step.completed ? '✓' : '•' }}
                      </span>
                      <span
                        class="mt-1 text-[10px] whitespace-nowrap"
                        [class.font-bold]="step.active || step.completed"
                        [class.text-teal-800]="step.completed"
                        [class.text-slate-400]="!step.completed"
                      >
                        {{ step.label }}
                      </span>
                    </div>
                    @if (!last) {
                      <div
                        class="mx-1 mb-4 h-0.5 flex-1 rounded"
                        [class.bg-teal-700]="step.completed"
                        [class.bg-slate-200]="!step.completed"
                      ></div>
                    }
                  </div>
                }
              </div>
            </div>

            @if (order.orderStatus !== 'DELIVERED' && order.orderStatus !== 'CANCELLED') {
              <button
                type="button"
                (click)="simulateStep(order)"
                class="w-full rounded-lg border border-teal-200 bg-teal-50 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 transition"
              >
                Simulate Next Delivery Step (Live Demo)
              </button>
            }
          } @else {
            <div class="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center space-y-2">
              <p class="text-xs text-slate-600">
                Sign in to track your live deliveries, rider location, and order history.
              </p>
              <button
                type="button"
                (click)="store.openAuth('login')"
                class="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Sign In to Track Orders
              </button>
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class CheckoutTrackerPanelComponent implements OnInit, OnDestroy {
  @Input() showCartSection = true;
  @Input() showTrackerSection = true;
  @Input() orderSource: 'WEB' | 'MOBILE' = 'WEB';

  readonly store = inject(StorefrontService);
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly api = inject(ApiService);

  deliveryAddress = '';
  contactMobile = '';
  onlinePayRef = '';

  readonly placing = signal(false);
  readonly orderError = signal('');
  readonly orderSuccessBanner = signal('');
  readonly trackedOrder = computed(() => this.store.activeOrder());

  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const user = this.auth.currentUser();
      if (user) {
        if (!this.deliveryAddress) {
          this.deliveryAddress = user.defaultAddress || '';
        }
        if (!this.contactMobile) {
          this.contactMobile = user.mobile || '';
        }
      }
    });
  }

  ngOnInit(): void {
    this.pollTimer = setInterval(() => {
      if (this.auth.isAuthenticated()) {
        this.store.refreshMyOrders();
      }
    }, 10000);
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  setPayment(method: PaymentMethod): void {
    this.cart.paymentMethod.set(method);
  }

  placeOrder(): void {
    if (!this.auth.isAuthenticated()) {
      this.store.openAuth('login');
      return;
    }

    const area = this.store.selectedArea();
    if (!area) {
      this.orderError.set('Please select your delivery area first.');
      return;
    }
    if (this.deliveryAddress.trim().length < 5) {
      this.orderError.set('Enter your complete doorstep delivery address.');
      return;
    }
    if (!/^\d{10}$/.test(this.contactMobile.trim())) {
      this.orderError.set('Enter a valid 10-digit mobile number.');
      return;
    }

    this.placing.set(true);
    this.orderError.set('');
    this.orderSuccessBanner.set('');

    this.api
      .placeOrder({
        areaId: area.id,
        deliveryAddress: this.deliveryAddress.trim(),
        contactMobile: this.contactMobile.trim(),
        paymentMethod: this.cart.paymentMethod(),
        paymentRef: this.onlinePayRef.trim() || undefined,
        source: this.orderSource,
        items: this.cart.items().map((entry) => ({
          productId: entry.product.id,
          quantity: entry.quantity,
        })),
      })
      .subscribe({
        next: ({ order }) => {
          this.placing.set(false);
          this.cart.clear();
          this.store.activeOrder.set(order);
          this.store.refreshMyOrders();
          this.store.loadCatalog();
          this.orderSuccessBanner.set(
            `Order ${order.orderNumber} placed (${order.paymentMethod})! Tracking live below.`
          );
          if (this.orderSource === 'MOBILE') {
            this.store.activeMobileTab.set('track');
          }
        },
        error: (err) => {
          this.placing.set(false);
          this.orderError.set(err?.error?.error || 'Could not place order.');
        },
      });
  }

  selectTrackedOrder(orderNumber: string): void {
    const match = this.store.myOrders().find((o) => o.orderNumber === orderNumber);
    if (match) this.store.activeOrder.set(match);
  }

  simulateStep(order: Order): void {
    this.api.advanceDemoOrder(order.orderNumber).subscribe({
      next: ({ order: updated }) => {
        this.store.activeOrder.set(updated);
        this.store.refreshMyOrders();
      },
    });
  }

  routeProgress(): number {
    const status = this.trackedOrder()?.orderStatus;
    if (status === 'PLACED') return 18;
    if (status === 'PACKED') return 44;
    if (status === 'OUT_FOR_DELIVERY') return 76;
    if (status === 'DELIVERED') return 100;
    return 0;
  }

  riderCoords(): { x: number; y: number } {
    const status = this.trackedOrder()?.orderStatus;
    if (status === 'PLACED') return { x: 65, y: 88 };
    if (status === 'PACKED') return { x: 112, y: 48 };
    if (status === 'OUT_FOR_DELIVERY') return { x: 205, y: 36 };
    if (status === 'DELIVERED') return { x: 274, y: 32 };
    return { x: 44, y: 88 };
  }
}
