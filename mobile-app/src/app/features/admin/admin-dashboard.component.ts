import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type {
  AdminProfitSummaryResponse,
  CallOrderTicket,
  OrderStatus,
  Product,
} from '../../core/models/quickcart.models';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <!-- Top Title Bar -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-xl font-extrabold text-slate-900">
            Owner Profit & Operations Dashboard
          </h1>
          <p class="text-xs text-slate-500">
            Live order economics, shop commissions, COD/UPI payouts, and Call & Order operator queue
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="reload()"
            class="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ↻ Refresh Data
          </button>
          <a
            routerLink="/"
            class="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            ← Back to Storefront
          </a>
        </div>
      </div>

      @if (data(); as d) {
        <!-- HOW YOU MAKE PROFIT FORMULA BANNER -->
        <section class="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50 to-white p-4 shadow-sm">
          <h2 class="text-sm font-bold text-teal-900">
            How Your Website Earns Profit on Every Placed Order
          </h2>
          <div class="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-5 text-xs">
            <div class="rounded-xl bg-white p-3 border border-emerald-100">
              <p class="text-[11px] font-semibold text-slate-400">1. Shop Commission</p>
              <p class="mt-0.5 text-sm font-extrabold text-teal-800">12% – 17%</p>
              <p class="mt-0.5 text-[11px] text-slate-600">Deducted from shop payout per item sold</p>
            </div>
            <div class="rounded-xl bg-white p-3 border border-emerald-100">
              <p class="text-[11px] font-semibold text-slate-400">2. Platform Fee</p>
              <p class="mt-0.5 text-sm font-extrabold text-teal-800">+ ₹5 / order</p>
              <p class="mt-0.5 text-[11px] text-slate-600">Small handling fee on every checkout</p>
            </div>
            <div class="rounded-xl bg-white p-3 border border-emerald-100">
              <p class="text-[11px] font-semibold text-slate-400">3. Delivery Margin</p>
              <p class="mt-0.5 text-sm font-extrabold text-teal-800">₹20 fee − ₹15 rider</p>
              <p class="mt-0.5 text-[11px] text-slate-600">+₹5 margin (&lt; ₹199) or Free Delivery promo</p>
            </div>
            <div class="rounded-xl bg-white p-3 border border-emerald-100">
              <p class="text-[11px] font-semibold text-slate-400">4. Gateway Fee</p>
              <p class="mt-0.5 text-sm font-extrabold text-amber-700">0% COD / 1.8% Online</p>
              <p class="mt-0.5 text-[11px] text-slate-600">Cash on Delivery keeps 100% margin</p>
            </div>
            <div class="rounded-xl bg-teal-700 p-3 text-white">
              <p class="text-[11px] font-semibold text-teal-100">5. Net Profit Formula</p>
              <p class="mt-0.5 text-sm font-extrabold">Avg ₹{{ d.summary.averageProfitPerOrder }} / order</p>
              <p class="mt-0.5 text-[11px] text-teal-100">
                Overall Net Margin: {{ d.summary.profitMarginPercent }}%
              </p>
            </div>
          </div>
        </section>

        <!-- 4 KPI SUMMARY CARDS -->
        <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500">Gross Customer Revenue</p>
            <p class="mt-1 text-2xl font-extrabold text-slate-900">₹{{ d.summary.grossRevenue }}</p>
            <p class="mt-1 text-[11px] text-slate-500">
              {{ d.summary.totalOrders }} Orders ({{ d.summary.codOrdersCount }} COD • {{ d.summary.onlineOrdersCount }} Online)
            </p>
          </div>
          <div class="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
            <p class="text-xs font-semibold text-teal-800">Net Profit Earned</p>
            <p class="mt-1 text-2xl font-extrabold text-teal-900">₹{{ d.summary.totalNetProfit }}</p>
            <p class="mt-1 text-[11px] font-semibold text-teal-700">
              {{ d.summary.profitMarginPercent }}% Margin • Commission ₹{{ d.summary.totalCommissionEarned }}
            </p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500">Payable to Local Shops</p>
            <p class="mt-1 text-2xl font-extrabold text-slate-900">₹{{ d.summary.totalShopPayouts }}</p>
            <p class="mt-1 text-[11px] text-slate-500">
              Settled after deducting platform commission
            </p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500">Rider & Gateway Costs</p>
            <p class="mt-1 text-2xl font-extrabold text-slate-900">
              ₹{{ d.summary.totalRiderPayouts + d.summary.totalGatewayFees }}
            </p>
            <p class="mt-1 text-[11px] text-slate-500">
              Riders: ₹{{ d.summary.totalRiderPayouts }} • Gateway: ₹{{ d.summary.totalGatewayFees }}
            </p>
          </div>
        </section>

        <!-- CALL & ORDER OPERATOR QUEUE -->
        <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold text-slate-900">
              Call & Order Operator Queue ({{ callOrders().length }})
            </h2>
            <span class="text-[11px] text-slate-500">
              Convert phone callback tickets into live tracked orders
            </span>
          </div>

          @if (convertMessage()) {
            <div class="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 border border-emerald-200">
              {{ convertMessage() }}
            </div>
          }

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                <tr>
                  <th class="py-2 pr-3">Ticket</th>
                  <th class="py-2 pr-3">Customer</th>
                  <th class="py-2 pr-3">Area / Shop</th>
                  <th class="py-2 pr-3">Requested Items</th>
                  <th class="py-2 pr-3">Status</th>
                  <th class="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (ticket of callOrders(); track ticket.id) {
                  <tr>
                    <td class="py-2.5 pr-3 font-bold text-slate-800">{{ ticket.ticketNumber }}</td>
                    <td class="py-2.5 pr-3">
                      <span class="block font-semibold text-slate-900">{{ ticket.customerName }}</span>
                      <span class="text-[11px] text-slate-500">{{ ticket.contactMobile }}</span>
                    </td>
                    <td class="py-2.5 pr-3">
                      <span>{{ ticket.areaName }}</span>
                      @if (ticket.preferredShopName) {
                        <span class="block text-[11px] text-slate-500">{{ ticket.preferredShopName }}</span>
                      }
                    </td>
                    <td class="py-2.5 pr-3 max-w-xs text-slate-700">{{ ticket.requestedItemsText }}</td>
                    <td class="py-2.5 pr-3">
                      <span
                        class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        [class.bg-amber-100]="ticket.status === 'PENDING_CALLBACK'"
                        [class.text-amber-800]="ticket.status === 'PENDING_CALLBACK'"
                        [class.bg-emerald-100]="ticket.status === 'CONVERTED'"
                        [class.text-emerald-800]="ticket.status === 'CONVERTED'"
                      >
                        {{ ticket.status }}
                      </span>
                    </td>
                    <td class="py-2.5 text-right">
                      @if (ticket.status === 'PENDING_CALLBACK') {
                        <button
                          type="button"
                          (click)="convertTicketToOrder(ticket)"
                          class="rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800"
                        >
                          Convert to Live Order
                        </button>
                      } @else if (ticket.linkedOrderNumber) {
                        <span class="font-bold text-teal-700">{{ ticket.linkedOrderNumber }}</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <!-- PER-ORDER PROFIT LEDGER & STATUS CONTROLS -->
        <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h2 class="text-sm font-bold text-slate-900">
            Per-Order Profit Ledger & Live Status Control
          </h2>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                <tr>
                  <th class="py-2 pr-3">Order</th>
                  <th class="py-2 pr-3">Customer / Area</th>
                  <th class="py-2 pr-3">Payment</th>
                  <th class="py-2 pr-3">Customer Paid</th>
                  <th class="py-2 pr-3">Shop Payout</th>
                  <th class="py-2 pr-3">Commission</th>
                  <th class="py-2 pr-3">Rider + GW</th>
                  <th class="py-2 pr-3">Net Profit</th>
                  <th class="py-2">Live Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (ord of d.recentOrders; track ord.id) {
                  <tr>
                    <td class="py-2.5 pr-3">
                      <span class="block font-bold text-slate-900">{{ ord.orderNumber }}</span>
                      <span class="text-[10px] text-slate-400">{{ ord.source }}</span>
                    </td>
                    <td class="py-2.5 pr-3">
                      <span class="block font-semibold text-slate-800">{{ ord.customerName }}</span>
                      <span class="text-[11px] text-slate-500">{{ ord.areaName }} • {{ ord.shopName }}</span>
                    </td>
                    <td class="py-2.5 pr-3">
                      <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                        {{ ord.paymentMethod }}
                      </span>
                    </td>
                    <td class="py-2.5 pr-3 font-semibold text-slate-800">₹{{ ord.totalAmount }}</td>
                    <td class="py-2.5 pr-3 text-slate-600">₹{{ ord.shopPayout }}</td>
                    <td class="py-2.5 pr-3 text-teal-700 font-semibold">₹{{ ord.commissionEarned }}</td>
                    <td class="py-2.5 pr-3 text-slate-500">₹{{ ord.riderPayout + ord.gatewayFee }}</td>
                    <td class="py-2.5 pr-3 font-extrabold text-emerald-700">+₹{{ ord.netProfit }}</td>
                    <td class="py-2.5">
                      <select
                        [ngModel]="ord.orderStatus"
                        (ngModelChange)="changeOrderStatus(ord.id, $event)"
                        aria-label="Update order status"
                        class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-800"
                      >
                        <option value="PLACED">PLACED</option>
                        <option value="PACKED">PACKED</option>
                        <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY</option>
                        <option value="DELIVERED">DELIVERED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <!-- PARTNER SHOP COMMISSION BREAKDOWN -->
        <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h2 class="text-sm font-bold text-slate-900">Partner Shop Earnings & Commission Rates</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                <tr>
                  <th class="py-2 pr-3">Shop</th>
                  <th class="py-2 pr-3">Area</th>
                  <th class="py-2 pr-3">Orders</th>
                  <th class="py-2 pr-3">Gross Sales</th>
                  <th class="py-2 pr-3">Shop Payout</th>
                  <th class="py-2 pr-3">Your Commission</th>
                  <th class="py-2">Rate %</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (shop of d.shopBreakdown; track shop.id) {
                  <tr>
                    <td class="py-2 pr-3 font-bold text-slate-900">{{ shop.shopName }}</td>
                    <td class="py-2 pr-3 text-slate-600">{{ shop.areaName }}</td>
                    <td class="py-2 pr-3">{{ shop.ordersCount }}</td>
                    <td class="py-2 pr-3">₹{{ shop.grossSales }}</td>
                    <td class="py-2 pr-3">₹{{ shop.shopPayout }}</td>
                    <td class="py-2 pr-3 font-bold text-teal-700">₹{{ shop.commissionEarned }}</td>
                    <td class="py-2">
                      <select
                        [ngModel]="shop.commissionPercent"
                        (ngModelChange)="changeShopCommission(shop.id, $event)"
                        aria-label="Shop commission percentage"
                        class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold"
                      >
                        <option [ngValue]="10">10%</option>
                        <option [ngValue]="12">12%</option>
                        <option [ngValue]="13">13%</option>
                        <option [ngValue]="14">14%</option>
                        <option [ngValue]="15">15%</option>
                        <option [ngValue]="16">16%</option>
                        <option [ngValue]="17">17%</option>
                        <option [ngValue]="18">18%</option>
                        <option [ngValue]="20">20%</option>
                      </select>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      } @else {
        <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading profit analytics...
        </div>
      }
    </div>
  `,
})
export class AdminDashboardComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly data = signal<AdminProfitSummaryResponse | null>(null);
  readonly callOrders = signal<CallOrderTicket[]>([]);
  readonly convertMessage = signal('');

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.api.getAdminProfitSummary().subscribe({
      next: (res) => this.data.set(res),
    });
    this.api.getAdminCallOrders().subscribe({
      next: ({ callOrders }) => this.callOrders.set(callOrders),
    });
  }

  changeOrderStatus(orderId: number, status: OrderStatus): void {
    this.api.updateAdminOrderStatus(orderId, status).subscribe({
      next: () => this.reload(),
    });
  }

  changeShopCommission(shopId: number, percent: number): void {
    this.api.updateShopCommission(shopId, percent / 100).subscribe({
      next: () => this.reload(),
    });
  }

  convertTicketToOrder(ticket: CallOrderTicket): void {
    this.api.getCatalog({ areaId: ticket.areaId }).subscribe({
      next: (catalog) => {
        const picks: Product[] = catalog.products.slice(0, 2);
        if (picks.length === 0) return;
        this.api
          .convertCallOrder(ticket.id, {
            deliveryAddress: `${ticket.areaName} Main Road (Call Order Confirmed)`,
            paymentMethod: ticket.paymentPreference,
            items: picks.map((p) => ({ productId: p.id, quantity: 1 })),
          })
          .subscribe({
            next: (res) => {
              this.convertMessage.set(
                `Converted ${ticket.ticketNumber} into live order ${res.orderNumber} (Total ₹${res.totalAmount}, Net Profit +₹${res.netProfit}).`
              );
              this.reload();
            },
          });
      },
    });
  }
}
