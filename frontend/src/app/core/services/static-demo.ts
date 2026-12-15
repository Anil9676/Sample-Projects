import type {
  AdminInventoryItem,
  AdminProfitSummaryResponse,
  Area,
  AuthResponse,
  CallOrderTicket,
  CatalogResponse,
  Coupon,
  DeliverySlot,
  Order,
  Product,
  PublicCapabilities,
  SavedAddress,
  Shop,
} from '../models/quickcart.models';

export const STATIC_AREAS: Area[] = [
  { id: 1, name: 'Indiranagar', city: 'Bengaluru', pincode: '560038', deliveryEtaMins: 10, centerLat: 12.9784, centerLng: 77.6408, surgeNote: '⚡ 10-min Express active' },
  { id: 2, name: 'Madhapur', city: 'Hyderabad', pincode: '500081', deliveryEtaMins: 12, centerLat: 17.4483, centerLng: 78.3915, surgeNote: '⚡ High rider availability' },
  { id: 3, name: 'Kukatpally', city: 'Hyderabad', pincode: '500072', deliveryEtaMins: 15, centerLat: 17.4849, centerLng: 78.4138, surgeNote: '🕒 Express + Scheduled slots' },
  { id: 4, name: 'Koramangala', city: 'Bengaluru', pincode: '560034', deliveryEtaMins: 11, centerLat: 12.9352, centerLng: 77.6245, surgeNote: '⚡ 11-min Dark Store nearby' },
  { id: 5, name: 'Jubilee Hills', city: 'Hyderabad', pincode: '500033', deliveryEtaMins: 16, centerLat: 17.4326, centerLng: 78.4071, surgeNote: '🌿 Organic Express Hub' },
];

export const STATIC_COUPONS: Coupon[] = [
  { id: 1, code: 'QUICK50', title: 'Flat ₹50 OFF', description: 'Save ₹50 on orders above ₹249', discountType: 'FLAT', discountValue: 50, maxDiscount: 50, minOrderAmount: 249 },
  { id: 2, code: 'FRESH20', title: '20% OFF Fresh', description: '20% off up to ₹40 on orders above ₹149', discountType: 'PERCENT', discountValue: 20, maxDiscount: 40, minOrderAmount: 149 },
  { id: 3, code: 'FREEDEL', title: 'Free Delivery', description: 'Zero delivery fee on orders above ₹79', discountType: 'FREE_DELIVERY', discountValue: 20, maxDiscount: 20, minOrderAmount: 79 },
  { id: 4, code: 'WELCOME25', title: 'Flat ₹25 OFF', description: 'Instant ₹25 off on any order ₹99+', discountType: 'FLAT', discountValue: 25, maxDiscount: 25, minOrderAmount: 99 },
];

