export type UserRole = 'CUSTOMER' | 'ADMIN';
export type PaymentMethod = 'COD' | 'UPI' | 'CARD';
export type SearchMode = 'all' | 'items' | 'shops';
export type OrderStatus = 'PLACED' | 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';

export interface User {
  id: number;
  fullName: string;
  email: string | null;
  mobile: string | null;
  role: UserRole;
  defaultAreaId: number | null;
  defaultAddress: string;
  isVerified: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface OtpRequestResponse {
  message: string;
  identifierType: 'email' | 'mobile';
  expiresInSeconds: number;
  devOtpHint?: string;
}

export interface Area {
  id: number;
  name: string;
  city: string;
  pincode: string;
  deliveryEtaMins: number;
}

export interface Shop {
  id: number;
  name: string;
  areaId: number;
  category: string;
  rating: number;
  distanceKm: number;
  deliveryEtaMins: number;
  codEnabled: number;
  upiEnabled: number;
  imageUrl: string;
}

export interface CategorySummary {
  category: string;
  sampleImage: string;
  itemCount: number;
}

export interface Product {
  id: number;
  shopId: number;
  shopName: string;
  deliveryEtaMins: number;
  shopRating: number;
  shopCodEnabled: number;
  name: string;
  category: string;
  unitLabel: string;
  sellingPrice: number;
  mrp: number;
  stockQty: number;
  imageUrl: string;
  isOrganic: number;
  codEligible: number;
}

export interface CatalogResponse {
  area: Area;
  shops: Shop[];
  categories: CategorySummary[];
  products: Product[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderEstimate {
  itemsSubtotal: number;
  deliveryFee: number;
  platformFee: number;
  totalAmount: number;
  freeDeliveryShortfall: number;
  freeDeliveryThreshold: number;
}

export interface TrackingStep {
  key: OrderStatus;
  label: string;
  completed: boolean;
  active: boolean;
}

export interface OrderItem {
  productId: number;
  productName: string;
  unitLabel: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  shopId: number;
  shopName: string;
  areaId: number;
  areaName: string;
  deliveryAddress: string;
  contactMobile: string;
  paymentMethod: PaymentMethod;
  paymentStatus: 'PENDING_COD' | 'PAID' | 'FAILED';
  paymentRef: string | null;
  orderStatus: OrderStatus;
  riderName: string;
  riderPhone: string;
  etaMins: number;
  itemsSubtotal: number;
  deliveryFee: number;
  platformFee: number;
  totalAmount: number;
  source: 'WEB' | 'MOBILE' | 'CALL_ORDER';
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  trackingSteps: TrackingStep[];
}

export interface CallOrderTicket {
  id: number;
  ticketNumber: string;
  customerName: string;
  contactMobile: string;
  areaId: number;
  areaName: string;
  preferredShopId: number | null;
  preferredShopName: string | null;
  requestedItemsText: string;
  paymentPreference: 'COD' | 'UPI';
  status: 'PENDING_CALLBACK' | 'CALLED' | 'CONVERTED' | 'CANCELLED';
  notes: string;
  linkedOrderNumber: string | null;
  createdAt: string;
}

export interface AdminProfitSummaryResponse {
  summary: {
    totalOrders: number;
    grossRevenue: number;
    itemsRevenue: number;
    deliveryFeesCollected: number;
    platformFeesCollected: number;
    totalShopPayouts: number;
    totalCommissionEarned: number;
    totalRiderPayouts: number;
    totalGatewayFees: number;
    totalNetProfit: number;
    averageProfitPerOrder: number;
    profitMarginPercent: number;
    codOrdersCount: number;
    onlineOrdersCount: number;
    callOrdersCount: number;
  };
  shopBreakdown: Array<{
    id: number;
    shopName: string;
    areaName: string;
    commissionPercent: number;
    ordersCount: number;
    grossSales: number;
    shopPayout: number;
    commissionEarned: number;
  }>;
  recentOrders: Array<{
    id: number;
    orderNumber: string;
    customerName: string;
    shopName: string;
    areaName: string;
    paymentMethod: PaymentMethod;
    paymentStatus: string;
    orderStatus: OrderStatus;
    source: string;
    itemsSubtotal: number;
    deliveryFee: number;
    platformFee: number;
    totalAmount: number;
    shopPayout: number;
    commissionEarned: number;
    riderPayout: number;
    gatewayFee: number;
    netProfit: number;
    createdAt: string;
  }>;
}
