import type {
  AdminProfitSummaryResponse,
  Area,
  AuthResponse,
  CallOrderTicket,
  CatalogResponse,
  Order,
  Product,
  Shop,
} from '../models/quickcart.models';

export const STATIC_AREAS: Area[] = [
  { id: 1, name: 'Indiranagar', city: 'Bengaluru', pincode: '560038', deliveryEtaMins: 12 },
  { id: 2, name: 'Madhapur', city: 'Hyderabad', pincode: '500081', deliveryEtaMins: 15 },
  { id: 3, name: 'Kukatpally', city: 'Hyderabad', pincode: '500072', deliveryEtaMins: 18 },
  { id: 4, name: 'Koramangala', city: 'Bengaluru', pincode: '560034', deliveryEtaMins: 14 },
  { id: 5, name: 'Jubilee Hills', city: 'Hyderabad', pincode: '500033', deliveryEtaMins: 20 },
];

export const STATIC_SHOPS: Shop[] = [
  { id: 1, name: 'FreshMart', areaId: 1, category: 'Vegetables & Fruits', rating: 4.8, distanceKm: 0.7, deliveryEtaMins: 12, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg' },
  { id: 2, name: 'GreenBasket', areaId: 1, category: 'Organic & Leafy Greens', rating: 4.7, distanceKm: 1.1, deliveryEtaMins: 14, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg' },
  { id: 3, name: 'Dairy Hub', areaId: 1, category: 'Milk, Eggs & Bakery', rating: 4.9, distanceKm: 0.5, deliveryEtaMins: 10, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg' },
  { id: 4, name: 'Daily Mart', areaId: 1, category: 'Daily Needs & Kirana', rating: 4.6, distanceKm: 1.3, deliveryEtaMins: 15, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg' },
  { id: 5, name: 'Sri Sai Kirana', areaId: 1, category: 'Staples, Rice & Oil', rating: 4.7, distanceKm: 1.4, deliveryEtaMins: 16, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg' },
  { id: 6, name: 'Green Valley Veg Mart', areaId: 2, category: 'Fresh Vegetables', rating: 4.8, distanceKm: 0.9, deliveryEtaMins: 15, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg' },
  { id: 7, name: 'Annapurna Daily Needs', areaId: 2, category: 'Dairy, Staples & Groceries', rating: 4.6, distanceKm: 1.5, deliveryEtaMins: 18, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg' },
  { id: 8, name: 'Sri Lakshmi Fresh Vegetables', areaId: 3, category: 'Vegetables & Greens', rating: 4.8, distanceKm: 0.6, deliveryEtaMins: 15, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg' },
  { id: 9, name: 'Metro Daily Supermart', areaId: 3, category: 'Daily Needs & Bakery', rating: 4.7, distanceKm: 0.8, deliveryEtaMins: 20, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg' },
  { id: 10, name: 'Koramangala Farm Fresh', areaId: 4, category: 'Vegetables & Dairy', rating: 4.8, distanceKm: 0.9, deliveryEtaMins: 14, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/veg_mart.svg' },
  { id: 11, name: 'Jubilee Organic Bazaar', areaId: 5, category: 'Organic Vegetables & Staples', rating: 4.9, distanceKm: 1.2, deliveryEtaMins: 20, codEnabled: 1, upiEnabled: 1, imageUrl: 'assets/shops/supermart.svg' },
];

export const STATIC_PRODUCTS: Product[] = [
  { id: 1, shopId: 1, shopName: 'FreshMart', deliveryEtaMins: 12, shopRating: 4.8, shopCodEnabled: 1, name: 'Onions', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 38, mrp: 45, stockQty: 85, imageUrl: 'assets/products/onions.jpg', isOrganic: 0, codEligible: 1 },
  { id: 2, shopId: 2, shopName: 'GreenBasket', deliveryEtaMins: 14, shopRating: 4.7, shopCodEnabled: 1, name: 'Tomatoes', category: 'Vegetables', unitLabel: '500 g', sellingPrice: 24, mrp: 30, stockQty: 95, imageUrl: 'assets/products/tomatoes.jpg', isOrganic: 1, codEligible: 1 },
  { id: 3, shopId: 1, shopName: 'FreshMart', deliveryEtaMins: 12, shopRating: 4.8, shopCodEnabled: 1, name: 'Potatoes', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 42, mrp: 50, stockQty: 120, imageUrl: 'assets/products/potatoes.jpg', isOrganic: 0, codEligible: 1 },
  { id: 4, shopId: 3, shopName: 'Dairy Hub', deliveryEtaMins: 10, shopRating: 4.9, shopCodEnabled: 1, name: 'Milk Carton', category: 'Milk & Dairy', unitLabel: '1 L', sellingPrice: 56, mrp: 60, stockQty: 60, imageUrl: 'assets/products/milk.jpg', isOrganic: 0, codEligible: 1 },
  { id: 5, shopId: 4, shopName: 'Daily Mart', deliveryEtaMins: 15, shopRating: 4.6, shopCodEnabled: 1, name: 'Eggs Tray', category: 'Milk & Dairy', unitLabel: '6 pcs', sellingPrice: 48, mrp: 54, stockQty: 45, imageUrl: 'assets/products/eggs.svg', isOrganic: 0, codEligible: 1 },
  { id: 6, shopId: 5, shopName: 'Sri Sai Kirana', deliveryEtaMins: 16, shopRating: 4.7, shopCodEnabled: 1, name: 'Cooking Oil Bottle', category: 'Rice & Oil', unitLabel: '1 L', sellingPrice: 135, mrp: 155, stockQty: 40, imageUrl: 'assets/products/oil.svg', isOrganic: 0, codEligible: 1 },
  { id: 7, shopId: 2, shopName: 'GreenBasket', deliveryEtaMins: 14, shopRating: 4.7, shopCodEnabled: 1, name: 'Green Spinach', category: 'Leafy Greens', unitLabel: '500 g', sellingPrice: 25, mrp: 32, stockQty: 50, imageUrl: 'assets/products/spinach.jpg', isOrganic: 1, codEligible: 1 },
  { id: 8, shopId: 2, shopName: 'GreenBasket', deliveryEtaMins: 14, shopRating: 4.7, shopCodEnabled: 1, name: 'Fresh Coriander', category: 'Leafy Greens', unitLabel: '1 bunch', sellingPrice: 15, mrp: 20, stockQty: 70, imageUrl: 'assets/products/coriander.svg', isOrganic: 1, codEligible: 1 },
  { id: 9, shopId: 4, shopName: 'Daily Mart', deliveryEtaMins: 15, shopRating: 4.6, shopCodEnabled: 1, name: 'Whole Wheat Bread', category: 'Daily Needs', unitLabel: '400 g', sellingPrice: 45, mrp: 50, stockQty: 35, imageUrl: 'assets/products/bread.jpg', isOrganic: 0, codEligible: 1 },
  { id: 10, shopId: 5, shopName: 'Sri Sai Kirana', deliveryEtaMins: 16, shopRating: 4.7, shopCodEnabled: 1, name: 'Sona Masoori Rice', category: 'Rice & Oil', unitLabel: '5 kg', sellingPrice: 295, mrp: 340, stockQty: 30, imageUrl: 'assets/products/rice.jpg', isOrganic: 0, codEligible: 1 },
  { id: 11, shopId: 1, shopName: 'FreshMart', deliveryEtaMins: 12, shopRating: 4.8, shopCodEnabled: 1, name: 'Kashmiri Apples', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 140, mrp: 165, stockQty: 40, imageUrl: 'assets/products/apples.svg', isOrganic: 0, codEligible: 1 },
  { id: 12, shopId: 3, shopName: 'Dairy Hub', deliveryEtaMins: 10, shopRating: 4.9, shopCodEnabled: 1, name: 'Farm Fresh Curd', category: 'Milk & Dairy', unitLabel: '400 g', sellingPrice: 36, mrp: 40, stockQty: 55, imageUrl: 'assets/products/curd.jpg', isOrganic: 0, codEligible: 1 },
  { id: 13, shopId: 6, shopName: 'Green Valley Veg Mart', deliveryEtaMins: 15, shopRating: 4.8, shopCodEnabled: 1, name: 'Fresh Red Tomatoes', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 40, mrp: 48, stockQty: 80, imageUrl: 'assets/products/tomatoes.jpg', isOrganic: 0, codEligible: 1 },
  { id: 14, shopId: 6, shopName: 'Green Valley Veg Mart', deliveryEtaMins: 15, shopRating: 4.8, shopCodEnabled: 1, name: 'Red Onions', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 36, mrp: 42, stockQty: 90, imageUrl: 'assets/products/onions.jpg', isOrganic: 0, codEligible: 1 },
  { id: 15, shopId: 7, shopName: 'Annapurna Daily Needs', deliveryEtaMins: 18, shopRating: 4.6, shopCodEnabled: 1, name: 'Farm Fresh Milk', category: 'Milk & Dairy', unitLabel: '500 ml', sellingPrice: 32, mrp: 35, stockQty: 70, imageUrl: 'assets/products/milk.jpg', isOrganic: 0, codEligible: 1 },
  { id: 16, shopId: 8, shopName: 'Sri Lakshmi Fresh Vegetables', deliveryEtaMins: 15, shopRating: 4.8, shopCodEnabled: 1, name: 'Tomatoes', category: 'Vegetables', unitLabel: '1 kg', sellingPrice: 40, mrp: 46, stockQty: 75, imageUrl: 'assets/products/tomatoes.jpg', isOrganic: 0, codEligible: 1 },
  { id: 17, shopId: 9, shopName: 'Metro Daily Supermart', deliveryEtaMins: 20, shopRating: 4.7, shopCodEnabled: 1, name: 'Daily Rice', category: 'Rice & Oil', unitLabel: '1 kg', sellingPrice: 65, mrp: 75, stockQty: 50, imageUrl: 'assets/products/rice.jpg', isOrganic: 0, codEligible: 1 },
  { id: 18, shopId: 10, shopName: 'Koramangala Farm Fresh', deliveryEtaMins: 14, shopRating: 4.8, shopCodEnabled: 1, name: 'Milk Carton', category: 'Milk & Dairy', unitLabel: '1 L', sellingPrice: 56, mrp: 60, stockQty: 50, imageUrl: 'assets/products/milk.jpg', isOrganic: 0, codEligible: 1 },
  { id: 19, shopId: 11, shopName: 'Jubilee Organic Bazaar', deliveryEtaMins: 20, shopRating: 4.9, shopCodEnabled: 1, name: 'Organic Spinach', category: 'Leafy Greens', unitLabel: '500 g', sellingPrice: 30, mrp: 38, stockQty: 40, imageUrl: 'assets/products/spinach.jpg', isOrganic: 1, codEligible: 1 },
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
    riderName: 'Ramesh',
    riderPhone: '9845011223',
    etaMins: 6,
    itemsSubtotal: 118,
    deliveryFee: 20,
    platformFee: 5,
    totalAmount: 143,
    source: 'WEB',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    items: [
      { productId: 1, productName: 'Onions', unitLabel: '1 kg', quantity: 1, unitPrice: 38, lineTotal: 38 },
      { productId: 2, productName: 'Tomatoes', unitLabel: '500 g', quantity: 1, unitPrice: 24, lineTotal: 24 },
      { productId: 4, productName: 'Milk Carton', unitLabel: '1 L', quantity: 1, unitPrice: 56, lineTotal: 56 },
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
    if (q) {
      if (filters.searchMode === 'items') return p.name.toLowerCase().includes(q);
      if (filters.searchMode === 'shops') return p.shopName.toLowerCase().includes(q);
      return p.name.toLowerCase().includes(q) || p.shopName.toLowerCase().includes(q);
    }
    return true;
  });

  return { area, shops, categories: [], products };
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
      { id: 1, shopName: 'FreshMart', areaName: 'Indiranagar', commissionPercent: 15, ordersCount: 1, grossSales: 38, shopPayout: 32.3, commissionEarned: 5.7 },
      { id: 5, shopName: 'Sri Sai Kirana', areaName: 'Indiranagar', commissionPercent: 13, ordersCount: 1, grossSales: 430, shopPayout: 374.1, commissionEarned: 55.9 },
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
        source: 'WEB',
        itemsSubtotal: 118,
        deliveryFee: 20,
        platformFee: 5,
        totalAmount: 143,
        shopPayout: 101.74,
        commissionEarned: 16.26,
        riderPayout: 15,
        gatewayFee: 0,
        netProfit: 26.26,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}
