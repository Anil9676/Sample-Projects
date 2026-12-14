import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { CartItem, OrderEstimate, PaymentMethod, Product } from '../models/quickcart.models';

const CART_STORAGE_KEY = 'quickcart_cart_v1';
const FREE_DELIVERY_THRESHOLD = 199;
const DELIVERY_FEE = 20;
const PLATFORM_FEE = 5;

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly itemsSig = signal<CartItem[]>(this.loadCart());
  readonly paymentMethod = signal<PaymentMethod>('COD');

  readonly items = this.itemsSig.asReadonly();
  readonly itemCount = computed(() =>
    this.itemsSig().reduce((total, entry) => total + entry.quantity, 0)
  );
  readonly itemsSubtotal = computed(() =>
    Math.round(
      this.itemsSig().reduce((sum, entry) => sum + entry.product.sellingPrice * entry.quantity, 0) * 100
    ) / 100
  );
  readonly deliveryFee = computed(() => {
    const sub = this.itemsSubtotal();
    if (sub <= 0) return 0;
    return sub >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  });
  readonly platformFee = computed(() => (this.itemsSubtotal() > 0 ? PLATFORM_FEE : 0));
  readonly totalAmount = computed(() =>
    Math.round((this.itemsSubtotal() + this.deliveryFee() + this.platformFee()) * 100) / 100
  );
  readonly freeDeliveryShortfall = computed(() =>
    Math.max(0, Math.round((FREE_DELIVERY_THRESHOLD - this.itemsSubtotal()) * 100) / 100)
  );
  readonly freeDeliveryThreshold = FREE_DELIVERY_THRESHOLD;

  private loadCart(): CartItem[] {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private saveCart(items: CartItem[]): void {
    this.itemsSig.set(items);
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }

  getQuantity(productId: number): number {
    return this.itemsSig().find((entry) => entry.product.id === productId)?.quantity ?? 0;
  }

  addProduct(product: Product): void {
    const current = [...this.itemsSig()];
    const idx = current.findIndex((entry) => entry.product.id === product.id);
    if (idx >= 0) {
      if (current[idx].quantity < product.stockQty) {
        current[idx] = { ...current[idx], quantity: current[idx].quantity + 1 };
      }
    } else {
      current.push({ product, quantity: 1 });
    }
    this.saveCart(current);
  }

  decrementProduct(productId: number): void {
    const current = [...this.itemsSig()];
    const idx = current.findIndex((entry) => entry.product.id === productId);
    if (idx === -1) return;
    if (current[idx].quantity <= 1) {
      current.splice(idx, 1);
    } else {
      current[idx] = { ...current[idx], quantity: current[idx].quantity - 1 };
    }
    this.saveCart(current);
  }

  clear(): void {
    this.saveCart([]);
  }

  seedDemoBasket(products: Product[]): void {
    if (this.itemsSig().length > 0 || products.length === 0) return;
    const preferredNames = ['Onions', 'Tomatoes', 'Milk Carton'];
    const picks = preferredNames
      .map((name) => products.find((p) => p.name === name))
      .filter((p): p is Product => Boolean(p));
    if (picks.length > 0) {
      this.saveCart(picks.map((product) => ({ product, quantity: 1 })));
    }
  }

  fetchServerEstimate() {
    const payload = {
      paymentMethod: this.paymentMethod(),
      items: this.itemsSig().map((entry) => ({
        productId: entry.product.id,
        quantity: entry.quantity,
      })),
    };
    return this.http.post<OrderEstimate>('/api/orders/estimate', payload);
  }
}
