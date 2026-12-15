import { CommonModule } from '@angular/common';
import { Component, Input, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type {
  DeliveryMode,
  DeliverySlot,
  Order,
  PaymentMethod,
  Product,
  SavedAddress,
} from '../../core/models/quickcart.models';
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
      <!-- CART & SMART QUICK-COMMERCE CHECKOUT -->
      @if (showCartSection) {
        <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div>
              <h2 class="text-sm font-extrabold text-slate-900">
                Your Basket ({{ cart.itemCount() }} {{ cart.itemCount() === 1 ? 'item' : 'items' }})
              </h2>
              <p class="text-[11px] font-semibold text-teal-700">
                {{ cart.deliveryMode() === 'EXPRESS' ? '⚡ ' + (store.selectedArea()?.deliveryEtaMins || 10) + '-min Express' : '🕒 ' + cart.deliverySlot() }}
              </p>
            </div>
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
            <div class="py-6 text-center space-y-2.5">
              <p class="text-xs font-medium text-slate-500">
                Your basket is empty. Tap <span class="font-bold text-teal-700">+ ADD</span> on vegetables, dairy, or snacks!
              </p>
              <button
                type="button"
                (click)="store.openCallOrder()"
                class="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
              >
                📞 Or Call & Order by Phone
              </button>
            </div>
          } @else {
            <!-- Savings Ribbon (Zepto / Blinkit style) -->
            @if (cart.totalSavings() > 0) {
              <div class="flex items-center justify-between rounded-xl bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white shadow-sm">
                <span>🎉 Saving ₹{{ cart.totalSavings() }} on this order!</span>
                <span>MRP + Promo</span>
              </div>
            }

            <!-- Free Delivery Progress Bar -->
            <div class="rounded-xl bg-teal-50/80 px-3 py-2 space-y-1.5 border border-teal-100">
              <div class="flex items-center justify-between text-[11px] font-semibold text-teal-900">
                @if (cart.freeDeliveryShortfall() > 0) {
                  <span>Add <span class="font-extrabold">₹{{ cart.freeDeliveryShortfall() }}</span> for FREE delivery</span>
                } @else {
                  <span>✅ FREE Delivery Unlocked!</span>
                }
                <span class="text-[10px] text-teal-700">{{ cart.freeDeliveryProgress() }}%</span>
              </div>
              <div class="h-1.5 w-full overflow-hidden rounded-full bg-teal-100">
                <div
                  class="h-full rounded-full bg-teal-600 transition-all duration-300"
                  [style.width.%]="cart.freeDeliveryProgress()"
                ></div>
              </div>
            </div>

            <!-- Cart Items -->
            <div class="space-y-2.5 max-h-48 overflow-y-auto pr-1">
              @for (entry of cart.items(); track entry.product.id) {
                <div class="flex items-center justify-between gap-2 text-xs">
                  <img
                    [src]="entry.product.imageUrl"
                    [alt]="entry.product.name"
                    class="h-9 w-9 rounded-lg border border-slate-100 object-contain p-0.5 shrink-0"
                  />
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-bold text-slate-800">{{ entry.product.name }}</p>
                    <p class="text-[10px] text-slate-400">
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
                  <div class="w-12 text-right">
                    <span class="block font-bold text-slate-900">
                      ₹{{ entry.product.sellingPrice * entry.quantity }}
                    </span>
                    @if (entry.product.mrp > entry.product.sellingPrice) {
                      <span class="block text-[10px] text-slate-400 line-through">
                        ₹{{ entry.product.mrp * entry.quantity }}
                      </span>
                    }
                  </div>
                </div>
              }
            </div>

            <!-- Before You Checkout Upsells (Instamart / Blinkit style) -->
            @if (upsellSuggestions().length > 0) {
              <div class="border-t border-slate-100 pt-2.5">
                <p class="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Last-Minute Cravings
                </p>
                <div class="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  @for (up of upsellSuggestions(); track up.id) {
                    <div class="flex w-36 shrink-0 items-center justify-between gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                      <img [src]="up.imageUrl" [alt]="up.name" class="h-7 w-7 rounded object-contain bg-white" />
                      <div class="min-w-0 flex-1">
                        <p class="truncate text-[10px] font-bold text-slate-800">{{ up.name }}</p>
                        <p class="text-[10px] font-semibold text-teal-700">₹{{ up.sellingPrice }}</p>
                      </div>
                      <button
                        type="button"
                        (click)="cart.addProduct(up)"
                        class="rounded-md bg-teal-700 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-teal-800"
                      >
                        +
                      </button>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Delivery Speed / Slot (Zepto 10m vs BigBasket Scheduled) -->
            <div class="border-t border-slate-100 pt-2.5 space-y-1.5">
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Delivery Speed & Slot
              </p>
              <div class="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  (click)="selectDeliveryMode('EXPRESS')"
                  class="rounded-xl border px-2.5 py-2 text-left text-[11px] transition"
                  [class.border-teal-700]="cart.deliveryMode() === 'EXPRESS'"
                  [class.bg-teal-50]="cart.deliveryMode() === 'EXPRESS'"
                  [class.border-slate-200]="cart.deliveryMode() !== 'EXPRESS'"
                >
                  <span class="block font-extrabold text-slate-900">⚡ Express</span>
                  <span class="text-[10px] text-teal-700 font-semibold">
                    {{ store.selectedArea()?.deliveryEtaMins || 10 }}-12 mins
                  </span>
                </button>
                <button
                  type="button"
                  (click)="selectDeliveryMode('SCHEDULED')"
                  class="rounded-xl border px-2.5 py-2 text-left text-[11px] transition"
                  [class.border-teal-700]="cart.deliveryMode() === 'SCHEDULED'"
                  [class.bg-teal-50]="cart.deliveryMode() === 'SCHEDULED'"
                  [class.border-slate-200]="cart.deliveryMode() !== 'SCHEDULED'"
                >
                  <span class="block font-extrabold text-slate-900">🕒 Scheduled</span>
                  <span class="text-[10px] text-emerald-700 font-semibold">FREE Delivery Slot</span>
                </button>
              </div>
              @if (cart.deliveryMode() === 'SCHEDULED' && scheduledSlots().length > 0) {
                <select
                  [ngModel]="cart.deliverySlot()"
                  (ngModelChange)="cart.deliverySlot.set($event)"
                  aria-label="Choose scheduled delivery slot"
                  class="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none"
                >
                  @for (s of scheduledSlots(); track s.id) {
                    <option [value]="s.label">{{ s.label }} (Free)</option>
                  }
                </select>
              }
            </div>

            <!-- Coupons & Promos -->
            <div class="border-t border-slate-100 pt-2.5 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Promo Coupons
                </span>
                @if (cart.appliedCoupon()) {
                  <button
                    type="button"
                    (click)="removeCoupon()"
                    class="text-[10px] font-bold text-rose-600 hover:underline"
                  >
                    Remove {{ cart.appliedCoupon()!.code }}
                  </button>
                }
              </div>

              <div class="flex gap-1.5 overflow-x-auto no-scrollbar">
                @for (c of store.coupons(); track c.id) {
                  <button
                    type="button"
                    (click)="applyCouponCode(c.code)"
                    class="shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold transition"
                    [class.border-emerald-600]="cart.appliedCoupon()?.code === c.code"
                    [class.bg-emerald-50]="cart.appliedCoupon()?.code === c.code"
                    [class.text-emerald-800]="cart.appliedCoupon()?.code === c.code"
                    [class.border-dashed]="cart.appliedCoupon()?.code !== c.code"
                    [class.border-slate-300]="cart.appliedCoupon()?.code !== c.code"
                    [class.text-slate-700]="cart.appliedCoupon()?.code !== c.code"
                    [title]="c.description"
                  >
                    🏷️ {{ c.code }}
                  </button>
                }
              </div>

              <div class="flex gap-1.5">
                <input
                  type="text"
                  [(ngModel)]="couponInput"
                  placeholder="Enter code (e.g. QUICK50)"
                  class="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs uppercase outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  (click)="applyCouponCode(couponInput)"
                  class="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Apply
                </button>
              </div>
              @if (couponStatusMsg()) {
                <p class="text-[11px] font-semibold text-teal-700">{{ couponStatusMsg() }}</p>
              }
            </div>

            <!-- Delivery Partner Tip (Swiggy Instamart / Blinkit style) -->
            <div class="border-t border-slate-100 pt-2.5 space-y-1.5">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-slate-700">Tip your delivery partner</span>
                <span class="text-[10px] text-slate-400">100% goes to rider</span>
              </div>
              <div class="grid grid-cols-4 gap-1.5">
                @for (amt of [0, 10, 20, 30]; track amt) {
                  <button
                    type="button"
                    (click)="cart.riderTip.set(amt)"
                    class="rounded-lg border py-1 text-xs font-bold transition"
                    [class.border-teal-700]="cart.riderTip() === amt"
                    [class.bg-teal-50]="cart.riderTip() === amt"
                    [class.text-teal-800]="cart.riderTip() === amt"
                    [class.border-slate-200]="cart.riderTip() !== amt"
                    [class.text-slate-600]="cart.riderTip() !== amt"
                  >
                    {{ amt === 0 ? 'None' : '₹' + amt }}
                  </button>
                }
              </div>
            </div>

            <!-- Bill Details -->
            <div class="space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
              <div class="flex justify-between">
                <span>Items Subtotal</span>
                <span class="font-semibold text-slate-800">₹{{ cart.itemsSubtotal() }}</span>
              </div>
              @if (cart.couponDiscount() > 0) {
                <div class="flex justify-between text-emerald-700 font-semibold">
                  <span>Coupon ({{ cart.appliedCoupon()?.code }})</span>
                  <span>−₹{{ cart.couponDiscount() }}</span>
                </div>
              }
              <div class="flex justify-between">
                <span>Delivery Fee</span>
                <span class="font-semibold" [class.text-emerald-700]="cart.deliveryFee() === 0">
                  {{ cart.deliveryFee() === 0 ? 'FREE' : '₹' + cart.deliveryFee() }}
                </span>
              </div>
              <div class="flex justify-between">
                <span>Handling Fee</span>
                <span>₹{{ cart.platformFee() }}</span>
              </div>
              @if (cart.riderTip() > 0) {
                <div class="flex justify-between text-teal-800">
                  <span>Rider Tip</span>
                  <span>₹{{ cart.riderTip() }}</span>
                </div>
              }
              <div class="flex justify-between border-t border-slate-100 pt-1.5 text-sm font-extrabold text-slate-900">
                <span>To Pay</span>
                <span>₹{{ cart.totalAmount() }}</span>
              </div>
            </div>

            <!-- Saved Addresses & Instructions -->
            <div class="space-y-2 border-t border-slate-100 pt-2.5">
              @if (store.savedAddresses().length > 0) {
                <div class="flex items-center justify-between">
                  <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Saved Addresses
                  </span>
                  <button
                    type="button"
                    (click)="showNewAddressForm.set(!showNewAddressForm())"
                    class="text-[10px] font-bold text-teal-700 hover:underline"
                  >
                    {{ showNewAddressForm() ? 'Cancel' : '+ Save New' }}
                  </button>
                </div>
                <div class="flex gap-1.5 overflow-x-auto no-scrollbar">
                  @for (addr of store.savedAddresses(); track addr.id) {
                    <button
                      type="button"
                      (click)="pickSavedAddress(addr)"
                      class="shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition"
                      [class.border-teal-700]="deliveryAddress === addr.addressLine"
                      [class.bg-teal-50]="deliveryAddress === addr.addressLine"
                      [class.text-teal-800]="deliveryAddress === addr.addressLine"
                      [class.border-slate-200]="deliveryAddress !== addr.addressLine"
                    >
                      {{ addr.label === 'Home' ? '🏠' : addr.label === 'Work' ? '💼' : '📍' }} {{ addr.label }}
                    </button>
                  }
                </div>
              }

              @if (showNewAddressForm()) {
                <div class="rounded-xl border border-teal-200 bg-teal-50/50 p-2.5 space-y-2">
                  <div class="flex gap-1.5">
                    @for (lbl of ['Home', 'Work', 'Other']; track lbl) {
                      <button
                        type="button"
                        (click)="newAddrLabel = $any(lbl)"
                        class="flex-1 rounded-lg border py-1 text-[11px] font-bold"
                        [class.bg-teal-700]="newAddrLabel === lbl"
                        [class.text-white]="newAddrLabel === lbl"
                        [class.bg-white]="newAddrLabel !== lbl"
                      >
                        {{ lbl }}
                      </button>
                    }
                  </div>
                  <input
                    type="text"
                    [(ngModel)]="newAddrLine"
                    placeholder="Complete flat, building, street..."
                    class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
                  />
                  <button
                    type="button"
                    (click)="saveNewAddress()"
                    class="w-full rounded-lg bg-teal-700 py-1.5 text-xs font-bold text-white"
                  >
                    Save Address to Profile
                  </button>
                </div>
              }

              <div>
                <label class="mb-1 block text-[11px] font-semibold text-slate-600">
                  Door Address ({{ store.selectedArea()?.name }})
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

              <!-- Delivery Instructions Chips -->
              <div class="flex flex-wrap gap-1">
                @for (instr of instructionChips; track instr) {
                  <button
                    type="button"
                    (click)="toggleInstruction(instr)"
                    class="rounded-full border px-2 py-0.5 text-[10px] font-semibold transition"
                    [class.border-teal-700]="cart.deliveryInstructions() === instr"
                    [class.bg-teal-50]="cart.deliveryInstructions() === instr"
                    [class.text-teal-800]="cart.deliveryInstructions() === instr"
                    [class.border-slate-200]="cart.deliveryInstructions() !== instr"
                    [class.text-slate-500]="cart.deliveryInstructions() !== instr"
                  >
                    {{ instr }}
                  </button>
                }
              </div>
            </div>

            <!-- Payment Mode Selector -->
            <div class="space-y-1.5 border-t border-slate-100 pt-2.5">
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Payment Mode ({{ store.capabilities()?.payments?.provider === 'RAZORPAY' ? 'Razorpay Live' : 'Instant Pay + COD' }})
              </p>
              <div class="grid grid-cols-3 gap-1.5">
                @for (pm of ['COD', 'UPI', 'CARD']; track pm) {
                  <button
                    type="button"
                    (click)="setPayment($any(pm))"
                    class="rounded-xl border py-2 text-center text-xs font-bold transition"
                    [class.border-teal-700]="cart.paymentMethod() === pm"
                    [class.bg-teal-50]="cart.paymentMethod() === pm"
                    [class.text-teal-900]="cart.paymentMethod() === pm"
                    [class.border-slate-200]="cart.paymentMethod() !== pm"
                    [class.text-slate-600]="cart.paymentMethod() !== pm"
                  >
                    {{ pm === 'COD' ? '💵 COD' : pm === 'UPI' ? '📱 UPI' : '💳 Card' }}
                  </button>
                }
              </div>
              @if (cart.paymentMethod() !== 'COD') {
                <input
                  type="text"
                  [(ngModel)]="onlinePayRef"
                  [placeholder]="cart.paymentMethod() === 'UPI' ? 'Enter UPI ID (e.g. anil@okaxis)' : 'Card last 4 digits (e.g. 4242)'"
                  class="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none focus:border-teal-600"
                />
              }
            </div>

            @if (orderError()) {
              <div class="rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 border border-rose-200">
                {{ orderError() }}
              </div>
            }
            @if (orderSuccessBanner()) {
              <div class="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800 border border-emerald-200">
                {{ orderSuccessBanner() }}
              </div>
            }

            <button
              type="button"
              [disabled]="placing()"
              (click)="placeOrder()"
              class="w-full rounded-xl bg-teal-700 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50 transition"
            >
              @if (placing()) {
                Confirming Order...
              } @else if (!auth.isAuthenticated()) {
                Sign In to Place Order (₹{{ cart.totalAmount() }})
              } @else {
                Place {{ cart.paymentMethod() }} Order • ₹{{ cart.totalAmount() }}
              }
            </button>
          }
        </section>
      }

      <!-- REAL-TIME LIVE GPS TRACKER & PAST ORDERS -->
      @if (showTrackerSection) {
        <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="flex items-center gap-1.5">
                <h2 class="text-sm font-extrabold text-slate-900">Live Delivery Tracker</h2>
                <span
                  class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                  [class.bg-emerald-100]="store.realtime.orderStreamConnected()"
                  [class.text-emerald-800]="store.realtime.orderStreamConnected()"
                  [class.bg-slate-100]="!store.realtime.orderStreamConnected()"
                  [class.text-slate-500]="!store.realtime.orderStreamConnected()"
                >
                  <span
                    class="h-1.5 w-1.5 rounded-full"
                    [class.bg-emerald-500]="store.realtime.orderStreamConnected()"
                    [class.animate-ping]="store.realtime.orderStreamConnected()"
                    [class.bg-slate-400]="!store.realtime.orderStreamConnected()"
                  ></span>
                  {{ store.realtime.orderStreamConnected() ? 'LIVE SSE' : 'READY' }}
                </span>
              </div>
              @if (trackedOrder()) {
                <p class="text-[11px] text-slate-500">
                  {{ trackedOrder()!.orderNumber }} • {{ trackedOrder()!.paymentMethod }} ₹{{ trackedOrder()!.totalAmount }}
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
            <!-- Live Status Banner + Handover OTP -->
            <div class="flex items-center justify-between rounded-xl bg-gradient-to-r from-teal-700 to-emerald-700 px-3 py-2 text-white">
              <div>
                <p class="text-xs font-extrabold">{{ subStatusLabel(order) }}</p>
                <p class="text-[10px] text-teal-100">
                  {{ order.deliverySlot || 'Express Delivery' }}
                  @if (order.deliveryInstructions) {
                    • {{ order.deliveryInstructions }}
                  }
                </p>
              </div>
              <div class="rounded-lg bg-white/15 px-2 py-1 text-center backdrop-blur">
                <span class="block text-[9px] uppercase text-teal-100">PIN</span>
                <span class="font-mono text-xs font-extrabold">{{ order.deliveryOtp || '4821' }}</span>
              </div>
            </div>

            <!-- Interactive Live GPS Neighborhood Route Map -->
            <div class="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <svg viewBox="0 0 320 140" class="w-full h-36 block">
                <rect width="320" height="140" fill="#eef2f6"/>
                <path d="M0 32 H320 M0 74 H320 M0 112 H320 M55 0 V140 M145 0 V140 M240 0 V140" stroke="#ffffff" stroke-width="6"/>
                <rect x="70" y="42" width="60" height="22" rx="4" fill="#d9f99d" opacity="0.65"/>
                <rect x="160" y="10" width="65" height="16" rx="4" fill="#dbeafe" opacity="0.7"/>
                <rect x="162" y="84" width="64" height="20" rx="4" fill="#fef3c7" opacity="0.7"/>

                <!-- Planned & Completed Route -->
                <path
                  d="M44 92 L110 92 L110 50 L205 50 L205 32 L274 32"
                  fill="none"
                  stroke="#94a3b8"
                  stroke-width="3"
                  stroke-dasharray="5 4"
                />
                <path
                  d="M44 92 L110 92 L110 50 L205 50 L205 32 L274 32"
                  fill="none"
                  stroke="#0f766e"
                  stroke-width="4"
                  stroke-linecap="round"
                  [attr.stroke-dasharray]="'340'"
                  [attr.stroke-dashoffset]="340 - (340 * routeProgress() / 100)"
                />

                <!-- Dark Store Pin -->
                <circle cx="44" cy="92" r="11" fill="#0f766e"/>
                <text x="44" y="96" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="bold">S</text>

                <!-- Home Pin -->
                <circle cx="274" cy="32" r="11" fill="#15803d"/>
                <text x="274" y="36" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="bold">H</text>

                <!-- Live Smooth Rider Pin -->
                <g
                  class="transition-all duration-700 ease-out"
                  [attr.transform]="'translate(' + riderCoords().x + ',' + riderCoords().y + ')'"
                >
                  <circle r="15" fill="#f59e0b" opacity="0.25"/>
                  <circle r="9" fill="#f59e0b" stroke="#ffffff" stroke-width="2"/>
                  <text y="3.5" text-anchor="middle" font-size="9">🛵</text>
                </g>
              </svg>
              <div class="flex items-center justify-between bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-slate-600 border-t border-slate-200">
                <span>{{ order.shopName }} → {{ order.areaName }}</span>
                @if (order.riderLat && order.riderLng) {
                  <span class="font-mono text-[9px] text-slate-400">
                    GPS {{ order.riderLat.toFixed(4) }}, {{ order.riderLng.toFixed(4) }}
                  </span>
                }
              </div>
            </div>

            <!-- Rider Strip -->
            <div class="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 border border-slate-100">
              <div class="flex items-center gap-2.5">
                <span class="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
                  {{ order.riderName.charAt(0) }}
                </span>
                <div>
                  <p class="text-xs font-bold text-slate-900">
                    {{ order.riderName }}
                    <span class="font-semibold text-teal-700">
                      • {{ order.orderStatus === 'DELIVERED' ? 'Delivered' : order.etaMins + ' mins away' }}
                    </span>
                  </p>
                  <p class="text-[11px] text-slate-500">
                    {{ order.items.length }} items • {{ order.paymentStatus === 'PAID' ? 'Paid Online' : 'Pay COD ₹' + order.totalAmount }}
                  </p>
                </div>
              </div>
              <a
                [href]="'tel:+91' + order.riderPhone"
                class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
              >
                📞 Call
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

            <div class="flex gap-2">
              @if (order.orderStatus !== 'DELIVERED' && order.orderStatus !== 'CANCELLED') {
                <button
                  type="button"
                  (click)="simulateStep(order)"
                  class="flex-1 rounded-lg border border-teal-200 bg-teal-50 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 transition"
                >
                  ⚡ Fast-Forward Step
                </button>
              }
              <button
                type="button"
                (click)="store.reorderPastOrder(order.orderNumber)"
                class="flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 transition"
              >
                ↻ Reorder Items
              </button>
            </div>
          } @else {
            <div class="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center space-y-2">
              <p class="text-xs text-slate-600">
                Sign in to stream live rider GPS, handover PIN, and 1-click reorder history.
              </p>
              <button
                type="button"
                (click)="store.openAuth('login')"
                class="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Sign In to Track Live
              </button>
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class CheckoutTrackerPanelComponent {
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
  couponInput = '';

  readonly showNewAddressForm = signal(false);
  newAddrLabel: 'Home' | 'Work' | 'Other' = 'Home';
  newAddrLine = '';

  readonly placing = signal(false);
  readonly orderError = signal('');
  readonly orderSuccessBanner = signal('');
  readonly couponStatusMsg = signal('');
  readonly trackedOrder = computed(() => this.store.activeOrder());

  readonly instructionChips = ['Leave at door', "Don't ring bell", 'Call on arrival', 'Guard room'];

  readonly scheduledSlots = computed<DeliverySlot[]>(() =>
    this.store.slots().filter((s) => s.mode === 'SCHEDULED')
  );

  readonly upsellSuggestions = computed<Product[]>(() => {
    const inCartIds = new Set(this.cart.items().map((i) => i.product.id));
    return this.store
      .products()
      .filter((p) => !inCartIds.has(p.id) && p.stockQty > 0 && p.sellingPrice <= 60)
      .slice(0, 5);
  });

  constructor() {
    effect(() => {
      const user = this.auth.currentUser();
      const addrs = this.store.savedAddresses();
      if (user) {
        if (!this.deliveryAddress) {
          const def = addrs.find((a) => a.isDefault) ?? addrs[0];
          this.deliveryAddress = def?.addressLine || user.defaultAddress || '';
        }
        if (!this.contactMobile) {
          this.contactMobile = user.mobile || '';
        }
      }
    });
  }

  selectDeliveryMode(mode: DeliveryMode): void {
    this.cart.deliveryMode.set(mode);
    if (mode === 'EXPRESS') {
      const eta = this.store.selectedArea()?.deliveryEtaMins || 10;
      this.cart.deliverySlot.set(`Express ${eta}-${eta + 2} mins`);
    } else {
      const firstSlot = this.scheduledSlots()[0];
      this.cart.deliverySlot.set(firstSlot?.label || 'Today, 5:00 PM - 7:00 PM');
    }
  }

  applyCouponCode(raw: string): void {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    const match = this.store.coupons().find((c) => c.code.toUpperCase() === code);
    if (!match) {
      this.couponStatusMsg.set(`Coupon "${code}" is invalid.`);
      return;
    }
    if (this.cart.itemsSubtotal() < match.minOrderAmount) {
      this.couponStatusMsg.set(
        `Add ₹${Math.ceil(match.minOrderAmount - this.cart.itemsSubtotal())} more for ${match.code}.`
      );
      return;
    }
    this.cart.appliedCoupon.set(match);
    this.couponInput = match.code;
    this.couponStatusMsg.set(`✅ ${match.code} applied (${match.title})!`);
  }

  removeCoupon(): void {
    this.cart.appliedCoupon.set(null);
    this.couponInput = '';
    this.couponStatusMsg.set('');
  }

  pickSavedAddress(addr: SavedAddress): void {
    this.deliveryAddress = addr.addressLine;
    const targetArea = this.store.areas().find((a) => a.id === addr.areaId);
    if (targetArea && targetArea.id !== this.store.selectedArea()?.id) {
      this.store.selectArea(targetArea);
    }
  }

  saveNewAddress(): void {
    if (!this.auth.isAuthenticated()) {
      this.store.openAuth('login');
      return;
    }
    const areaId = this.store.selectedArea()?.id ?? 1;
    if (this.newAddrLine.trim().length < 5) return;
    this.api
      .createAddress({
        label: this.newAddrLabel,
        addressLine: this.newAddrLine.trim(),
        areaId,
        isDefault: true,
      })
      .subscribe({
        next: ({ address }) => {
          this.deliveryAddress = address.addressLine;
          this.newAddrLine = '';
          this.showNewAddressForm.set(false);
          this.store.loadSavedAddresses();
          this.store.pushToast('Address Saved', `${address.label} address ready for 1-tap checkout`, 'emerald');
        },
      });
  }

  toggleInstruction(instr: string): void {
    this.cart.deliveryInstructions.set(this.cart.deliveryInstructions() === instr ? '' : instr);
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

    const method = this.cart.paymentMethod();
    if (method === 'COD') {
      this.submitFinalOrder();
      return;
    }

    // Create Payment Intent first (Built-in Sandbox or Razorpay)
    this.api
      .createPaymentIntent({
        paymentMethod: method,
        deliveryMode: this.cart.deliveryMode(),
        couponCode: this.cart.appliedCoupon()?.code,
        riderTip: this.cart.riderTip(),
        items: this.cart.items().map((e) => ({ productId: e.product.id, quantity: e.quantity })),
      })
      .subscribe({
        next: ({ intent }) => {
          const ref = this.onlinePayRef.trim() || intent.intentId;
          this.submitFinalOrder(ref);
        },
        error: (err) => {
          this.placing.set(false);
          this.orderError.set(err?.error?.error || 'Could not initialize payment.');
        },
      });
  }

  private submitFinalOrder(paymentRef?: string): void {
    const area = this.store.selectedArea()!;
    this.api
      .placeOrder({
        areaId: area.id,
        deliveryAddress: this.deliveryAddress.trim(),
        contactMobile: this.contactMobile.trim(),
        paymentMethod: this.cart.paymentMethod(),
        paymentRef,
        source: this.orderSource,
        deliveryMode: this.cart.deliveryMode(),
        deliverySlot: this.cart.deliverySlot(),
        deliveryInstructions: this.cart.deliveryInstructions(),
        riderTip: this.cart.riderTip(),
        couponCode: this.cart.appliedCoupon()?.code,
        items: this.cart.items().map((entry) => ({
          productId: entry.product.id,
          quantity: entry.quantity,
        })),
      })
      .subscribe({
        next: ({ order }) => {
          this.placing.set(false);
          this.cart.clear();
          this.couponInput = '';
          this.couponStatusMsg.set('');
          this.store.activeOrder.set(order);
          this.store.refreshMyOrders();
          this.store.loadCatalog();
          this.orderSuccessBanner.set(
            `Order ${order.orderNumber} placed! Live tracking active below.`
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

  subStatusLabel(order: Order): string {
    if (order.orderStatus === 'DELIVERED') return '✅ Delivered at Doorstep!';
    if (order.orderStatus === 'CANCELLED') return 'Order Cancelled';
    switch (order.subStatus) {
      case 'PICKING_ITEMS':
        return '🧺 Dark-store picker collecting your items...';
      case 'RIDER_ASSIGNED':
        return `🛵 ${order.riderName} assigned • Preparing dispatch`;
      case 'QUALITY_CHECK':
        return '📦 Quality-checked & sealed for freshness';
      case 'PICKED_UP':
        return `🛵 ${order.riderName} picked up • Arriving in ${order.etaMins}m`;
      case 'NEARBY':
        return `📍 ${order.riderName} is almost at your street!`;
      case 'ARRIVED':
        return `🔔 ${order.riderName} has arrived at your gate!`;
      default:
        return `⚡ Confirmed • Packing in ${order.shopName}`;
    }
  }

  routeProgress(): number {
    const order = this.trackedOrder();
    if (!order) return 0;
    if (typeof order.riderProgress === 'number') return order.riderProgress;
    if (order.orderStatus === 'PLACED') return 18;
    if (order.orderStatus === 'PACKED') return 44;
    if (order.orderStatus === 'OUT_FOR_DELIVERY') return 76;
    if (order.orderStatus === 'DELIVERED') return 100;
    return 0;
  }

  riderCoords(): { x: number; y: number } {
    const order = this.trackedOrder();
    const prog = order?.riderProgress ?? this.routeProgress();
    if (!order || order.orderStatus === 'PLACED' || order.orderStatus === 'PACKED') {
      return { x: 44, y: 92 };
    }
    if (order.orderStatus === 'DELIVERED' || prog >= 100) {
      return { x: 274, y: 32 };
    }
    // Smooth interpolation along path: (44,92) -> (110,92) -> (110,50) -> (205,50) -> (205,32) -> (274,32)
    const t = Math.max(0, Math.min(1, (prog - 46) / 54));
    if (t < 0.25) {
      const k = t / 0.25;
      return { x: Math.round(44 + 66 * k), y: 92 };
    }
    if (t < 0.5) {
      const k = (t - 0.25) / 0.25;
      return { x: 110, y: Math.round(92 - 42 * k) };
    }
    if (t < 0.8) {
      const k = (t - 0.5) / 0.3;
      return { x: Math.round(110 + 95 * k), y: 50 };
    }
    const k = (t - 0.8) / 0.2;
    return { x: Math.round(205 + 69 * k), y: Math.round(50 - 18 * k) };
  }
}
