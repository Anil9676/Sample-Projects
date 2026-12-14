import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { CartService } from './core/services/cart.service';

describe('AppComponent & CartService', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('should create the QuickCart app shell', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should calculate cart subtotal, delivery fee, and free delivery threshold', () => {
    const cart = TestBed.inject(CartService);
    cart.clear();
    cart.addProduct({
      id: 1,
      shopId: 1,
      shopName: 'FreshMart',
      deliveryEtaMins: 12,
      shopRating: 4.8,
      shopCodEnabled: 1,
      name: 'Onions',
      category: 'Vegetables',
      unitLabel: '1 kg',
      sellingPrice: 38,
      mrp: 45,
      stockQty: 20,
      imageUrl: 'assets/products/onions.jpg',
      isOrganic: 0,
      codEligible: 1,
    });
    expect(cart.itemsSubtotal()).toBe(38);
    expect(cart.deliveryFee()).toBe(20);
    expect(cart.platformFee()).toBe(5);
    expect(cart.totalAmount()).toBe(63);
  });
});