export const STATIC_SHOPS: Shop[] = [
  { id: 1, name: 'FreshMart', areaId: 1, category: 'Vegetables & Fruits', rating: 4.8, distanceKm: 0.7, deliveryEtaMins: 10, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg', isOpen: 1, lat: 12.9748, lng: 77.6365, badge: '10-Min Dark Store' },
  { id: 2, name: 'GreenBasket', areaId: 1, category: 'Organic & Leafy Greens', rating: 4.7, distanceKm: 1.1, deliveryEtaMins: 12, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg', isOpen: 1, lat: 12.9812, lng: 77.6442, badge: 'Farm Organic' },
  { id: 3, name: 'Dairy Hub', areaId: 1, category: 'Milk, Eggs & Bakery', rating: 4.9, distanceKm: 0.5, deliveryEtaMins: 9, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg', isOpen: 1, lat: 12.9765, lng: 77.6388, badge: 'Morning Express' },
  { id: 4, name: 'Daily Mart', areaId: 1, category: 'Snacks, Drinks & Daily Needs', rating: 4.6, distanceKm: 1.3, deliveryEtaMins: 13, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg', isOpen: 1, lat: 12.9825, lng: 77.6352, badge: '24x7 Essentials' },
  { id: 5, name: 'Sri Sai Kirana', areaId: 1, category: 'Staples, Atta, Rice & Oil', rating: 4.7, distanceKm: 1.4, deliveryEtaMins: 14, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg', isOpen: 1, lat: 12.9721, lng: 77.6461, badge: 'Big Pack Value' },
  { id: 6, name: 'Green Valley Veg Mart', areaId: 2, category: 'Fresh Vegetables', rating: 4.8, distanceKm: 0.9, deliveryEtaMins: 12, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg', isOpen: 1, badge: '12-Min Express' },
  { id: 7, name: 'Annapurna Daily Needs', areaId: 2, category: 'Dairy, Staples & Snacks', rating: 4.6, distanceKm: 1.5, deliveryEtaMins: 15, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg', isOpen: 1, badge: 'Super Saver' },
  { id: 8, name: 'Sri Lakshmi Fresh Vegetables', areaId: 3, category: 'Vegetables & Greens', rating: 4.8, distanceKm: 0.6, deliveryEtaMins: 14, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg', isOpen: 1, badge: 'Farm Direct' },
  { id: 9, name: 'Metro Daily Supermart', areaId: 3, category: 'Daily Needs & Bakery', rating: 4.7, distanceKm: 0.8, deliveryEtaMins: 16, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg', isOpen: 1, badge: 'All-in-One Mart' },
  { id: 10, name: 'Koramangala Farm Fresh', areaId: 4, category: 'Vegetables & Dairy', rating: 4.8, distanceKm: 0.9, deliveryEtaMins: 11, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg', isOpen: 1, badge: '11-Min Hub' },
  { id: 11, name: 'Jubilee Organic Bazaar', areaId: 5, category: 'Organic Vegetables & Staples', rating: 4.9, distanceKm: 1.2, deliveryEtaMins: 16, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg', isOpen: 1, badge: 'Organic Certified' },
];

export const STATIC_PRODUCTS: Product[] = [
  { id: 1, shopId: 1, shopName: 'FreshMart', deliveryEtaMins: 10, shopRating: 4.8, shopCodEnabled: 1, name: 'Onions', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 38, mrp: 45, stockQty: 85, imageUrl: 'assets/products/onions.jpg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-onions', brand: 'Farm Fresh', badge: 'Bestseller', isBestseller: 1 },
  { id: 2, shopId: 1, shopName: 'FreshMart', deliveryEtaMins: 10, shopRating: 4.8, shopCodEnabled: 1, name: 'Onions', category: 'Vegetables', unitLabel: '2 kg', sellingPrice: 72, mrp: 90, stockQty: 45, imageUrl: 'assets/products/onions.jpg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-onions', brand: 'Farm Fresh', badge: 'Value Pack', isBestseller: 0 },
  { id: 3, shopId: 2, shopName: 'GreenBasket', deliveryEtaMins: 12, shopRating: 4.7, shopCodEnabled: 1, name: 'Tomatoes', category: 'Vegetables', unitLabel: '500 g', sellingPrice: 24, mrp: 30, stockQty: 95, imageUrl: 'assets/products/tomatoes.jpg', isOrganic: 1, codEligible: 1, skuGroup: 'ind-tomatoes', brand: 'GreenBasket Organic', badge: '20% OFF', isBestseller: 1 },
  { id: 4, shopId: 2, shopName: 'GreenBasket', deliveryEtaMins: 12, shopRating: 4.7, shopCodEnabled: 1, name: 'Tomatoes', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 44, mrp: 58, stockQty: 60, imageUrl: 'assets/products/tomatoes.jpg', isOrganic: 1, codEligible: 1, skuGroup: 'ind-tomatoes', brand: 'GreenBasket Organic', badge: 'Value Pack', isBestseller: 0 },
  { id: 5, shopId: 1, shopName: 'FreshMart', deliveryEtaMins: 10, shopRating: 4.8, shopCodEnabled: 1, name: 'Potatoes', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 42, mrp: 50, stockQty: 120, imageUrl: 'assets/products/potatoes.jpg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-potatoes', brand: 'Farm Fresh', isBestseller: 1 },
  { id: 6, shopId: 3, shopName: 'Dairy Hub', deliveryEtaMins: 9, shopRating: 4.9, shopCodEnabled: 1, name: 'Milk Carton', category: 'Milk & Dairy', unitLabel: '1 L', sellingPrice: 56, mrp: 60, stockQty: 60, imageUrl: 'assets/products/milk.jpg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-milk', brand: 'Nandini / DairyHub', badge: 'Chilled 10m', isBestseller: 1 },
  { id: 7, shopId: 4, shopName: 'Daily Mart', deliveryEtaMins: 13, shopRating: 4.6, shopCodEnabled: 1, name: 'Eggs Tray', category: 'Milk & Dairy', unitLabel: '6 pcs', sellingPrice: 48, mrp: 54, stockQty: 45, imageUrl: 'assets/products/eggs.svg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-eggs', brand: 'CountryHen', badge: 'Protein Rich', isBestseller: 1 },
  { id: 8, shopId: 5, shopName: 'Sri Sai Kirana', deliveryEtaMins: 14, shopRating: 4.7, shopCodEnabled: 1, name: 'Cooking Oil Bottle', category: 'Rice & Oil', unitLabel: '1 L', sellingPrice: 135, mrp: 155, stockQty: 40, imageUrl: 'assets/products/oil.svg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-oil', brand: 'SunPure', badge: 'Steal Deal', isBestseller: 1 },
  { id: 9, shopId: 2, shopName: 'GreenBasket', deliveryEtaMins: 12, shopRating: 4.7, shopCodEnabled: 1, name: 'Green Spinach', category: 'Leafy Greens', unitLabel: '500 g', sellingPrice: 25, mrp: 32, stockQty: 50, imageUrl: 'assets/products/spinach.jpg', isOrganic: 1, codEligible: 1, skuGroup: 'ind-spinach', brand: 'GreenBasket Organic', badge: 'Harvested Today', isBestseller: 0 },
  { id: 10, shopId: 2, shopName: 'GreenBasket', deliveryEtaMins: 12, shopRating: 4.7, shopCodEnabled: 1, name: 'Fresh Coriander', category: 'Leafy Greens', unitLabel: '1 bunch', sellingPrice: 15, mrp: 20, stockQty: 70, imageUrl: 'assets/products/coriander.svg', isOrganic: 1, codEligible: 1, skuGroup: 'ind-coriander', brand: 'GreenBasket Organic', badge: 'Under ₹20', isBestseller: 1 },
  { id: 11, shopId: 4, shopName: 'Daily Mart', deliveryEtaMins: 13, shopRating: 4.6, shopCodEnabled: 1, name: 'Whole Wheat Bread', category: 'Daily Needs', unitLabel: '400 g', sellingPrice: 45, mrp: 50, stockQty: 35, imageUrl: 'assets/products/bread.jpg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-bread', brand: 'Modern Bakery', badge: 'Fresh Bake', isBestseller: 1 },
  { id: 12, shopId: 5, shopName: 'Sri Sai Kirana', deliveryEtaMins: 14, shopRating: 4.7, shopCodEnabled: 1, name: 'Sona Masoori Rice', category: 'Rice & Oil', unitLabel: '5 kg', sellingPrice: 295, mrp: 340, stockQty: 30, imageUrl: 'assets/products/rice.jpg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-rice', brand: 'Royal Harvest', badge: 'Free Delivery', isBestseller: 1 },
  { id: 13, shopId: 1, shopName: 'FreshMart', deliveryEtaMins: 10, shopRating: 4.8, shopCodEnabled: 1, name: 'Robusta Bananas', category: 'Vegetables', unitLabel: '6 pcs', sellingPrice: 32, mrp: 40, stockQty: 75, imageUrl: 'assets/products/bananas.svg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-banana', brand: 'Farm Fresh', badge: '20% OFF', isBestseller: 1 },
  { id: 14, shopId: 3, shopName: 'Dairy Hub', deliveryEtaMins: 9, shopRating: 4.9, shopCodEnabled: 1, name: 'Fresh Malai Paneer', category: 'Milk & Dairy', unitLabel: '200 g', sellingPrice: 85, mrp: 98, stockQty: 42, imageUrl: 'assets/products/paneer.svg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-paneer', brand: 'MilkyMist', badge: 'High Protein', isBestseller: 1 },
  { id: 15, shopId: 4, shopName: 'Daily Mart', deliveryEtaMins: 13, shopRating: 4.6, shopCodEnabled: 1, name: 'Sparkling Lime Drink', category: 'Snacks & Drinks', unitLabel: '750 ml', sellingPrice: 38, mrp: 45, stockQty: 70, imageUrl: 'assets/products/colddrink.svg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-drink', brand: 'Sparkle', badge: 'Chilled 4°C', isBestseller: 1 },
  { id: 16, shopId: 5, shopName: 'Sri Sai Kirana', deliveryEtaMins: 14, shopRating: 4.7, shopCodEnabled: 1, name: 'Chakki Fresh Atta', category: 'Rice & Oil', unitLabel: '5 kg', sellingPrice: 245, mrp: 285, stockQty: 34, imageUrl: 'assets/products/atta.svg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-atta', brand: 'Aashirvaad', badge: 'Save ₹40', isBestseller: 1 },
  { id: 17, shopId: 4, shopName: 'Daily Mart', deliveryEtaMins: 13, shopRating: 4.6, shopCodEnabled: 1, name: 'Liquid Laundry Wash', category: 'Home Care', unitLabel: '1 L', sellingPrice: 189, mrp: 230, stockQty: 28, imageUrl: 'assets/products/detergent.svg', isOrganic: 0, codEligible: 1, skuGroup: 'ind-wash', brand: 'Surf Excel Matic', badge: '18% OFF', isBestseller: 0 },
];

export const STATIC_ADDRESSES: SavedAddress[] = [
  { id: 1, label: 'Home', addressLine: 'Flat 302, Green Residency, 100 Feet Road, Indiranagar', landmark: 'Near CMH Metro', areaId: 1, areaName: 'Indiranagar', pincode: '560038', lat: 12.9805, lng: 77.6448, isDefault: 1 },
  { id: 2, label: 'Work', addressLine: '3rd Floor, Indiranagar Tech Park, 12th Main', landmark: 'Opp. Starbucks', areaId: 1, areaName: 'Indiranagar', pincode: '560038', lat: 12.9729, lng: 77.6412, isDefault: 0 },
];

export const STATIC_ORDERS: Order[] = [
  {
    id: 1,
    orderNumber: 'QC-2048',
    shopId: 1,
    shopName: 'FreshMart',
    areaId: 1,
    areaName: 'Indiranagar',
    deliveryAddress: 'Flat 302, Green Residency, 100 Feet Road, Indiranagar',
    contactMobile: '9876543210',
    paymentMethod: 'COD',
    paymentStatus: 'PENDING_COD',
    paymentRef: null,
    orderStatus: 'OUT_FOR_DELIVERY',
    subStatus: 'PICKED_UP',
    deliveryMode: 'EXPRESS',
    deliverySlot: 'Express 10-12 mins',
    deliveryInstructions: 'Call on arrival',
    riderTip: 0,
    couponCode: null,
    discountAmount: 0,
    riderName: 'Ramesh',
    riderPhone: '9845011223',
    etaMins: 4,
    riderProgress: 74,
    riderLat: 12.9789,
    riderLng: 77.6424,
    shopLat: 12.9748,
    shopLng: 77.6365,
    destLat: 12.9805,
    destLng: 77.6448,
    deliveryOtp: '4821',
    itemsSubtotal: 118,
    deliveryFee: 20,
    platformFee: 5,
    totalAmount: 143,
    source: 'WEB',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    items: [
      { productId: 1, productName: 'Onions', unitLabel: '1 kg', quantity: 1, unitPrice: 38, lineTotal: 38 },
      { productId: 3, productName: 'Tomatoes', unitLabel: '500 g', quantity: 1, unitPrice: 24, lineTotal: 24 },
      { productId: 6, productName: 'Milk Carton', unitLabel: '1 L', quantity: 1, unitPrice: 56, lineTotal: 56 },
    ],
    trackingSteps: [
      { key: 'PLACED', label: 'Placed', completed: true, active: false },
      { key: 'PACKED', label: 'Packed', completed: true, active: false },
      { key: 'OUT_FOR_DELIVERY', label: 'On the Way', completed: true, active: true },
      { key: 'DELIVERED', label: 'Delivered', completed: false, active: false },
    ],
  },
];

export const STATIC_CALL_ORDERS: CallOrderTicket[] = [
  {
    id: 1,
    ticketNumber: 'CALL-101',
    customerName: 'Lakshmi Devi',
    contactMobile: '9849012345',
    areaId: 1,
    areaName: 'Indiranagar',
    preferredShopId: 1,
    preferredShopName: 'FreshMart',
    requestedItemsText: '2 kg Tomatoes, 1 kg Potatoes, 1 L Milk Carton',
    paymentPreference: 'COD',
    status: 'PENDING_CALLBACK',
    notes: 'Senior citizen customer prefers callback confirmation',
    linkedOrderNumber: null,
    createdAt: new Date().toISOString(),
  },
];

export function buildStaticSlots(areaEta: number): DeliverySlot[] {
  return [
    { id: 'EXPRESS_NOW', label: `Express ${areaEta}-${areaEta + 2} mins`, windowText: `Arrives in ~${areaEta} mins (Live GPS)`, badge: '⚡ Blinkit / Zepto Speed', deliveryFee: 20, mode: 'EXPRESS' },
    { id: 'SLOT_TODAY_5_7', label: 'Today, 5:00 PM - 7:00 PM', windowText: 'Scheduled Evening Slot • Free Delivery', badge: '🕒 BigBasket Slot', deliveryFee: 0, mode: 'SCHEDULED' },
    { id: 'SLOT_TOMORROW_7_9', label: 'Tomorrow, 7:00 AM - 9:00 AM', windowText: 'Morning Farm Fresh Slot • Free Delivery', badge: '🌿 Morning Harvest', deliveryFee: 0, mode: 'SCHEDULED' },
  ];
}

export function buildStaticCapabilities(): PublicCapabilities {
  return {
    maps: { provider: 'INTERACTIVE_LOCAL', googleMapsApiKey: null },
    payments: { provider: 'BUILT_IN_SANDBOX', razorpayKeyId: null, stripePublishableKey: null, supportedMethods: ['COD', 'UPI', 'CARD'] },
    realtime: { transport: 'SSE', autoSimulationActive: true },
    coupons: STATIC_COUPONS,
    freeDeliveryThreshold: 199,
    deliveryFeeFlat: 20,
    platformFee: 5,
  };
}

export function isStaticPagesHost(): boolean {
  return typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');
}

export function filterStaticCatalog(filters: {
  areaId?: number | null;
  q?: string;
  searchMode?: string;
  category?: string;
  shopId?: number | null;
  under50?: boolean;
  codOnly?: boolean;
  organicOnly?: boolean;
  bestseller?: boolean;
}): CatalogResponse {
  const area = STATIC_AREAS.find((a) => a.id === filters.areaId) ?? STATIC_AREAS[0];
  const areaShops = STATIC_SHOPS.filter((s) => s.areaId === area.id);
  const shopIds = new Set(areaShops.map((s) => s.id));
  const q = (filters.q || '').trim().toLowerCase();

  const shops = areaShops.filter((s) => {
    if (q && filters.searchMode === 'shops') {
      return s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
    }
    return true;
  });

  const products = STATIC_PRODUCTS.filter((p) => {
    if (!shopIds.has(p.shopId)) return false;
    if (filters.shopId && p.shopId !== filters.shopId) return false;
    if (filters.category && filters.category !== 'All Items' && filters.category !== 'Local Shops') {
      if (p.category !== filters.category) return false;
    }
    if (filters.under50 && p.sellingPrice > 50) return false;
    if (filters.organicOnly && !p.isOrganic) return false;
    if (filters.bestseller && !p.isBestseller) return false;
    if (q) {
      if (filters.searchMode === 'items') return p.name.toLowerCase().includes(q);
      if (filters.searchMode === 'shops') return p.shopName.toLowerCase().includes(q);
      return p.name.toLowerCase().includes(q) || p.shopName.toLowerCase().includes(q);
    }
    return true;
  });

  return {
    area,
    shops,
    categories: [],
    products,
    slots: buildStaticSlots(area.deliveryEtaMins),
    coupons: STATIC_COUPONS,
  };
}

export function buildStaticAuthResponse(identifier: string): AuthResponse {
  const isAdmin = identifier.toLowerCase().includes('admin') || identifier.includes('9999988888');
  return {
    accessToken: 'static-demo-token',
    refreshToken: 'static-demo-refresh',
    user: {
      id: isAdmin ? 2 : 1,
      fullName: isAdmin ? 'QuickCart Store Owner' : 'Anil Reddy',
      email: isAdmin ? 'admin@quickcart.app' : 'customer@quickcart.app',
      mobile: isAdmin ? '9999988888' : '9876543210',
      role: isAdmin ? 'ADMIN' : 'CUSTOMER',
      defaultAreaId: 1,
      defaultAddress: 'Flat 302, Green Residency, 100 Feet Road, Indiranagar',
      isVerified: true,
    },
  };
}

export function buildStaticInventory(): AdminInventoryItem[] {
  return STATIC_PRODUCTS.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    unitLabel: p.unitLabel,
    sellingPrice: p.sellingPrice,
    mrp: p.mrp,
    stockQty: p.stockQty,
    badge: p.badge ?? '',
    isBestseller: p.isBestseller ?? 0,
    shopId: p.shopId,
    shopName: p.shopName,
    areaId: 1,
    areaName: 'Indiranagar',
  }));
}

export function buildStaticProfitSummary(): AdminProfitSummaryResponse {
  return {
    summary: {
      totalOrders: 2,
      grossRevenue: 578,
      itemsRevenue: 548,
      deliveryFeesCollected: 20,
      platformFeesCollected: 10,
      totalShopPayouts: 475.84,
      totalCommissionEarned: 72.16,
      totalRiderPayouts: 30,
      totalGatewayFees: 7.83,
      totalNetProfit: 64.33,
      averageProfitPerOrder: 32.17,
      profitMarginPercent: 11.13,
      codOrdersCount: 1,
      onlineOrdersCount: 1,
      callOrdersCount: 0,
    },
    shopBreakdown: [
      { id: 1, shopName: 'FreshMart', areaName: 'Indiranagar', isOpen: 1, commissionPercent: 15, ordersCount: 1, grossSales: 38, shopPayout: 32.3, commissionEarned: 5.7 },
      { id: 5, shopName: 'Sri Sai Kirana', areaName: 'Indiranagar', isOpen: 1, commissionPercent: 13, ordersCount: 1, grossSales: 430, shopPayout: 374.1, commissionEarned: 55.9 },
    ],
    recentOrders: [
      {
        id: 1,
        orderNumber: 'QC-2048',
        customerName: 'Anil Reddy',
        shopName: 'FreshMart',
        areaName: 'Indiranagar',
        paymentMethod: 'COD',
        paymentStatus: 'PENDING_COD',
        orderStatus: 'OUT_FOR_DELIVERY',
        subStatus: 'PICKED_UP',
        deliveryMode: 'EXPRESS',
        deliverySlot: 'Express 10-12 mins',
        riderName: 'Ramesh',
        riderProgress: 74,
        etaMins: 4,
        source: 'WEB',
        itemsSubtotal: 118,
        discountAmount: 0,
        deliveryFee: 20,
        platformFee: 5,
        riderTip: 0,
        totalAmount: 143,
        shopPayout: 101.74,
        commissionEarned: 16.26,
        riderPayout: 15,
        gatewayFee: 0,
        netProfit: 26.26,
        createdAt: new Date().toISOString(),
      },
    ],
    riders: [
      { id: 1, name: 'Ramesh', phone: '9845011223', vehicleNumber: 'KA-03-EV-4120', rating: 4.9, areaId: 1, areaName: 'Indiranagar', status: 'BUSY', currentLat: 12.9789, currentLng: 77.6424 },
      { id: 2, name: 'Suresh', phone: '9845099887', vehicleNumber: 'KA-03-EV-2204', rating: 4.8, areaId: 1, areaName: 'Indiranagar', status: 'AVAILABLE', currentLat: 12.9752, currentLng: 77.6381 },
    ],
    inventoryAlerts: [],
    simulatorRunning: true,
    connectedClients: { total: 1, catalog: 1, users: 1, admins: 0 },
  };
}
