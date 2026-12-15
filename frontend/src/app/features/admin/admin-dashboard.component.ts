import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { Subscription } from 'rxjs';
import type {
  AdminInventoryItem,
  AdminProfitSummaryResponse,
  CallOrderTicket,
  OrderStatus,
  Product,
} from '../../core/models/quickcart.models';
import { ApiService } from '../../core/services/api.service';
import { RealtimeService } from '../../core/services/realtime.service';
import { StorefrontService } from '../../core/services/storefront.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="mx-auto max-w-[1440px] px-4 py-6 space-y-5">
      <!-- Top Operations Header -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2">
            <h1 class="text-xl font-extrabold text-slate-900">
              Live Operations, Dark-Store & Profit Console
            </h1>
            <span
              class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold"
              [class.bg-emerald-100]="realtime.adminStreamConnected()"
              [class.text-emerald-800]="realtime.adminStreamConnected()"
              [class.bg-slate-100]="!realtime.adminStreamConnected()"
              [class.text-slate-500]="!realtime.adminStreamConnected()"
            >
              <span
                class="h-1.5 w-1.5 rounded-full"
                [class.bg-emerald-500]="realtime.adminStreamConnected()"
                [class.animate-ping]="realtime.adminStreamConnected()"
                [class.bg-slate-400]="!realtime.adminStreamConnected()"
              ></span>
              {{ realtime.adminStreamConnected() ? 'LIVE SSE STREAM' : 'CONNECTING' }}
            </span>
          </div>
          <p class="text-xs text-slate-500">
            Real-time order dispatch, live GPS simulator, dark-store stock & pricing, rider fleet, and profit ledger
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          @if (data(); as d) {
            <button
              type="button"
              (click)="toggleAutoSim(!d.simulatorRunning)"
              class="rounded-xl border px-3 py-2 text-xs font-bold transition"
              [class.border-emerald-600]="d.simulatorRunning"
              [class.bg-emerald-50]="d.simulatorRunning"
              [class.text-emerald-800]="d.simulatorRunning"
              [class.border-slate-300]="!d.simulatorRunning"
              [class.bg-white]="!d.simulatorRunning"
              [class.text-slate-700]="!d.simulatorRunning"
            >
              {{ d.simulatorRunning ? '🟢 Auto-Dispatch: ON' : '⏸ Auto-Dispatch: OFF' }}
            </button>
            <button
              type="button"
              (click)="tickNow()"
              class="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600 transition"
            >
              ⚡ Advance Live Tick
            </button>
          }
          <button
            type="button"
            (click)="reload()"
            class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ↻ Sync
          </button>
          <a
            routerLink="/"
            class="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            ← Storefront
          </a>
        </div>
      </div>

      <!-- Ops Sub-Tabs -->
      <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          (click)="activeTab.set('orders')"
          class="rounded-xl px-4 py-2 text-xs font-bold transition"
          [class.bg-teal-700]="activeTab() === 'orders'"
          [class.text-white]="activeTab() === 'orders'"
          [class.bg-white]="activeTab() !== 'orders'"
          [class.text-slate-700]="activeTab() !== 'orders'"
          [class.border]="activeTab() !== 'orders'"
          [class.border-slate-200]="activeTab() !== 'orders'"
        >
          📦 Live Orders & Profit
        </button>
        <button
          type="button"
          (click)="switchToInventory()"
          class="rounded-xl px-4 py-2 text-xs font-bold transition"
          [class.bg-teal-700]="activeTab() === 'inventory'"
          [class.text-white]="activeTab() === 'inventory'"
          [class.bg-white]="activeTab() !== 'inventory'"
          [class.text-slate-700]="activeTab() !== 'inventory'"
          [class.border]="activeTab() !== 'inventory'"
          [class.border-slate-200]="activeTab() !== 'inventory'"
        >
          🏪 Live Dark-Store Inventory & Shops
        </button>
        <button
          type="button"
          (click)="activeTab.set('fleet')"
          class="rounded-xl px-4 py-2 text-xs font-bold transition"
          [class.bg-teal-700]="activeTab() === 'fleet'"
          [class.text-white]="activeTab() === 'fleet'"
          [class.bg-white]="activeTab() !== 'fleet'"
          [class.text-slate-700]="activeTab() !== 'fleet'"
          [class.border]="activeTab() !== 'fleet'"
          [class.border-slate-200]="activeTab() !== 'fleet'"
        >
          🛵 Rider Fleet & Call Queue ({{ callOrders().length }})
        </button>
      </div>

      @if (liveAlert()) {
        <div class="flex items-center justify-between rounded-xl border border-teal-300 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-900 shadow-sm">
          <span>🔔 {{ liveAlert() }}</span>
          <button type="button" (click)="liveAlert.set('')" class="text-teal-700">✕</button>
        </div>
      }

      @if (data(); as d) {
        @if (activeTab() === 'orders') {
          <!-- PROFIT FORMULA BANNER -->
          <section class="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50 to-white p-4 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-teal-900">
                Quick-Commerce Unit Economics (Real-Time Margin)
              </h2>
              @if (d.connectedClients) {
                <span class="text-[11px] font-semibold text-teal-800">
                  Connected Live Clients: {{ d.connectedClients.total }} ({{ d.connectedClients.catalog }} Shoppers • {{ d.connectedClients.users }} Tracking • {{ d.connectedClients.admins }} Ops)
                </span>
              }
            </div>
            <div class="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-5 text-xs">
              <div class="rounded-xl bg-white p-3 border border-emerald-100">
                <p class="text-[11px] font-semibold text-slate-400">1. Shop Commission</p>
                <p class="mt-0.5 text-sm font-extrabold text-teal-800">12% – 17%</p>
                <p class="mt-0.5 text-[11px] text-slate-600">Deducted per item sold</p>
              </div>
              <div class="rounded-xl bg-white p-3 border border-emerald-100">
                <p class="text-[11px] font-semibold text-slate-400">2. Handling Fee</p>
                <p class="mt-0.5 text-sm font-extrabold text-teal-800">+ ₹5 / order</p>
                <p class="mt-0.5 text-[11px] text-slate-600">Fixed platform fee</p>
              </div>
              <div class="rounded-xl bg-white p-3 border border-emerald-100">
                <p class="text-[11px] font-semibold text-slate-400">3. Delivery Margin</p>
                <p class="mt-0.5 text-sm font-extrabold text-teal-800">₹20 fee − ₹15 rider</p>
                <p class="mt-0.5 text-[11px] text-slate-600">Tip goes 100% to rider</p>
              </div>
              <div class="rounded-xl bg-white p-3 border border-emerald-100">
                <p class="text-[11px] font-semibold text-slate-400">4. Gateway & Promos</p>
                <p class="mt-0.5 text-sm font-extrabold text-amber-700">0% COD / 1.8% Online</p>
                <p class="mt-0.5 text-[11px] text-slate-600">Coupons deducted from margin</p>
              </div>
              <div class="rounded-xl bg-teal-700 p-3 text-white">
                <p class="text-[11px] font-semibold text-teal-100">5. Net Profit Earned</p>
                <p class="mt-0.5 text-sm font-extrabold">Avg ₹{{ d.summary.averageProfitPerOrder }} / order</p>
                <p class="mt-0.5 text-[11px] text-teal-100">Margin: {{ d.summary.profitMarginPercent }}%</p>
              </div>
            </div>
          </section>

          <!-- 4 KPI CARDS -->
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
                {{ d.summary.profitMarginPercent }}% Margin • Comm ₹{{ d.summary.totalCommissionEarned }}
              </p>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p class="text-xs font-semibold text-slate-500">Payable to Shops</p>
              <p class="mt-1 text-2xl font-extrabold text-slate-900">₹{{ d.summary.totalShopPayouts }}</p>
              <p class="mt-1 text-[11px] text-slate-500">Settled net of platform commission</p>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p class="text-xs font-semibold text-slate-500">Rider & Gateway Costs</p>
              <p class="mt-1 text-2xl font-extrabold text-slate-900">
                ₹{{ d.summary.totalRiderPayouts + d.summary.totalGatewayFees }}
              </p>
              <p class="mt-1 text-[11px] text-slate-500">
                Riders: ₹{{ d.summary.totalRiderPayouts }} • GW: ₹{{ d.summary.totalGatewayFees }}
              </p>
            </div>
          </section>

          <!-- LIVE ORDER DISPATCH & PROFIT LEDGER -->
          <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h2 class="text-sm font-bold text-slate-900">
              Live Orders, Rider Assignment & Profit Ledger
            </h2>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th class="py-2 pr-3">Order / Mode</th>
                    <th class="py-2 pr-3">Customer / Area</th>
                    <th class="py-2 pr-3">Rider & GPS %</th>
                    <th class="py-2 pr-3">Paid</th>
                    <th class="py-2 pr-3">Shop / Comm</th>
                    <th class="py-2 pr-3">Net Profit</th>
                    <th class="py-2">Live Status Control</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (ord of d.recentOrders; track ord.id) {
                    <tr>
                      <td class="py-2.5 pr-3">
                        <span class="block font-bold text-slate-900">{{ ord.orderNumber }}</span>
                        <span class="text-[10px] font-semibold text-teal-700">
                          {{ ord.deliveryMode === 'SCHEDULED' ? '🕒 Slot' : '⚡ Express' }} • {{ ord.paymentMethod }}
                        </span>
                      </td>
                      <td class="py-2.5 pr-3">
                        <span class="block font-semibold text-slate-800">{{ ord.customerName }}</span>
                        <span class="text-[11px] text-slate-500">{{ ord.areaName }} • {{ ord.shopName }}</span>
                      </td>
                      <td class="py-2.5 pr-3">
                        <div class="flex items-center gap-1.5">
                          <span class="font-semibold text-slate-800">{{ ord.riderName || 'Ramesh' }}</span>
                          <span class="text-[10px] text-slate-400">{{ ord.riderProgress ?? 0 }}%</span>
                        </div>
                        <div class="mt-1 h-1.5 w-24 rounded-full bg-slate-100 overflow-hidden">
                          <div class="h-full bg-teal-600 transition-all" [style.width.%]="ord.riderProgress ?? 0"></div>
                        </div>
                      </td>
                      <td class="py-2.5 pr-3 font-semibold text-slate-800">₹{{ ord.totalAmount }}</td>
                      <td class="py-2.5 pr-3 text-slate-600">
                        ₹{{ ord.shopPayout }}
                        <span class="block text-[10px] font-semibold text-teal-700">+₹{{ ord.commissionEarned }} comm</span>
                      </td>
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
        } @else if (activeTab() === 'inventory') {
          <!-- LIVE DARK-STORE SHOPS OPEN/CLOSE & COMMISSION -->
          <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <h2 class="text-sm font-bold text-slate-900">
              Partner Dark Stores — Real-Time Open/Closed & Commission Controls
            </h2>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th class="py-2 pr-3">Store</th>
                    <th class="py-2 pr-3">Area</th>
                    <th class="py-2 pr-3">Status (Live)</th>
                    <th class="py-2 pr-3">Gross Sales</th>
                    <th class="py-2 pr-3">Commission Earned</th>
                    <th class="py-2">Rate %</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (shop of d.shopBreakdown; track shop.id) {
                    <tr>
                      <td class="py-2 pr-3 font-bold text-slate-900">{{ shop.shopName }}</td>
                      <td class="py-2 pr-3 text-slate-600">{{ shop.areaName }}</td>
                      <td class="py-2 pr-3">
                        <button
                          type="button"
                          (click)="toggleShopStatus(shop.id, !(shop.isOpen ?? 1))"
                          class="rounded-full px-2.5 py-0.5 text-[10px] font-bold transition"
                          [class.bg-emerald-100]="(shop.isOpen ?? 1) === 1"
                          [class.text-emerald-800]="(shop.isOpen ?? 1) === 1"
                          [class.bg-rose-100]="(shop.isOpen ?? 1) === 0"
                          [class.text-rose-800]="(shop.isOpen ?? 1) === 0"
                        >
                          {{ (shop.isOpen ?? 1) === 1 ? '🟢 OPEN (Click to Pause)' : '🔴 CLOSED (Click to Open)' }}
                        </button>
                      </td>
                      <td class="py-2 pr-3">₹{{ shop.grossSales }}</td>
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

          <!-- REAL-TIME SKU STOCK & PRICE MANAGER -->
          <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-sm font-bold text-slate-900">Live Inventory & Instant Price Sync</h2>
                <p class="text-[11px] text-slate-500">
                  Any stock or price update immediately pushes to all connected customer storefronts via SSE
                </p>
              </div>
              <input
                type="text"
                [(ngModel)]="inventoryFilter"
                placeholder="Filter product or shop..."
                class="rounded-xl border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-teal-600"
              />
            </div>

            <div class="overflow-x-auto max-h-[500px] overflow-y-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th class="py-2 pr-3">Product</th>
                    <th class="py-2 pr-3">Shop / Area</th>
                    <th class="py-2 pr-3">Price (₹)</th>
                    <th class="py-2 pr-3">Stock Qty</th>
                    <th class="py-2 text-right">Real-Time Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (item of filteredInventory(); track item.id) {
                    <tr>
                      <td class="py-2 pr-3">
                        <span class="font-bold text-slate-900">{{ item.name }}</span>
                        <span class="block text-[10px] text-slate-500">{{ item.unitLabel }} • {{ item.category }}</span>
                      </td>
                      <td class="py-2 pr-3 text-slate-600">
                        {{ item.shopName }}
                        <span class="block text-[10px] text-slate-400">{{ item.areaName }}</span>
                      </td>
                      <td class="py-2 pr-3">
                        <input
                          type="number"
                          [(ngModel)]="item.sellingPrice"
                          class="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold"
                        />
                      </td>
                      <td class="py-2 pr-3">
                        <input
                          type="number"
                          [(ngModel)]="item.stockQty"
                          class="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold"
                          [class.border-rose-400]="item.stockQty <= 5"
                          [class.text-rose-700]="item.stockQty <= 5"
                        />
                      </td>
                      <td class="py-2 text-right space-x-1">
                        <button
                          type="button"
                          (click)="saveInventoryItem(item)"
                          class="rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-800"
                        >
                          Push Live
                        </button>
                        <button
                          type="button"
                          (click)="setStockQuick(item, 0)"
                          class="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          OOS
                        </button>
                        <button
                          type="button"
                          (click)="setStockQuick(item, 50)"
                          class="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          +Restock
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        } @else {
          <!-- LIVE RIDER FLEET -->
          @if (d.riders?.length) {
            <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <h2 class="text-sm font-bold text-slate-900">Live Hyperlocal Rider Fleet</h2>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                @for (r of d.riders!; track r.id) {
                  <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                    <div class="flex items-center justify-between">
                      <span class="font-bold text-sm text-slate-900">🛵 {{ r.name }}</span>
                      <span
                        class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        [class.bg-amber-100]="r.status === 'BUSY'"
                        [class.text-amber-800]="r.status === 'BUSY'"
                        [class.bg-emerald-100]="r.status === 'AVAILABLE'"
                        [class.text-emerald-800]="r.status === 'AVAILABLE'"
                      >
                        {{ r.status }}
                      </span>
                    </div>
                    <p class="text-[11px] text-slate-600">{{ r.areaName }} • ★ {{ r.rating }}</p>
                    <p class="text-[10px] font-mono text-slate-400">{{ r.vehicleNumber }}</p>
                    <p class="text-[10px] font-mono text-teal-700">
                      {{ r.currentLat.toFixed(4) }}, {{ r.currentLng.toFixed(4) }}
                    </p>
                  </div>
                }
              </div>
            </section>
          }

          <!-- CALL & ORDER QUEUE -->
          <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-bold text-slate-900">
                Call & Order Operator Queue ({{ callOrders().length }})
              </h2>
              <span class="text-[11px] text-slate-500">
                Incoming phone callback requests arrive here in real time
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
        }
      } @else {
        <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Connecting to Live Operations Console...
        </div>
      }
    </div>
  `,
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  readonly realtime = inject(RealtimeService);
  private readonly store = inject(StorefrontService);

  readonly activeTab = signal<'orders' | 'inventory' | 'fleet'>('orders');
  readonly data = signal<AdminProfitSummaryResponse | null>(null);
  readonly callOrders = signal<CallOrderTicket[]>([]);
  readonly inventory = signal<AdminInventoryItem[]>([]);
  readonly convertMessage = signal('');
  readonly liveAlert = signal('');

  inventoryFilter = '';
  private sub: Subscription | null = null;

  ngOnInit(): void {
    this.reload();
    this.realtime.connectAdminOps();
    this.sub = this.realtime.adminEvent$.subscribe((evt) => {
      if (evt.type === 'order:created' && evt.payload.order) {
        this.liveAlert.set(
          `New Order ${evt.payload.order.orderNumber} (₹${evt.payload.order.totalAmount}) in ${evt.payload.order.areaName}!`
        );
      } else if (evt.type === 'admin:call_order:created' && evt.payload.callOrder) {
        this.liveAlert.set(
          `New Call & Order Ticket ${evt.payload.callOrder.ticketNumber} from ${evt.payload.callOrder.customerName}!`
        );
      }
      this.reload();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.realtime.disconnectAdminOps();
  }

  reload(): void {
    this.api.getAdminProfitSummary().subscribe({
      next: (res) => this.data.set(res),
    });
    this.api.getAdminCallOrders().subscribe({
      next: ({ callOrders }) => this.callOrders.set(callOrders),
    });
    if (this.activeTab() === 'inventory') {
      this.loadInventory();
    }
  }

  switchToInventory(): void {
    this.activeTab.set('inventory');
    this.loadInventory();
  }

  loadInventory(): void {
    this.api.getAdminInventory().subscribe({
      next: ({ products }) => this.inventory.set(products),
    });
  }

  filteredInventory(): AdminInventoryItem[] {
    const q = this.inventoryFilter.trim().toLowerCase();
    if (!q) return this.inventory();
    return this.inventory().filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.shopName.toLowerCase().includes(q) ||
        i.areaName.toLowerCase().includes(q)
    );
  }

  saveInventoryItem(item: AdminInventoryItem): void {
    this.api
      .updateAdminProduct(item.id, {
        stockQty: Math.max(0, Number(item.stockQty)),
        sellingPrice: Math.max(1, Number(item.sellingPrice)),
      })
      .subscribe({
        next: () => {
          this.liveAlert.set(`Pushed live update for ${item.name} (${item.stockQty} left, ₹${item.sellingPrice})`);
          this.store.loadCatalog();
        },
      });
  }

  setStockQuick(item: AdminInventoryItem, qty: number): void {
    item.stockQty = qty;
    this.saveInventoryItem(item);
  }

  toggleShopStatus(shopId: number, isOpen: boolean): void {
    this.api.toggleAdminShop(shopId, isOpen).subscribe({
      next: () => {
        this.reload();
        this.store.loadCatalog();
      },
    });
  }

  toggleAutoSim(enabled: boolean): void {
    this.api.toggleSimulator(enabled).subscribe({
      next: () => this.reload(),
    });
  }

  tickNow(): void {
    this.api.triggerSimulatorTick().subscribe({
      next: () => this.reload(),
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
        const picks: Product[] = catalog.products.filter((p) => p.stockQty > 0).slice(0, 2);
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
