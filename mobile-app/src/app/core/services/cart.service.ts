import { Injectable, computed, signal } from '@angular/core';
import type {
  CartItem,
  Coupon,
  DeliveryMode,
  PaymentMethod,
  Product,
} from '../models/quickcart.models';

const CART_STORAGE_KEY = 'quickcart_cart_v1';
const FREE_DELIVERY_THRESHOLD = 199;
const DELIVERY_FEE = 20;
const PLATFORM_FEE = 5;

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly itemsSig = signal<CartItem[]>(this.loadCart());
  readonly paymentMethod = signal<PaymentMethod>('COD');
  readonly deliveryMode = signal<DeliveryMode>('EXPRESS');
  readonly deliverySlot = signal<string>('Express 10-12 mins');
  readonly riderTip = signal<number>(0);
  readonly appliedCoupon = signal<Coupon | null>(null);
  readonly deliveryInstructions = signal<string>('');

  readonly items = this.itemsSig.asReadonly();
  readonly itemCount = computed(() =>
    this.itemsSig().reduce((total, entry) => total + entry.quantity, 0)
  );
  readonly itemsSubtotal = computed(() =>
    Math.round(
      this.itemsSig().reduce((sum, entry) => sum + entry.product.sellingPrice * entry.quantity, 0) * 100
    ) / 100
  );
  readonly mrpSavings = computed(() => {
    const raw = this.itemsSig().reduce(
      (sum, entry) =>
        sum + Math.max(0, entry.product.mrp - entry.product.sellingPrice) * entry.quantity,
      0
    );
    return Math.round(raw * 100) / 100;
  });

  readonly couponDiscount = computed(() => {
    const sub = this.itemsSubtotal();
    const c = this.appliedCoupon();
    if (!c || sub <= 0 || sub < c.minOrderAmount) return 0;
    if (c.discountType === 'FLAT') return Math.min(sub, c.discountValue);
    if (c.discountType === 'PERCENT') {
      const pct = Math.round(((sub * c.discountValue) / 100) * 100) / 100;
      return Math.min(sub, c.maxDiscount > 0 ? Math.min(pct, c.maxDiscount) : pct);
    }
    return 0;
  });

  readonly deliveryFee = computed(() => {
    const sub = this.itemsSubtotal();
    if (sub <= 0) return 0;
    if (this.deliveryMode() === 'SCHEDULED') return 0;
    const c = this.appliedCoupon();
    if (c?.discountType === 'FREE_DELIVERY' && sub >= c.minOrderAmount) return 0;
    return sub >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  });

  readonly platformFee = computed(() => (this.itemsSubtotal() > 0 ? PLATFORM_FEE : 0));

  readonly totalSavings = computed(
    () => Math.round((this.mrpSavings() + this.couponDiscount()) * 100) / 100
  );

  readonly totalAmount = computed(() => {
    const sub = this.itemsSubtotal();
    if (sub <= 0) return 0;
    return Math.max(
      0,
      Math.round(
        (sub - this.couponDiscount() + this.deliveryFee() + this.platformFee() + this.riderTip()) *
          100
      ) / 100
    );
  });

  readonly freeDeliveryShortfall = computed(() => {
    if (this.deliveryMode() === 'SCHEDULED' || this.deliveryFee() === 0) return 0;
    return Math.max(0, Math.round((FREE_DELIVERY_THRESHOLD - this.itemsSubtotal()) * 100) / 100);
  });

  readonly freeDeliveryProgress = computed(() => {
    if (this.deliveryMode() === 'SCHEDULED' || this.deliveryFee() === 0) return 100;
    return Math.min(100, Math.round((this.itemsSubtotal() / FREE_DELIVERY_THRESHOLD) * 100));
  });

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
    if (product.stockQty <= 0) return;
    const current = [...this.itemsSig()];
    const idx = current.findIndex((entry) => entry.product.id === product.id);
    if (idx >= 0) {
      if (current[idx].quantity < product.stockQty) {
        current[idx] = { ...current[idx], product, quantity: current[idx].quantity + 1 };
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

  syncProductUpdates(productId: number, stockQty: number, sellingPrice?: number, mrp?: number): void {
    const current = [...this.itemsSig()];
    const idx = current.findIndex((entry) => entry.product.id === productId);
    if (idx === -1) return;

    if (stockQty <= 0) {
      current.splice(idx, 1);
      this.saveCart(current);
      return;
    }

    const existing = current[idx];
    current[idx] = {
      product: {
        ...existing.product,
        stockQty,
        sellingPrice: sellingPrice ?? existing.product.sellingPrice,
        mrp: mrp ?? existing.product.mrp,
      },
      quantity: Math.min(existing.quantity, stockQty),
    };
    this.saveCart(current);
  }

  replaceWithItems(items: CartItem[]): void {
    this.saveCart(items.filter((i) => i.quantity > 0 && i.product.stockQty > 0));
  }

  clear(): void {
    this.saveCart([]);
    this.appliedCoupon.set(null);
    this.riderTip.set(0);
  }

  seedDemoBasket(products: Product[]): void {
    if (this.itemsSig().length > 0 || products.length === 0) return;
    const preferredNames = ['Onions', 'Tomatoes', 'Milk Carton'];
    const picks = preferredNames
      .map((name) => products.find((p) => p.name === name && p.stockQty > 0))
      .filter((p): p is Product => Boolean(p));
    if (picks.length > 0) {
      this.saveCart(picks.map((product) => ({ product, quantity: 1 })));
    }
  }
}
