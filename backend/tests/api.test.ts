import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { AppDatabase } from '../src/db/database.js';
import { seedDatabase } from '../src/db/seed.js';
import { calculateOrderEconomics } from '../src/utils/economics.js';

describe('QuickCart API Security, Catalog, Orders, Call Orders & Profit', () => {
  let db: AppDatabase;
  let app: ReturnType<typeof createApp>;

  before(async () => {
    process.env.NODE_ENV = 'test';
    db = await AppDatabase.create(':memory:');
    await seedDatabase(db);
    app = createApp(db);
  });

  after(() => {
    db.close();
  });

  it('calculates server-side profit accurately for COD vs UPI', () => {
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

  it('filters catalog by area, shop name, and item name', async () => {
    const areasRes = await request(app).get('/api/areas');
    assert.equal(areasRes.status, 200);
    const indiranagar = areasRes.body.areas.find((a: { name: string }) => a.name === 'Indiranagar');
    assert.ok(indiranagar);

    const itemSearch = await request(app).get(
      `/api/catalog?areaId=${indiranagar.id}&q=tomato&searchMode=items`
    );
    assert.equal(itemSearch.status, 200);
    assert.equal(
      itemSearch.body.products.some((p: { name: string }) => p.name.includes('Tomato')),
      true
    );

    const shopSearch = await request(app).get(
      `/api/catalog?areaId=${indiranagar.id}&q=Dairy%20Hub&searchMode=shops`
    );
    assert.equal(shopSearch.status, 200);
    assert.equal(shopSearch.body.shops.length, 1);
    assert.equal(shopSearch.body.shops[0].name, 'Dairy Hub');
  });

  it('places COD order, prevents customer from viewing admin profit, and exposes profit to admin', async () => {
    const custLogin = await request(app).post('/api/auth/login').send({
      identifier: 'customer@quickcart.app',
      password: 'User@1234',
    });
    assert.equal(custLogin.status, 200);
    const custToken = custLogin.body.accessToken;

    const areasRes = await request(app).get('/api/areas');
    const areaId = areasRes.body.areas[0].id;
    const catRes = await request(app).get(`/api/catalog?areaId=${areaId}`);
    const firstProduct = catRes.body.products[0];

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        areaId,
        deliveryAddress: '12th Main Road, Indiranagar',
        contactMobile: '9876543210',
        paymentMethod: 'COD',
        items: [{ productId: firstProduct.id, quantity: 2 }],
      });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.order.paymentMethod, 'COD');
    assert.equal(orderRes.body.order.netProfit, undefined);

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
});
