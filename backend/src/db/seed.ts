import type { AppDatabase } from './database.js';
import { calculateOrderEconomics } from '../utils/economics.js';
import { hashPassword } from '../utils/security.js';

interface AreaSeed {
  name: string;
  city: string;
  pincode: string;
  eta: number;
  lat: number;
  lng: number;
  surgeNote: string;
}

const AREA_SEEDS: AreaSeed[] = [
  { name: 'Indiranagar', city: 'Bengaluru', pincode: '560038', eta: 10, lat: 12.9784, lng: 77.6408, surgeNote: '⚡ 10-min Express active' },
  { name: 'Madhapur', city: 'Hyderabad', pincode: '500081', eta: 12, lat: 17.4483, lng: 78.3915, surgeNote: '⚡ High rider availability' },
  { name: 'Kukatpally', city: 'Hyderabad', pincode: '500072', eta: 15, lat: 17.4849, lng: 78.4138, surgeNote: '🕒 Express + Scheduled slots' },
  { name: 'Koramangala', city: 'Bengaluru', pincode: '560034', eta: 11, lat: 12.9352, lng: 77.6245, surgeNote: '⚡ 11-min Dark Store nearby' },
  { name: 'Jubilee Hills', city: 'Hyderabad', pincode: '500033', eta: 16, lat: 17.4326, lng: 78.4071, surgeNote: '🌿 Organic Express Hub' },
];

export async function seedDatabase(db: AppDatabase): Promise<void> {
  const existingArea = db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM areas');
  if (!existingArea || existingArea.cnt === 0) {
    await runInitialSeed(db);
  }
  seedQuickCommerceUpgrades(db);
}

