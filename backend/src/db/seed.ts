import type { AppDatabase } from './database.js';
import { calculateOrderEconomics } from '../utils/economics.js';
import { hashPassword } from '../utils/security.js';

export async function seedDatabase(db: AppDatabase): Promise<void> {
  const existingArea = db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM areas');
  if (existingArea && existingArea.cnt > 0) {
    return;
  }

  const customerHash = await hashPassword('User@1234');
  const adminHash = await hashPassword('Admin@1234');

  db.transaction(() => {
    const areaDefs = [
      { name: 'Indiranagar', city: 'Bengaluru', pincode: '560038', eta: 12 },
      { name: 'Madhapur', city: 'Hyderabad', pincode: '500081', eta: 15 },
      { name: 'Kukatpally', city: 'Hyderabad', pincode: '500072', eta: 18 },
      { name: 'Koramangala', city: 'Bengaluru', pincode: '560034', eta: 14 },
      { name: 'Jubilee Hills', city: 'Hyderabad', pincode: '500033', eta: 20 },
    ];

    const areaIds: Record<string, number> = {};
    for (const a of areaDefs) {
      const res = db.run(
        'INSERT INTO areas (name, city, pincode, delivery_eta_mins, is_active) VALUES (?, ?, ?, ?, 1)',
        [a.name, a.city, a.pincode, a.eta],
        true
      );
      areaIds[a.name] = res.lastInsertRowid;
    }

    // Seed Demo Customer and Store Admin accounts
    const custRes = db.run(
      `INSERT INTO users (full_name, email, mobile, password_hash, role, default_area_id, default_address, is_verified)
       VALUES (?, ?, ?, ?, 'CUSTOMER', ?, ?, 1)`,
      [
        'Anil Reddy',
        'customer@quickcart.app',
        '9876543210',
        customerHash,
        areaIds['Indiranagar'],
        'Flat 302, Green Residency, 100 Feet Road, Indiranagar',
      ],
      true
    );
    const customerId = custRes.lastInsertRowid;

    db.run(
      `INSERT INTO users (full_name, email, mobile, password_hash, role, default_area_id, default_address, is_verified)
       VALUES (?, ?, ?, ?, 'ADMIN', ?, ?, 1)`,
      [
        'QuickCart Store Owner',
        'admin@quickcart.app',
        '9999988888',
        adminHash,
        areaIds['Indiranagar'],
        'QuickCart Central Hub, Indiranagar',
      ],
      true
    );

    const shopDefs = [
      {
        key: 'freshmart_ind',
        name: 'FreshMart',
        areaId: areaIds['Indiranagar'],
        category: 'Vegetables & Fruits',
        rating: 4.8,
        distance: 0.7,
        eta: 12,
        commission: 0.15,
        img: 'assets/shops/veg_mart.svg',
      },
      {
        key: 'greenbasket_ind',
        name: 'GreenBasket',
        areaId: areaIds['Indiranagar'],
        category: 'Organic & Leafy Greens',
        rating: 4.7,
        distance: 1.1,
        eta: 14,
        commission: 0.16,
        img: 'assets/shops/veg_mart.svg',
      },
      {
        key: 'dairyhub_ind',
        name: 'Dairy Hub',
        areaId: areaIds['Indiranagar'],
        category: 'Milk, Eggs & Bakery',
        rating: 4.9,
        distance: 0.5,
        eta: 10,
        commission: 0.12,
        img: 'assets/shops/supermart.svg',
      },
      {
        key: 'dailymart_ind',
        name: 'Daily Mart',
        areaId: areaIds['Indiranagar'],
        category: 'Daily Needs & Kirana',
        rating: 4.6,
        distance: 1.3,
        eta: 15,
        commission: 0.14,
        img: 'assets/shops/supermart.svg',
      },
      {
        key: 'srisai_ind',
        name: 'Sri Sai Kirana',
        areaId: areaIds['Indiranagar'],
        category: 'Staples, Rice & Oil',
        rating: 4.7,
        distance: 1.4,
        eta: 16,
        commission: 0.13,
        img: 'assets/shops/supermart.svg',
      },
      {
        key: 'greenvalley_mad',
        name: 'Green Valley Veg Mart',
        areaId: areaIds['Madhapur'],
        category: 'Fresh Vegetables',
        rating: 4.8,
        distance: 0.9,
        eta: 15,
        commission: 0.15,
        img: 'assets/shops/veg_mart.svg',
      },
      {
        key: 'annapurna_mad',
        name: 'Annapurna Daily Needs',
        areaId: areaIds['Madhapur'],
        category: 'Dairy, Staples & Groceries',
        rating: 4.6,
        distance: 1.5,
        eta: 18,
        commission: 0.14,
        img: 'assets/shops/supermart.svg',
      },
      {
        key: 'lakshmi_kuk',
        name: 'Sri Lakshmi Fresh Vegetables',
        areaId: areaIds['Kukatpally'],
        category: 'Vegetables & Greens',
        rating: 4.8,
        distance: 0.6,
        eta: 15,
        commission: 0.16,
        img: 'assets/shops/veg_mart.svg',
      },
      {
        key: 'metro_kuk',
        name: 'Metro Daily Supermart',
        areaId: areaIds['Kukatpally'],
        category: 'Daily Needs & Bakery',
        rating: 4.7,
        distance: 0.8,
        eta: 20,
        commission: 0.14,
        img: 'assets/shops/supermart.svg',
      },
      {
        key: 'kora_fresh',
        name: 'Koramangala Farm Fresh',
        areaId: areaIds['Koramangala'],
        category: 'Vegetables & Dairy',
        rating: 4.8,
        distance: 0.9,
        eta: 14,
        commission: 0.15,
        img: 'assets/shops/veg_mart.svg',
      },
      {
        key: 'jubilee_mart',
        name: 'Jubilee Organic Bazaar',
        areaId: areaIds['Jubilee Hills'],
        category: 'Organic Vegetables & Staples',
        rating: 4.9,
        distance: 1.2,
        eta: 20,
        commission: 0.17,
        img: 'assets/shops/supermart.svg',
      },
    ];

    const shopIds: Record<string, number> = {};
    const shopCommission: Record<string, number> = {};
    for (const s of shopDefs) {
      const res = db.run(
        `INSERT INTO shops (name, area_id, category, rating, distance_km, delivery_eta_mins, commission_rate, cod_enabled, upi_enabled, image_url, is_open)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 1)`,
        [s.name, s.areaId, s.category, s.rating, s.distance, s.eta, s.commission, s.img],
        true
      );
      shopIds[s.key] = res.lastInsertRowid;
      shopCommission[s.key] = s.commission;
    }

    const productDefs = [
      // Indiranagar products (exact Option 2 showcase + extra daily items)
      { shop: 'freshmart_ind', name: 'Onions', category: 'Vegetables', unit: '1 kg', price: 38, mrp: 45, stock: 85, img: 'assets/products/onions.jpg', organic: 0 },
      { shop: 'greenbasket_ind', name: 'Tomatoes', category: 'Vegetables', unit: '500 g', price: 24, mrp: 30, stock: 95, img: 'assets/products/tomatoes.jpg', organic: 1 },
      { shop: 'freshmart_ind', name: 'Potatoes', category: 'Vegetables', unit: '1 kg', price: 42, mrp: 50, stock: 120, img: 'assets/products/potatoes.jpg', organic: 0 },
      { shop: 'dairyhub_ind', name: 'Milk Carton', category: 'Milk & Dairy', unit: '1 L', price: 56, mrp: 60, stock: 60, img: 'assets/products/milk.jpg', organic: 0 },
      { shop: 'dailymart_ind', name: 'Eggs Tray', category: 'Milk & Dairy', unit: '6 pcs', price: 48, mrp: 54, stock: 45, img: 'assets/products/eggs.svg', organic: 0 },
      { shop: 'srisai_ind', name: 'Cooking Oil Bottle', category: 'Rice & Oil', unit: '1 L', price: 135, mrp: 155, stock: 40, img: 'assets/products/oil.svg', organic: 0 },
      { shop: 'greenbasket_ind', name: 'Green Spinach', category: 'Leafy Greens', unit: '500 g', price: 25, mrp: 32, stock: 50, img: 'assets/products/spinach.jpg', organic: 1 },
      { shop: 'greenbasket_ind', name: 'Fresh Coriander', category: 'Leafy Greens', unit: '1 bunch', price: 15, mrp: 20, stock: 70, img: 'assets/products/coriander.svg', organic: 1 },
      { shop: 'dailymart_ind', name: 'Whole Wheat Bread', category: 'Daily Needs', unit: '400 g', price: 45, mrp: 50, stock: 35, img: 'assets/products/bread.jpg', organic: 0 },
      { shop: 'srisai_ind', name: 'Sona Masoori Rice', category: 'Rice & Oil', unit: '5 kg', price: 295, mrp: 340, stock: 30, img: 'assets/products/rice.jpg', organic: 0 },
      { shop: 'freshmart_ind', name: 'Kashmiri Apples', category: 'Vegetables', unit: '1 kg', price: 140, mrp: 165, stock: 40, img: 'assets/products/apples.svg', organic: 0 },
      { shop: 'dairyhub_ind', name: 'Farm Fresh Curd', category: 'Milk & Dairy', unit: '400 g', price: 36, mrp: 40, stock: 55, img: 'assets/products/curd.jpg', organic: 0 },

      // Madhapur products
      { shop: 'greenvalley_mad', name: 'Fresh Red Tomatoes', category: 'Vegetables', unit: '1 kg', price: 40, mrp: 48, stock: 80, img: 'assets/products/tomatoes.jpg', organic: 0 },
      { shop: 'greenvalley_mad', name: 'Red Onions', category: 'Vegetables', unit: '1 kg', price: 36, mrp: 42, stock: 90, img: 'assets/products/onions.jpg', organic: 0 },
      { shop: 'greenvalley_mad', name: 'Green Spinach', category: 'Leafy Greens', unit: '500 g', price: 26, mrp: 30, stock: 45, img: 'assets/products/spinach.jpg', organic: 1 },
      { shop: 'annapurna_mad', name: 'Farm Fresh Milk', category: 'Milk & Dairy', unit: '500 ml', price: 32, mrp: 35, stock: 70, img: 'assets/products/milk.jpg', organic: 0 },
      { shop: 'annapurna_mad', name: 'Brown Bread Loaf', category: 'Daily Needs', unit: '400 g', price: 45, mrp: 50, stock: 30, img: 'assets/products/bread.jpg', organic: 0 },
      { shop: 'annapurna_mad', name: 'Sunflower Cooking Oil', category: 'Rice & Oil', unit: '1 L', price: 138, mrp: 155, stock: 35, img: 'assets/products/oil.svg', organic: 0 },

      // Kukatpally products
      { shop: 'lakshmi_kuk', name: 'Tomatoes', category: 'Vegetables', unit: '1 kg', price: 40, mrp: 46, stock: 75, img: 'assets/products/tomatoes.jpg', organic: 0 },
      { shop: 'lakshmi_kuk', name: 'Coriander Leaves', category: 'Leafy Greens', unit: '1 bunch', price: 15, mrp: 20, stock: 65, img: 'assets/products/coriander.svg', organic: 1 },
      { shop: 'lakshmi_kuk', name: 'Red Onions', category: 'Vegetables', unit: '1 kg', price: 38, mrp: 45, stock: 100, img: 'assets/products/onions.jpg', organic: 0 },
      { shop: 'metro_kuk', name: 'Fresh Milk', category: 'Milk & Dairy', unit: '500 ml', price: 32, mrp: 34, stock: 60, img: 'assets/products/milk.jpg', organic: 0 },
      { shop: 'metro_kuk', name: 'Daily Rice', category: 'Rice & Oil', unit: '1 kg', price: 65, mrp: 75, stock: 50, img: 'assets/products/rice.jpg', organic: 0 },
      { shop: 'metro_kuk', name: 'Eggs Tray', category: 'Milk & Dairy', unit: '6 pcs', price: 46, mrp: 52, stock: 40, img: 'assets/products/eggs.svg', organic: 0 },

      // Koramangala products
      { shop: 'kora_fresh', name: 'Tomatoes', category: 'Vegetables', unit: '500 g', price: 24, mrp: 30, stock: 80, img: 'assets/products/tomatoes.jpg', organic: 1 },
      { shop: 'kora_fresh', name: 'Potatoes', category: 'Vegetables', unit: '1 kg', price: 42, mrp: 48, stock: 90, img: 'assets/products/potatoes.jpg', organic: 0 },
      { shop: 'kora_fresh', name: 'Milk Carton', category: 'Milk & Dairy', unit: '1 L', price: 56, mrp: 60, stock: 50, img: 'assets/products/milk.jpg', organic: 0 },
      { shop: 'kora_fresh', name: 'Whole Wheat Bread', category: 'Daily Needs', unit: '400 g', price: 44, mrp: 50, stock: 40, img: 'assets/products/bread.jpg', organic: 0 },

      // Jubilee Hills products
      { shop: 'jubilee_mart', name: 'Organic Spinach', category: 'Leafy Greens', unit: '500 g', price: 30, mrp: 38, stock: 40, img: 'assets/products/spinach.jpg', organic: 1 },
      { shop: 'jubilee_mart', name: 'Kashmiri Apples', category: 'Vegetables', unit: '1 kg', price: 150, mrp: 175, stock: 35, img: 'assets/products/apples.svg', organic: 1 },
      { shop: 'jubilee_mart', name: 'Cold Pressed Oil', category: 'Rice & Oil', unit: '1 L', price: 185, mrp: 210, stock: 25, img: 'assets/products/oil.svg', organic: 1 },
      { shop: 'jubilee_mart', name: 'Farm Eggs Tray', category: 'Milk & Dairy', unit: '6 pcs', price: 52, mrp: 58, stock: 45, img: 'assets/products/eggs.svg', organic: 1 },
    ];

    const productMap: Record<string, { id: number; name: string; unit: string; price: number; commission: number }> = {};
    for (const p of productDefs) {
      const res = db.run(
        `INSERT INTO products (shop_id, name, category, unit_label, selling_price, mrp, stock_qty, image_url, is_organic, cod_eligible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [shopIds[p.shop], p.name, p.category, p.unit, p.price, p.mrp, p.stock, p.img, p.organic],
        true
      );
      productMap[`${p.shop}:${p.name}`] = {
        id: res.lastInsertRowid,
        name: p.name,
        unit: p.unit,
        price: p.price,
        commission: shopCommission[p.shop],
      };
    }

    // Seed 2 realistic orders (1 active OUT_FOR_DELIVERY for live tracker + 1 DELIVERED)
    const activeLines = [
      productMap['freshmart_ind:Onions'],
      productMap['greenbasket_ind:Tomatoes'],
      productMap['dairyhub_ind:Milk Carton'],
    ].map((item) => ({
      productId: item.id,
      productName: item.name,
      unitLabel: item.unit,
      sellingPrice: item.price,
      quantity: 1,
      commissionRate: item.commission,
    }));
    const activeEcon = calculateOrderEconomics(activeLines, 'COD');

    const ord1 = db.run(
      `INSERT INTO orders (
        order_number, user_id, shop_id, area_id, delivery_address, contact_mobile,
        payment_method, payment_status, payment_ref, order_status,
        rider_name, rider_phone, eta_mins,
        items_subtotal, delivery_fee, platform_fee, total_amount,
        shop_payout, commission_earned, rider_payout, gateway_fee, net_profit, source
      ) VALUES (?, ?, ?, ?, ?, ?, 'COD', 'PENDING_COD', NULL, 'OUT_FOR_DELIVERY',
        'Ramesh', '9845011223', 6, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'WEB')`,
      [
        'QC-2048',
        customerId,
        shopIds['freshmart_ind'],
        areaIds['Indiranagar'],
        'Flat 302, Green Residency, 100 Feet Road, Indiranagar',
        '9876543210',
        activeEcon.itemsSubtotal,
        activeEcon.deliveryFee,
        activeEcon.platformFee,
        activeEcon.totalAmount,
        activeEcon.shopPayout,
        activeEcon.commissionEarned,
        activeEcon.riderPayout,
        activeEcon.gatewayFee,
        activeEcon.netProfit,
      ],
      true
    );

    for (const item of activeEcon.items) {
      db.run(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_label, quantity, unit_price, line_total, shop_payout_line, commission_line)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ord1.lastInsertRowid,
          item.productId,
          item.productName,
          item.unitLabel,
          item.quantity,
          item.sellingPrice,
          item.lineTotal,
          item.shopPayoutLine,
          item.commissionLine,
        ],
        true
      );
    }

    const histItem1 = productMap['srisai_ind:Sona Masoori Rice'];
    const histItem2 = productMap['srisai_ind:Cooking Oil Bottle'];
    const histEcon = calculateOrderEconomics(
      [
        {
          productId: histItem1.id,
          productName: histItem1.name,
          unitLabel: histItem1.unit,
          sellingPrice: histItem1.price,
          quantity: 1,
          commissionRate: histItem1.commission,
        },
        {
          productId: histItem2.id,
          productName: histItem2.name,
          unitLabel: histItem2.unit,
          sellingPrice: histItem2.price,
          quantity: 1,
          commissionRate: histItem2.commission,
        },
      ],
      'UPI'
    );

    const ord2 = db.run(
      `INSERT INTO orders (
        order_number, user_id, shop_id, area_id, delivery_address, contact_mobile,
        payment_method, payment_status, payment_ref, order_status,
        rider_name, rider_phone, eta_mins,
        items_subtotal, delivery_fee, platform_fee, total_amount,
        shop_payout, commission_earned, rider_payout, gateway_fee, net_profit, source
      ) VALUES (?, ?, ?, ?, ?, ?, 'UPI', 'PAID', 'UPI-99182736', 'DELIVERED',
        'Suresh', '9845099887', 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'MOBILE')`,
      [
        'QC-2041',
        customerId,
        shopIds['srisai_ind'],
        areaIds['Indiranagar'],
        'Flat 302, Green Residency, 100 Feet Road, Indiranagar',
        '9876543210',
        histEcon.itemsSubtotal,
        histEcon.deliveryFee,
        histEcon.platformFee,
        histEcon.totalAmount,
        histEcon.shopPayout,
        histEcon.commissionEarned,
        histEcon.riderPayout,
        histEcon.gatewayFee,
        histEcon.netProfit,
      ],
      true
    );

    for (const item of histEcon.items) {
      db.run(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_label, quantity, unit_price, line_total, shop_payout_line, commission_line)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ord2.lastInsertRowid,
          item.productId,
          item.productName,
          item.unitLabel,
          item.quantity,
          item.sellingPrice,
          item.lineTotal,
          item.shopPayoutLine,
          item.commissionLine,
        ],
        true
      );
    }

    // Seed 1 pending Call & Order ticket for operator demo
    db.run(
      `INSERT INTO call_orders (
        ticket_number, user_id, customer_name, contact_mobile, area_id, preferred_shop_id,
        requested_items_text, payment_preference, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'COD', 'PENDING_CALLBACK', ?)`,
      [
        'CALL-101',
        customerId,
        'Lakshmi Devi',
        '9849012345',
        areaIds['Indiranagar'],
        shopIds['freshmart_ind'],
        '2 kg Tomatoes, 1 kg Potatoes, 1 L Milk Carton',
        'Senior citizen customer prefers quick callback confirmation',
      ],
      true
    );
  });
}
