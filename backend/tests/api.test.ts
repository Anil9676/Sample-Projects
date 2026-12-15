import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createAppWithRealtime } from '../src/app.js';
import { AppDatabase } from '../src/db/database.js';
import { seedDatabase } from '../src/db/seed.js';
import { calculateOrderEconomics } from '../src/utils/economics.js';

describe('QuickCart Real-Time API, Coupons, GPS Tracking, Inventory & Profit', () => {
  let db: AppDatabase;
  let runtime: ReturnType<typeof createAppWithRealtime>;
  let app: ReturnType<typeof createAppWithRealtime>['app'];

  before(async () => {
    process.env.NODE_ENV = 'test';
    db = await AppDatabase.create(':memory:');
    await seedDatabase(db);
    runtime = createAppWithRealtime(db);
    app = runtime.app;
  });

  after(() => {
    runtime.simulator.stop();
    runtime.broker.closeAll();
    db.close();
  });

  it('calculates server-side profit accurately for COD, UPI, coupons, scheduled slots & rider tips', () => {
    const cod = calculateOrderEconomics(
      [
        {
          productId: 1,
          productName: 'Onions',
          unitLabel: '1 kg',
          sellingPrice: 38,
          quantity: 1,
          commissionRate: 0.15,
        },
        {
          productId: 2,
          productName: 'Tomatoes',
          unitLabel: '500 g',
          sellingPrice: 24,
          quantity: 1,
          commissionRate: 0.15,
        },
        {
          productId: 4,
          productName: 'Milk Carton',
          unitLabel: '1 L',
          sellingPrice: 56,
          quantity: 1,
          commissionRate: 0.15,
        },
      ],
      'COD'
    );

    assert.equal(cod.itemsSubtotal, 118);
    assert.equal(cod.deliveryFee, 20);
    assert.equal(cod.platformFee, 5);
    assert.equal(cod.totalAmount, 143);
    assert.equal(cod.gatewayFee, 0);
    assert.equal(cod.netProfit, 27.7);

    const upi = calculateOrderEconomics(
      [
        {
          productId: 10,
          productName: 'Rice',
          unitLabel: '5 kg',
          sellingPrice: 250,
          quantity: 1,
          commissionRate: 0.15,
        },
      ],
      'UPI'
    );
    assert.equal(upi.deliveryFee, 0);
    assert.equal(upi.totalAmount, 255);
    assert.equal(upi.gatewayFee, 4.59);
    assert.equal(upi.netProfit, 22.91);

    // Scheduled slot + coupon + rider tip
    const scheduled = calculateOrderEconomics(
      [
        {
          productId: 1,
          productName: 'Onions',
          unitLabel: '1 kg',
          sellingPrice: 120,
          mrp: 150,
          quantity: 1,
          commissionRate: 0.15,
        },
      ],
      'COD',
      {
        deliveryMode: 'SCHEDULED',
        riderTip: 20,
        coupon: { code: 'WELCOME25', discountType: 'FLAT', discountValue: 25, minOrderAmount: 99 },
      }
    );
    assert.equal(scheduled.deliveryFee, 0);
    assert.equal(scheduled.discountAmount, 25);
    assert.equal(scheduled.riderTip, 20);
    assert.equal(scheduled.totalAmount, 120); // 120 - 25 + 0 + 5 + 20
    assert.equal(scheduled.riderPayout, 35); // 15 base + 20 tip
    assert.equal(scheduled.mrpSavings, 30);
  });

  it('registers via mobile + OTP, logs in via email or mobile, and rotates refresh tokens', async () => {
    const otpRes = await request(app)
      .post('/api/auth/request-otp')
      .send({ identifier: '9888877777', purpose: 'REGISTER' });
    assert.equal(otpRes.status, 200);
    assert.match(otpRes.body.devOtpHint, /^\d{6}$/);

    const regRes = await request(app).post('/api/auth/register').send({
      fullName: 'Ravi Kumar',
      mobile: '9888877777',
      email: 'ravi@example.com',
      password: 'Password123',
      otpCode: otpRes.body.devOtpHint,
    });
    assert.equal(regRes.status, 201);
    assert.ok(regRes.body.accessToken);
    assert.equal(regRes.body.user.isVerified, true);

    const loginMobile = await request(app).post('/api/auth/login').send({
      identifier: '+91 9888877777',
      password: 'Password123',
    });
    assert.equal(loginMobile.status, 200);

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: loginMobile.body.refreshToken });
    assert.equal(refreshRes.status, 200);
    assert.notEqual(refreshRes.body.refreshToken, loginMobile.body.refreshToken);

    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: loginMobile.body.refreshToken });
    assert.equal(reuseRes.status, 401);
  });

  it('filters catalog, suggests typeahead results, detects GPS area, and exposes capabilities', async () => {
    const configRes = await request(app).get('/api/config/public');
    assert.equal(configRes.status, 200);
    assert.equal(configRes.body.realtime.transport, 'SSE');
    assert.ok(Array.isArray(configRes.body.coupons));
    assert.ok(configRes.body.coupons.length >= 3);

    const detectRes = await request(app).get('/api/areas/detect?lat=12.978&lng=77.641');
    assert.equal(detectRes.status, 200);
    assert.equal(detectRes.body.area.name, 'Indiranagar');

    const areasRes = await request(app).get('/api/areas');
    assert.equal(areasRes.status, 200);
    const indiranagar = areasRes.body.areas.find((a: { name: string }) => a.name === 'Indiranagar');
    assert.ok(indiranagar);

    const suggestRes = await request(app).get(`/api/catalog/suggest?areaId=${indiranagar.id}&q=tom`);
    assert.equal(suggestRes.status, 200);
    assert.ok(suggestRes.body.products.some((p: { name: string }) => p.name.includes('Tomato')));

    const itemSearch = await request(app).get(
      `/api/catalog?areaId=${indiranagar.id}&q=tomato&searchMode=items`
    );
    assert.equal(itemSearch.status, 200);
    assert.equal(
      itemSearch.body.products.some((p: { name: string }) => p.name.includes('Tomato')),
      true
    );
    assert.ok(Array.isArray(itemSearch.body.slots));

    const shopSearch = await request(app).get(
      `/api/catalog?areaId=${indiranagar.id}&q=Dairy%20Hub&searchMode=shops`
    );
    assert.equal(shopSearch.status, 200);
    assert.equal(shopSearch.body.shops.length, 1);
    assert.equal(shopSearch.body.shops[0].name, 'Dairy Hub');
  });

  it('supports saved addresses, coupon estimate, payment intent, order placement, reorder, and admin live ops', async () => {
    const custLogin = await request(app).post('/api/auth/login').send({
      identifier: 'customer@quickcart.app',
      password: 'User@1234',
    });
    assert.equal(custLogin.status, 200);
    const custToken = custLogin.body.accessToken;

    const areasRes = await request(app).get('/api/areas');
    const areaId = areasRes.body.areas[0].id;

    // Saved addresses CRUD
    const addrList = await request(app)
      .get('/api/addresses')
      .set('Authorization', `Bearer ${custToken}`);
    assert.equal(addrList.status, 200);
    assert.ok(addrList.body.addresses.length >= 1);

    const addrCreate = await request(app)
      .post('/api/addresses')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        label: 'Work',
        addressLine: 'Suite 401, 100 Feet Road, Indiranagar',
        landmark: 'Near Metro',
        areaId,
      });
    assert.equal(addrCreate.status, 201);

    const catRes = await request(app).get(`/api/catalog?areaId=${areaId}`);
    const firstProduct = catRes.body.products[0];

    // Estimate with coupon & tip
    const estRes = await request(app)
      .post('/api/orders/estimate')
      .send({
        paymentMethod: 'UPI',
        deliveryMode: 'EXPRESS',
        couponCode: 'FREEDEL',
        riderTip: 10,
        items: [{ productId: firstProduct.id, quantity: 3 }],
      });
    assert.equal(estRes.status, 200);
    assert.equal(estRes.body.deliveryFee, 0);
    assert.equal(estRes.body.riderTip, 10);

    // Built-in payment intent
    const payIntentRes = await request(app)
      .post('/api/payments/create-intent')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        paymentMethod: 'UPI',
        deliveryMode: 'EXPRESS',
        items: [{ productId: firstProduct.id, quantity: 2 }],
      });
    assert.equal(payIntentRes.status, 200);
    assert.ok(payIntentRes.body.intent.intentId);

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        areaId,
        deliveryAddress: '12th Main Road, Indiranagar',
        contactMobile: '9876543210',
        paymentMethod: 'COD',
        deliveryMode: 'EXPRESS',
        deliveryInstructions: 'Leave at door',
        riderTip: 10,
        items: [{ productId: firstProduct.id, quantity: 2 }],
      });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.order.paymentMethod, 'COD');
    assert.equal(orderRes.body.order.riderTip, 10);
    assert.equal(orderRes.body.order.deliveryInstructions, 'Leave at door');
    assert.equal(orderRes.body.order.netProfit, undefined);

    // Reorder endpoint
    const reorderRes = await request(app)
      .post(`/api/orders/${orderRes.body.order.orderNumber}/reorder`)
      .set('Authorization', `Bearer ${custToken}`);
    assert.equal(reorderRes.status, 200);
    assert.equal(reorderRes.body.items.length, 1);

    // Live simulation tick advances order progress
    runtime.simulator.tickAllActiveOrders();
    const afterTickRes = await request(app)
      .get(`/api/orders/${orderRes.body.order.orderNumber}`)
      .set('Authorization', `Bearer ${custToken}`);
    assert.equal(afterTickRes.status, 200);
    assert.ok(afterTickRes.body.order.riderProgress >= 24);

    const forbiddenAdmin = await request(app)
      .get('/api/admin/profit-summary')
      .set('Authorization', `Bearer ${custToken}`);
    assert.equal(forbiddenAdmin.status, 403);

    const callRes = await request(app).post('/api/call-orders').send({
      customerName: 'Sita',
      contactMobile: '9123456789',
      areaId,
      requestedItemsText: '1 kg Tomatoes, 1 L Milk',
      paymentPreference: 'COD',
    });
    assert.equal(callRes.status, 201);
    assert.match(callRes.body.ticketNumber, /^CALL-/);

    const adminLogin = await request(app).post('/api/auth/login').send({
      identifier: '9999988888',
      password: 'Admin@1234',
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.body.accessToken;

    const profitRes = await request(app)
      .get('/api/admin/profit-summary')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(profitRes.status, 200);
    assert.ok(profitRes.body.summary.totalOrders >= 3);
    assert.ok(profitRes.body.summary.totalNetProfit > 0);
    assert.ok(Array.isArray(profitRes.body.riders));

    // Admin live inventory update
    const invUpdate = await request(app)
      .patch(`/api/admin/products/${firstProduct.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stockQty: 44, sellingPrice: 36 });
    assert.equal(invUpdate.status, 200);
    assert.equal(invUpdate.body.stockQty, 44);

    const queueRes = await request(app)
      .get('/api/admin/call-orders')
      .set('Authorization', `Bearer ${adminToken}`);
    const pendingTicket = queueRes.body.callOrders.find(
      (c: { ticketNumber: string }) => c.ticketNumber === callRes.body.ticketNumber
    );
    assert.ok(pendingTicket);

    const convertRes = await request(app)
      .post(`/api/admin/call-orders/${pendingTicket.id}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryAddress: '4th Cross, Indiranagar',
        paymentMethod: 'COD',
        items: [{ productId: firstProduct.id, quantity: 1 }],
      });
    assert.equal(convertRes.status, 201);
    assert.match(convertRes.body.orderNumber, /^QC-/);
    assert.ok(convertRes.body.netProfit > 0);
  });

  it('streams real-time SSE inventory updates to subscribed catalog clients', async () => {
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const adminLogin = await request(app).post('/api/auth/login').send({
      identifier: '9999988888',
      password: 'Admin@1234',
    });
    const adminToken = adminLogin.body.accessToken;

    const controller = new AbortController();
    const streamPromise = fetch(`${baseUrl}/api/realtime/catalog-stream?areaId=1`, {
      signal: controller.signal,
    });

    const sseRes = await streamPromise;
    assert.equal(sseRes.status, 200);
    const reader = sseRes.body!.getReader();
    const decoder = new TextDecoder();

    // Read initial connected event
    const firstChunk = await reader.read();
    const firstText = decoder.decode(firstChunk.value);
    assert.ok(firstText.includes('event: connected'));

    // Trigger inventory mutation and confirm live SSE push arrives
    await request(app)
      .patch('/api/admin/products/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stockQty: 29 });

    const secondChunk = await reader.read();
    const secondText = decoder.decode(secondChunk.value);
    assert.ok(secondText.includes('event: inventory:updated'));
    assert.ok(secondText.includes('"stockQty":29'));

    controller.abort();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
});