async function runInitialSeed(db: AppDatabase): Promise<void> {
  const customerHash = await hashPassword('User@1234');
  const adminHash = await hashPassword('Admin@1234');

  db.transaction(() => {
    const areaIds: Record<string, number> = {};
    for (const a of AREA_SEEDS) {
      const res = db.run(
        `INSERT INTO areas (name, city, pincode, delivery_eta_mins, is_active, center_lat, center_lng, surge_note)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
        [a.name, a.city, a.pincode, a.eta, a.lat, a.lng, a.surgeNote],
        true
      );
      areaIds[a.name] = res.lastInsertRowid;
    }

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
      { key: 'freshmart_ind', name: 'FreshMart', areaId: areaIds['Indiranagar'], category: 'Vegetables & Fruits', rating: 4.8, distance: 0.7, eta: 10, commission: 0.15, img: 'assets/shops/veg_mart.svg', lat: 12.9748, lng: 77.6365, badge: '10-Min Dark Store' },
      { key: 'greenbasket_ind', name: 'GreenBasket', areaId: areaIds['Indiranagar'], category: 'Organic & Leafy Greens', rating: 4.7, distance: 1.1, eta: 12, commission: 0.16, img: 'assets/shops/veg_mart.svg', lat: 12.9812, lng: 77.6442, badge: 'Farm Organic' },
      { key: 'dairyhub_ind', name: 'Dairy Hub', areaId: areaIds['Indiranagar'], category: 'Milk, Eggs & Bakery', rating: 4.9, distance: 0.5, eta: 9, commission: 0.12, img: 'assets/shops/supermart.svg', lat: 12.9765, lng: 77.6388, badge: 'Morning Express' },
      { key: 'dailymart_ind', name: 'Daily Mart', areaId: areaIds['Indiranagar'], category: 'Snacks, Drinks & Daily Needs', rating: 4.6, distance: 1.3, eta: 13, commission: 0.14, img: 'assets/shops/supermart.svg', lat: 12.9825, lng: 77.6352, badge: '24x7 Essentials' },
      { key: 'srisai_ind', name: 'Sri Sai Kirana', areaId: areaIds['Indiranagar'], category: 'Staples, Atta, Rice & Oil', rating: 4.7, distance: 1.4, eta: 14, commission: 0.13, img: 'assets/shops/supermart.svg', lat: 12.9721, lng: 77.6461, badge: 'Big Pack Value' },
      { key: 'greenvalley_mad', name: 'Green Valley Veg Mart', areaId: areaIds['Madhapur'], category: 'Fresh Vegetables', rating: 4.8, distance: 0.9, eta: 12, commission: 0.15, img: 'assets/shops/veg_mart.svg', lat: 17.4455, lng: 78.3879, badge: '12-Min Express' },
      { key: 'annapurna_mad', name: 'Annapurna Daily Needs', areaId: areaIds['Madhapur'], category: 'Dairy, Staples & Snacks', rating: 4.6, distance: 1.5, eta: 15, commission: 0.14, img: 'assets/shops/supermart.svg', lat: 17.4511, lng: 78.3951, badge: 'Super Saver' },
      { key: 'lakshmi_kuk', name: 'Sri Lakshmi Fresh Vegetables', areaId: areaIds['Kukatpally'], category: 'Vegetables & Greens', rating: 4.8, distance: 0.6, eta: 14, commission: 0.16, img: 'assets/shops/veg_mart.svg', lat: 17.4822, lng: 78.4105, badge: 'Farm Direct' },
      { key: 'metro_kuk', name: 'Metro Daily Supermart', areaId: areaIds['Kukatpally'], category: 'Daily Needs & Bakery', rating: 4.7, distance: 0.8, eta: 16, commission: 0.14, img: 'assets/shops/supermart.svg', lat: 17.4881, lng: 78.4175, badge: 'All-in-One Mart' },
      { key: 'kora_fresh', name: 'Koramangala Farm Fresh', areaId: areaIds['Koramangala'], category: 'Vegetables, Dairy & Snacks', rating: 4.8, distance: 0.9, eta: 11, commission: 0.15, img: 'assets/shops/veg_mart.svg', lat: 12.9331, lng: 77.6211, badge: '11-Min Hub' },
      { key: 'jubilee_mart', name: 'Jubilee Organic Bazaar', areaId: areaIds['Jubilee Hills'], category: 'Organic Vegetables & Staples', rating: 4.9, distance: 1.2, eta: 16, commission: 0.17, img: 'assets/shops/supermart.svg', lat: 17.4301, lng: 78.4039, badge: 'Organic Certified' },
    ];

    const shopIds: Record<string, number> = {};
    const shopCommission: Record<string, number> = {};
    for (const s of shopDefs) {
      const res = db.run(
        `INSERT INTO shops (name, area_id, category, rating, distance_km, delivery_eta_mins, commission_rate, cod_enabled, upi_enabled, image_url, is_open, lat, lng, badge)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 1, ?, ?, ?)`,
        [s.name, s.areaId, s.category, s.rating, s.distance, s.eta, s.commission, s.img, s.lat, s.lng, s.badge],
        true
      );
      shopIds[s.key] = res.lastInsertRowid;
      shopCommission[s.key] = s.commission;
    }

    const productDefs = [
      // Indiranagar core & variant products
      { shop: 'freshmart_ind', name: 'Onions', category: 'Vegetables', unit: '1 kg', price: 38, mrp: 45, stock: 85, img: 'assets/products/onions.jpg', organic: 0, group: 'ind-onions', brand: 'Farm Fresh', desc: 'Crisp hand-sorted red onions sourced daily from Nashik & local farms.', shelf: '7-10 days', badge: 'Bestseller', best: 1 },
      { shop: 'freshmart_ind', name: 'Onions', category: 'Vegetables', unit: '2 kg', price: 72, mrp: 90, stock: 45, img: 'assets/products/onions.jpg', organic: 0, group: 'ind-onions', brand: 'Farm Fresh', desc: 'Value family pack of crisp red onions.', shelf: '7-10 days', badge: 'Value Pack', best: 0 },
      { shop: 'greenbasket_ind', name: 'Tomatoes', category: 'Vegetables', unit: '500 g', price: 24, mrp: 30, stock: 95, img: 'assets/products/tomatoes.jpg', organic: 1, group: 'ind-tomatoes', brand: 'GreenBasket Organic', desc: 'Juicy vine-ripened hybrid tomatoes, pesticide-residue tested.', shelf: '4-5 days', badge: '20% OFF', best: 1 },
      { shop: 'greenbasket_ind', name: 'Tomatoes', category: 'Vegetables', unit: '1 kg', price: 44, mrp: 58, stock: 60, img: 'assets/products/tomatoes.jpg', organic: 1, group: 'ind-tomatoes', brand: 'GreenBasket Organic', desc: 'Juicy vine-ripened organic tomatoes 1 kg saver pack.', shelf: '4-5 days', badge: 'Value Pack', best: 0 },
      { shop: 'freshmart_ind', name: 'Potatoes', category: 'Vegetables', unit: '1 kg', price: 42, mrp: 50, stock: 120, img: 'assets/products/potatoes.jpg', organic: 0, group: 'ind-potatoes', brand: 'Farm Fresh', desc: 'Washed Agra & Hassan table potatoes ideal for curries & fries.', shelf: '10-14 days', badge: '', best: 1 },
      { shop: 'dairyhub_ind', name: 'Milk Carton', category: 'Milk & Dairy', unit: '1 L', price: 56, mrp: 60, stock: 60, img: 'assets/products/milk.jpg', organic: 0, group: 'ind-milk', brand: 'Nandini / DairyHub', desc: 'Pasteurized homogenised toned milk delivered chilled from dark store.', shelf: '2 days (Chilled)', badge: 'Chilled 10m', best: 1 },
      { shop: 'dairyhub_ind', name: 'Milk Carton', category: 'Milk & Dairy', unit: '500 ml', price: 29, mrp: 32, stock: 80, img: 'assets/products/milk.jpg', organic: 0, group: 'ind-milk', brand: 'Nandini / DairyHub', desc: 'Chilled 500 ml fresh milk pouch/carton.', shelf: '2 days (Chilled)', badge: '', best: 0 },
      { shop: 'dailymart_ind', name: 'Eggs Tray', category: 'Milk & Dairy', unit: '6 pcs', price: 48, mrp: 54, stock: 45, img: 'assets/products/eggs.svg', organic: 0, group: 'ind-eggs', brand: 'CountryHen', desc: 'Protein-rich farm fresh white eggs, UV sanitized & crack-checked.', shelf: '10 days', badge: 'Protein Rich', best: 1 },
      { shop: 'dailymart_ind', name: 'Eggs Tray', category: 'Milk & Dairy', unit: '12 pcs', price: 92, mrp: 108, stock: 30, img: 'assets/products/eggs.svg', organic: 0, group: 'ind-eggs', brand: 'CountryHen', desc: 'Dozen pack UV sanitized farm eggs.', shelf: '10 days', badge: 'Save ₹16', best: 0 },
      { shop: 'srisai_ind', name: 'Cooking Oil Bottle', category: 'Rice & Oil', unit: '1 L', price: 135, mrp: 155, stock: 40, img: 'assets/products/oil.svg', organic: 0, group: 'ind-oil', brand: 'SunPure', desc: 'Light, cholesterol-free refined sunflower cooking oil fortified with Vitamins A & D.', shelf: '9 months', badge: 'Steal Deal', best: 1 },
      { shop: 'greenbasket_ind', name: 'Green Spinach', category: 'Leafy Greens', unit: '500 g', price: 25, mrp: 32, stock: 50, img: 'assets/products/spinach.jpg', organic: 1, group: 'ind-spinach', brand: 'GreenBasket Organic', desc: 'Morning-harvested tender palak leaves, triple washed.', shelf: '2 days', badge: 'Harvested Today', best: 0 },
      { shop: 'greenbasket_ind', name: 'Fresh Coriander', category: 'Leafy Greens', unit: '1 bunch', price: 15, mrp: 20, stock: 70, img: 'assets/products/coriander.svg', organic: 1, group: 'ind-coriander', brand: 'GreenBasket Organic', desc: 'Aromatic fresh dhaniya bunch for daily tadka & garnish.', shelf: '2 days', badge: 'Under ₹20', best: 1 },
      { shop: 'dailymart_ind', name: 'Whole Wheat Bread', category: 'Daily Needs', unit: '400 g', price: 45, mrp: 50, stock: 35, img: 'assets/products/bread.jpg', organic: 0, group: 'ind-bread', brand: 'Modern Bakery', desc: 'Soft 100% whole wheat sandwich bread baked fresh every morning.', shelf: '4 days', badge: 'Fresh Bake', best: 1 },
      { shop: 'srisai_ind', name: 'Sona Masoori Rice', category: 'Rice & Oil', unit: '5 kg', price: 295, mrp: 340, stock: 30, img: 'assets/products/rice.jpg', organic: 0, group: 'ind-rice', brand: 'Royal Harvest', desc: 'Aged aromatic Andhra Sona Masoori rice for fluffy everyday meals.', shelf: '12 months', badge: 'Free Delivery', best: 1 },
      { shop: 'freshmart_ind', name: 'Kashmiri Apples', category: 'Vegetables', unit: '1 kg', price: 140, mrp: 165, stock: 40, img: 'assets/products/apples.svg', organic: 0, group: 'ind-apples', brand: 'Himachal Orchards', desc: 'Sweet & crunchy Royal Gala / Kashmiri apples.', shelf: '7 days', badge: '15% OFF', best: 1 },
      { shop: 'dairyhub_ind', name: 'Farm Fresh Curd', category: 'Milk & Dairy', unit: '400 g', price: 36, mrp: 40, stock: 55, img: 'assets/products/curd.jpg', organic: 0, group: 'ind-curd', brand: 'DairyHub', desc: 'Thick & creamy probiotic curd cup.', shelf: '5 days', badge: 'Probiotic', best: 0 },

      // Madhapur
      { shop: 'greenvalley_mad', name: 'Fresh Red Tomatoes', category: 'Vegetables', unit: '1 kg', price: 40, mrp: 48, stock: 80, img: 'assets/products/tomatoes.jpg', organic: 0, group: 'mad-tomatoes', brand: 'Green Valley', desc: 'Farm fresh desi red tomatoes.', shelf: '4 days', badge: 'Bestseller', best: 1 },
      { shop: 'greenvalley_mad', name: 'Red Onions', category: 'Vegetables', unit: '1 kg', price: 36, mrp: 42, stock: 90, img: 'assets/products/onions.jpg', organic: 0, group: 'mad-onions', brand: 'Green Valley', desc: 'Dry skin medium red onions.', shelf: '10 days', badge: '', best: 1 },
      { shop: 'greenvalley_mad', name: 'Green Spinach', category: 'Leafy Greens', unit: '500 g', price: 26, mrp: 30, stock: 45, img: 'assets/products/spinach.jpg', organic: 1, group: 'mad-spinach', brand: 'Green Valley', desc: 'Fresh leafy palak bundle.', shelf: '2 days', badge: 'Organic', best: 0 },
      { shop: 'annapurna_mad', name: 'Farm Fresh Milk', category: 'Milk & Dairy', unit: '500 ml', price: 32, mrp: 35, stock: 70, img: 'assets/products/milk.jpg', organic: 0, group: 'mad-milk', brand: 'Heritage', desc: 'Chilled full cream milk.', shelf: '2 days', badge: 'Chilled', best: 1 },
      { shop: 'annapurna_mad', name: 'Brown Bread Loaf', category: 'Daily Needs', unit: '400 g', price: 45, mrp: 50, stock: 30, img: 'assets/products/bread.jpg', organic: 0, group: 'mad-bread', brand: 'Britannia', desc: 'Whole grain brown bread.', shelf: '4 days', badge: '', best: 0 },
      { shop: 'annapurna_mad', name: 'Sunflower Cooking Oil', category: 'Rice & Oil', unit: '1 L', price: 138, mrp: 155, stock: 35, img: 'assets/products/oil.svg', organic: 0, group: 'mad-oil', brand: 'Freedom', desc: 'Refined sunflower oil.', shelf: '9 months', badge: '11% OFF', best: 1 },

      // Kukatpally
      { shop: 'lakshmi_kuk', name: 'Tomatoes', category: 'Vegetables', unit: '1 kg', price: 40, mrp: 46, stock: 75, img: 'assets/products/tomatoes.jpg', organic: 0, group: 'kuk-tomatoes', brand: 'Sri Lakshmi', desc: 'Fresh farm tomatoes.', shelf: '4 days', badge: 'Bestseller', best: 1 },
      { shop: 'lakshmi_kuk', name: 'Coriander Leaves', category: 'Leafy Greens', unit: '1 bunch', price: 15, mrp: 20, stock: 65, img: 'assets/products/coriander.svg', organic: 1, group: 'kuk-coriander', brand: 'Sri Lakshmi', desc: 'Fresh aromatic coriander.', shelf: '2 days', badge: 'Under ₹20', best: 0 },
      { shop: 'lakshmi_kuk', name: 'Red Onions', category: 'Vegetables', unit: '1 kg', price: 38, mrp: 45, stock: 100, img: 'assets/products/onions.jpg', organic: 0, group: 'kuk-onions', brand: 'Sri Lakshmi', desc: 'Handpicked red onions.', shelf: '10 days', badge: '', best: 1 },
      { shop: 'metro_kuk', name: 'Fresh Milk', category: 'Milk & Dairy', unit: '500 ml', price: 32, mrp: 34, stock: 60, img: 'assets/products/milk.jpg', organic: 0, group: 'kuk-milk', brand: 'Vijaya Dairy', desc: 'Chilled toned milk.', shelf: '2 days', badge: 'Chilled', best: 1 },
      { shop: 'metro_kuk', name: 'Daily Rice', category: 'Rice & Oil', unit: '1 kg', price: 65, mrp: 75, stock: 50, img: 'assets/products/rice.jpg', organic: 0, group: 'kuk-rice', brand: 'Metro Choice', desc: 'Everyday polished Sona Masoori rice.', shelf: '12 months', badge: '', best: 0 },
      { shop: 'metro_kuk', name: 'Eggs Tray', category: 'Milk & Dairy', unit: '6 pcs', price: 46, mrp: 52, stock: 40, img: 'assets/products/eggs.svg', organic: 0, group: 'kuk-eggs', brand: 'Farm Eggs', desc: 'Fresh white eggs 6 pcs.', shelf: '10 days', badge: '', best: 1 },

      // Koramangala
      { shop: 'kora_fresh', name: 'Tomatoes', category: 'Vegetables', unit: '500 g', price: 24, mrp: 30, stock: 80, img: 'assets/products/tomatoes.jpg', organic: 1, group: 'kor-tomatoes', brand: 'Farm Fresh', desc: 'Organic red tomatoes.', shelf: '4 days', badge: 'Organic', best: 1 },
      { shop: 'kora_fresh', name: 'Potatoes', category: 'Vegetables', unit: '1 kg', price: 42, mrp: 48, stock: 90, img: 'assets/products/potatoes.jpg', organic: 0, group: 'kor-potatoes', brand: 'Farm Fresh', desc: 'Fresh potatoes.', shelf: '12 days', badge: '', best: 0 },
      { shop: 'kora_fresh', name: 'Milk Carton', category: 'Milk & Dairy', unit: '1 L', price: 56, mrp: 60, stock: 50, img: 'assets/products/milk.jpg', organic: 0, group: 'kor-milk', brand: 'Nandini', desc: 'Fresh chilled milk.', shelf: '2 days', badge: 'Chilled', best: 1 },
      { shop: 'kora_fresh', name: 'Whole Wheat Bread', category: 'Daily Needs', unit: '400 g', price: 44, mrp: 50, stock: 40, img: 'assets/products/bread.jpg', organic: 0, group: 'kor-bread', brand: 'Modern', desc: 'Fresh whole wheat bread.', shelf: '4 days', badge: '', best: 0 },

      // Jubilee Hills
      { shop: 'jubilee_mart', name: 'Organic Spinach', category: 'Leafy Greens', unit: '500 g', price: 30, mrp: 38, stock: 40, img: 'assets/products/spinach.jpg', organic: 1, group: 'jub-spinach', brand: 'Jubilee Organic', desc: 'Certified organic spinach.', shelf: '2 days', badge: 'Organic', best: 1 },
      { shop: 'jubilee_mart', name: 'Kashmiri Apples', category: 'Vegetables', unit: '1 kg', price: 150, mrp: 175, stock: 35, img: 'assets/products/apples.svg', organic: 1, group: 'jub-apples', brand: 'Orchard Gold', desc: 'Crisp organic Kashmiri apples.', shelf: '7 days', badge: 'Organic', best: 1 },
      { shop: 'jubilee_mart', name: 'Cold Pressed Oil', category: 'Rice & Oil', unit: '1 L', price: 185, mrp: 210, stock: 25, img: 'assets/products/oil.svg', organic: 1, group: 'jub-oil', brand: 'PureWood', desc: 'Wood-pressed groundnut oil.', shelf: '9 months', badge: 'Organic', best: 0 },
      { shop: 'jubilee_mart', name: 'Farm Eggs Tray', category: 'Milk & Dairy', unit: '6 pcs', price: 52, mrp: 58, stock: 45, img: 'assets/products/eggs.svg', organic: 1, group: 'jub-eggs', brand: 'FreeRange', desc: 'Free-range brown eggs.', shelf: '10 days', badge: 'Organic', best: 1 },
    ];

    const productMap: Record<string, { id: number; name: string; unit: string; price: number; commission: number }> = {};
    for (const p of productDefs) {
      const res = db.run(
        `INSERT INTO products (shop_id, name, category, unit_label, selling_price, mrp, stock_qty, image_url, is_organic, cod_eligible, sku_group, brand, description, shelf_life, badge, is_bestseller)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
        [shopIds[p.shop], p.name, p.category, p.unit, p.price, p.mrp, p.stock, p.img, p.organic, p.group, p.brand, p.desc, p.shelf, p.badge, p.best],
        true
      );
      productMap[`${p.shop}:${p.name}:${p.unit}`] = {
        id: res.lastInsertRowid,
        name: p.name,
        unit: p.unit,
        price: p.price,
        commission: shopCommission[p.shop],
      };
    }

    const activeLines = [
      productMap['freshmart_ind:Onions:1 kg'],
      productMap['greenbasket_ind:Tomatoes:500 g'],
      productMap['dairyhub_ind:Milk Carton:1 L'],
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
        payment_method, payment_status, payment_ref, order_status, sub_status,
        delivery_mode, delivery_slot, delivery_instructions, rider_tip,
        rider_name, rider_phone, eta_mins, rider_progress,
        shop_lat, shop_lng, dest_lat, dest_lng, rider_lat, rider_lng, delivery_otp, auto_progress,
        items_subtotal, delivery_fee, platform_fee, total_amount,
        shop_payout, commission_earned, rider_payout, gateway_fee, net_profit, source
      ) VALUES (?, ?, ?, ?, ?, ?, 'COD', 'PENDING_COD', NULL, 'OUT_FOR_DELIVERY', 'PICKED_UP',
        'EXPRESS', 'Express 10-12 mins', 'Call on arrival', 0,
        'Ramesh', '9845011223', 6, 72,
        12.9748, 77.6365, 12.9805, 77.6448, 12.9789, 77.6424, '4821', 0,
        ?, ?, ?, ?, ?, ?, ?, ?, ?, 'WEB')`,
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

    const histItem1 = productMap['srisai_ind:Sona Masoori Rice:5 kg'];
    const histItem2 = productMap['srisai_ind:Cooking Oil Bottle:1 L'];
    const histEcon = calculateOrderEconomics(
      [
        { productId: histItem1.id, productName: histItem1.name, unitLabel: histItem1.unit, sellingPrice: histItem1.price, quantity: 1, commissionRate: histItem1.commission },
        { productId: histItem2.id, productName: histItem2.name, unitLabel: histItem2.unit, sellingPrice: histItem2.price, quantity: 1, commissionRate: histItem2.commission },
      ],
      'UPI'
    );

    const ord2 = db.run(
      `INSERT INTO orders (
        order_number, user_id, shop_id, area_id, delivery_address, contact_mobile,
        payment_method, payment_status, payment_ref, order_status, sub_status,
        delivery_mode, delivery_slot, delivery_instructions, rider_tip,
        rider_name, rider_phone, eta_mins, rider_progress,
        shop_lat, shop_lng, dest_lat, dest_lng, rider_lat, rider_lng, delivery_otp, auto_progress,
        items_subtotal, delivery_fee, platform_fee, total_amount,
        shop_payout, commission_earned, rider_payout, gateway_fee, net_profit, source
      ) VALUES (?, ?, ?, ?, ?, ?, 'UPI', 'PAID', 'UPI-99182736', 'DELIVERED', 'DELIVERED',
        'EXPRESS', 'Express 10-12 mins', 'Leave at door', 10,
        'Suresh', '9845099887', 0, 100,
        12.9721, 77.6461, 12.9805, 77.6448, 12.9805, 77.6448, '3190', 0,
        ?, ?, ?, ?, ?, ?, ?, ?, ?, 'MOBILE')`,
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

function seedQuickCommerceUpgrades(db: AppDatabase): void {
  db.transaction(() => {
    // 1. Update Area coordinates & surge info
    for (const a of AREA_SEEDS) {
      db.run(
        `UPDATE areas SET center_lat = ?, center_lng = ?, surge_note = ? WHERE name = ?`,
        [a.lat, a.lng, a.surgeNote, a.name],
        true
      );
    }

    // 2. Seed Coupons (Zepto / Blinkit / BigBasket promo codes)
    const couponCnt = db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM coupons');
    if (!couponCnt || couponCnt.cnt === 0) {
      const coupons = [
        { code: 'QUICK50', title: 'Flat ₹50 OFF', desc: 'Save ₹50 on orders above ₹249', type: 'FLAT', val: 50, max: 50, min: 249 },
        { code: 'FRESH20', title: '20% OFF Fresh', desc: '20% off up to ₹40 on orders above ₹149', type: 'PERCENT', val: 20, max: 40, min: 149 },
        { code: 'FREEDEL', title: 'Free Delivery', desc: 'Zero delivery fee on orders above ₹79', type: 'FREE_DELIVERY', val: 20, max: 20, min: 79 },
        { code: 'WELCOME25', title: 'Flat ₹25 OFF', desc: 'Instant ₹25 off on any order ₹99+', type: 'FLAT', val: 25, max: 25, min: 99 },
      ];
      for (const c of coupons) {
        db.run(
          `INSERT OR IGNORE INTO coupons (code, title, description, discount_type, discount_value, max_discount, min_order_amount, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          [c.code, c.title, c.desc, c.type, c.val, c.max, c.min],
          true
        );
      }
    }

    // 3. Seed Live Rider Fleet
    const riderCnt = db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM riders');
    if (!riderCnt || riderCnt.cnt === 0) {
      const indId = db.queryOne<{ id: number }>("SELECT id FROM areas WHERE name = 'Indiranagar'")?.id ?? 1;
      const madId = db.queryOne<{ id: number }>("SELECT id FROM areas WHERE name = 'Madhapur'")?.id ?? indId;
      const kukId = db.queryOne<{ id: number }>("SELECT id FROM areas WHERE name = 'Kukatpally'")?.id ?? indId;
      const korId = db.queryOne<{ id: number }>("SELECT id FROM areas WHERE name = 'Koramangala'")?.id ?? indId;

      const riders = [
        { name: 'Ramesh', phone: '9845011223', veh: 'KA-03-EV-4120', rating: 4.9, areaId: indId, status: 'BUSY', lat: 12.9789, lng: 77.6424 },
        { name: 'Suresh', phone: '9845099887', veh: 'KA-03-EV-2204', rating: 4.8, areaId: indId, status: 'AVAILABLE', lat: 12.9752, lng: 77.6381 },
        { name: 'Kiran', phone: '9845044556', veh: 'TS-07-EV-9012', rating: 4.9, areaId: madId, status: 'AVAILABLE', lat: 17.4472, lng: 78.3895 },
        { name: 'Venkat', phone: '9845077331', veh: 'TS-08-EV-7741', rating: 4.7, areaId: kukId, status: 'AVAILABLE', lat: 17.4841, lng: 78.4122 },
        { name: 'Arjun', phone: '9845088662', veh: 'KA-05-EV-5518', rating: 4.8, areaId: korId, status: 'AVAILABLE', lat: 12.9348, lng: 77.6231 },
      ];
      for (const r of riders) {
        db.run(
          `INSERT OR IGNORE INTO riders (name, phone, vehicle_number, rating, area_id, status, current_lat, current_lng)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [r.name, r.phone, r.veh, r.rating, r.areaId, r.status, r.lat, r.lng],
          true
        );
      }
    }

    // 4. Seed Customer Saved Addresses (Home & Work)
    const addrCnt = db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM user_addresses');
    if (!addrCnt || addrCnt.cnt === 0) {
      const cust = db.queryOne<{ id: number }>("SELECT id FROM users WHERE email = 'customer@quickcart.app'");
      const indId = db.queryOne<{ id: number }>("SELECT id FROM areas WHERE name = 'Indiranagar'")?.id ?? 1;
      const korId = db.queryOne<{ id: number }>("SELECT id FROM areas WHERE name = 'Koramangala'")?.id ?? indId;
      if (cust) {
        db.run(
          `INSERT INTO user_addresses (user_id, label, address_line, landmark, area_id, lat, lng, is_default)
           VALUES (?, 'Home', 'Flat 302, Green Residency, 100 Feet Road, Indiranagar', 'Near CMH Metro Station', ?, 12.9805, 77.6448, 1)`,
          [cust.id, indId],
          true
        );
        db.run(
          `INSERT INTO user_addresses (user_id, label, address_line, landmark, area_id, lat, lng, is_default)
           VALUES (?, 'Work', '3rd Floor, Indiranagar Tech Park, 12th Main', 'Opposite Starbucks', ?, 12.9729, 77.6412, 0)`,
          [cust.id, indId],
          true
        );
        db.run(
          `INSERT INTO user_addresses (user_id, label, address_line, landmark, area_id, lat, lng, is_default)
           VALUES (?, 'Other', 'Villa 14, 4th Block, Koramangala', 'Near Sony Signal', ?, 12.9368, 77.6271, 0)`,
          [cust.id, korId],
          true
        );
      }
    }

    // 5. Enrich Catalog with extra Zepto/Blinkit/Instamart/BigBasket categories & SKUs if not yet added
    const prodCnt = db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM products');
    if (prodCnt && prodCnt.cnt < 38) {
      const shopByName = (name: string) => db.queryOne<{ id: number }>('SELECT id FROM shops WHERE name = ?', [name])?.id;
      const freshmart = shopByName('FreshMart');
      const dairyhub = shopByName('Dairy Hub');
      const dailymart = shopByName('Daily Mart');
      const srisai = shopByName('Sri Sai Kirana');
      const greenvalley = shopByName('Green Valley Veg Mart');
      const annapurna = shopByName('Annapurna Daily Needs');
      const korafresh = shopByName('Koramangala Farm Fresh');
      const jubilee = shopByName('Jubilee Organic Bazaar');
      const lakshmi = shopByName('Sri Lakshmi Fresh Vegetables');

      const extras = [
        { shopId: freshmart, name: 'Robusta Bananas', cat: 'Vegetables', unit: '6 pcs', price: 32, mrp: 40, stock: 75, img: 'assets/products/bananas.svg', org: 0, grp: 'ind-banana', brand: 'Farm Fresh', desc: 'Naturally ripened sweet Robusta bananas.', shelf: '3-4 days', badge: '20% OFF', best: 1 },
        { shopId: dairyhub, name: 'Fresh Malai Paneer', cat: 'Milk & Dairy', unit: '200 g', price: 85, mrp: 98, stock: 42, img: 'assets/products/paneer.svg', org: 0, grp: 'ind-paneer', brand: 'MilkyMist', desc: 'Soft & creamy vacuum-packed malai paneer.', shelf: '7 days (Chilled)', badge: 'High Protein', best: 1 },
        { shopId: dairyhub, name: 'Pasteurised Butter', cat: 'Milk & Dairy', unit: '100 g', price: 56, mrp: 60, stock: 50, img: 'assets/products/butter.svg', org: 0, grp: 'ind-butter', brand: 'Amul', desc: 'Utterly butterly salted dairy butter.', shelf: '3 months (Chilled)', badge: 'Bestseller', best: 1 },
        { shopId: srisai, name: 'Chakki Fresh Atta', cat: 'Rice & Oil', unit: '5 kg', price: 245, mrp: 285, stock: 34, img: 'assets/products/atta.svg', org: 0, grp: 'ind-atta', brand: 'Aashirvaad', desc: '100% MP Sharbati whole wheat chakki atta for soft rotis.', shelf: '6 months', badge: 'Save ₹40', best: 1 },
        { shopId: srisai, name: 'Unpolished Toor Dal', cat: 'Rice & Oil', unit: '1 kg', price: 158, mrp: 185, stock: 48, img: 'assets/products/dal.svg', org: 0, grp: 'ind-dal', brand: 'Tata Sampann', desc: 'Unpolished protein-rich toor dal.', shelf: '9 months', badge: '15% OFF', best: 0 },
        { shopId: dailymart, name: 'Assam Gold Tea', cat: 'Snacks & Drinks', unit: '250 g', price: 125, mrp: 145, stock: 40, img: 'assets/products/tea.svg', org: 0, grp: 'ind-tea', brand: 'Tata Tea Gold', desc: 'Rich Assam tea with 15% gently rolled long leaves.', shelf: '12 months', badge: 'Morning Pick', best: 1 },
        { shopId: dailymart, name: 'Butter Crunch Cookies', cat: 'Snacks & Drinks', unit: '200 g', price: 35, mrp: 45, stock: 65, img: 'assets/products/biscuits.svg', org: 0, grp: 'ind-cookies', brand: 'Good Day', desc: 'Crispy golden butter cashew cookies.', shelf: '6 months', badge: '22% OFF', best: 0 },
        { shopId: dailymart, name: 'Classic Salted Chips', cat: 'Snacks & Drinks', unit: '50 g', price: 20, mrp: 20, stock: 90, img: 'assets/products/chips.svg', org: 0, grp: 'ind-chips', brand: 'Lays', desc: 'Crispy kettle-style salted potato chips.', shelf: '5 months', badge: 'Craving Fix', best: 1 },
        { shopId: dailymart, name: 'Sparkling Lime Drink', cat: 'Snacks & Drinks', unit: '750 ml', price: 38, mrp: 45, stock: 70, img: 'assets/products/colddrink.svg', org: 0, grp: 'ind-drink', brand: 'Sprite / Sparkle', desc: 'Delivered chilled at 4°C in 10 minutes!', shelf: '6 months', badge: 'Chilled 4°C', best: 1 },
        { shopId: dailymart, name: 'Liquid Laundry Wash', cat: 'Home Care', unit: '1 L', price: 189, mrp: 230, stock: 28, img: 'assets/products/detergent.svg', org: 0, grp: 'ind-wash', brand: 'Surf Excel Matic', desc: 'Top/Front load tough stain removal liquid detergent.', shelf: '24 months', badge: '18% OFF', best: 0 },

        // Add multi-area items so other localities feel rich too
        { shopId: greenvalley, name: 'Robusta Bananas', cat: 'Vegetables', unit: '6 pcs', price: 34, mrp: 42, stock: 60, img: 'assets/products/bananas.svg', org: 0, grp: 'mad-banana', brand: 'Green Valley', desc: 'Fresh ripe bananas.', shelf: '3 days', badge: '19% OFF', best: 1 },
        { shopId: annapurna, name: 'Fresh Malai Paneer', cat: 'Milk & Dairy', unit: '200 g', price: 86, mrp: 98, stock: 35, img: 'assets/products/paneer.svg', org: 0, grp: 'mad-paneer', brand: 'Heritage', desc: 'Chilled fresh paneer.', shelf: '7 days', badge: 'High Protein', best: 1 },
        { shopId: annapurna, name: 'Chakki Fresh Atta', cat: 'Rice & Oil', unit: '5 kg', price: 249, mrp: 285, stock: 30, img: 'assets/products/atta.svg', org: 0, grp: 'mad-atta', brand: 'Aashirvaad', desc: 'Whole wheat chakki atta.', shelf: '6 months', badge: 'Free Delivery', best: 1 },
        { shopId: annapurna, name: 'Classic Salted Chips', cat: 'Snacks & Drinks', unit: '50 g', price: 20, mrp: 20, stock: 85, img: 'assets/products/chips.svg', org: 0, grp: 'mad-chips', brand: 'Lays', desc: 'Crispy potato chips.', shelf: '5 months', badge: 'Craving Fix', best: 0 },
        { shopId: korafresh, name: 'Fresh Malai Paneer', cat: 'Milk & Dairy', unit: '200 g', price: 84, mrp: 95, stock: 45, img: 'assets/products/paneer.svg', org: 0, grp: 'kor-paneer', brand: 'MilkyMist', desc: 'Soft chilled paneer.', shelf: '7 days', badge: 'Bestseller', best: 1 },
        { shopId: korafresh, name: 'Sparkling Lime Drink', cat: 'Snacks & Drinks', unit: '750 ml', price: 38, mrp: 45, stock: 65, img: 'assets/products/colddrink.svg', org: 0, grp: 'kor-drink', brand: 'Sparkle', desc: 'Chilled beverage.', shelf: '6 months', badge: 'Chilled', best: 1 },
        { shopId: lakshmi, name: 'Robusta Bananas', cat: 'Vegetables', unit: '6 pcs', price: 30, mrp: 38, stock: 70, img: 'assets/products/bananas.svg', org: 0, grp: 'kuk-banana', brand: 'Sri Lakshmi', desc: 'Fresh sweet bananas.', shelf: '3 days', badge: '21% OFF', best: 1 },
        { shopId: jubilee, name: 'Unpolished Toor Dal', cat: 'Rice & Oil', unit: '1 kg', price: 165, mrp: 195, stock: 40, img: 'assets/products/dal.svg', org: 1, grp: 'jub-dal', brand: '24 Mantra Organic', desc: 'Organic unpolished toor dal.', shelf: '9 months', badge: 'Organic', best: 1 },
      ];

      for (const e of extras) {
        if (!e.shopId) continue;
        const exists = db.queryOne<{ id: number }>(
          'SELECT id FROM products WHERE shop_id = ? AND name = ? AND unit_label = ?',
          [e.shopId, e.name, e.unit]
        );
        if (!exists) {
          db.run(
            `INSERT INTO products (shop_id, name, category, unit_label, selling_price, mrp, stock_qty, image_url, is_organic, cod_eligible, sku_group, brand, description, shelf_life, badge, is_bestseller)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
            [e.shopId, e.name, e.cat, e.unit, e.price, e.mrp, e.stock, e.img, e.org, e.grp, e.brand, e.desc, e.shelf, e.badge, e.best],
            true
          );
        }
      }
    }
  });
}
