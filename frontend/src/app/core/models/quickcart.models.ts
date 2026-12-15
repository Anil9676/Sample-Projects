export type UserRole = 'CUSTOMER' | 'ADMIN';
export type PaymentMethod = 'COD' | 'UPI' | 'CARD';
export type DeliveryMode = 'EXPRESS' | 'SCHEDULED';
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
  centerLat?: number;
  centerLng?: number;
  surgeNote?: string;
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
  isOpen?: number;
  lat?: number;
  lng?: number;
  badge?: string;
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
  skuGroup?: string;
  brand?: string;
  description?: string;
  shelfLife?: string;
  badge?: string;
  isBestseller?: number;
}

export interface DeliverySlot {
  id: string;
  label: string;
  windowText: string;
  badge: string;
  deliveryFee: number;
  mode: DeliveryMode;
}

export interface Coupon {
  id: number;
  code: string;
  title: string;
  description: string;
  discountType: 'FLAT' | 'PERCENT' | 'FREE_DELIVERY';
  discountValue: number;
  maxDiscount: number;
  minOrderAmount: number;
}

export interface CatalogResponse {
  area: Area;
  shops: Shop[];
  categories: CategorySummary[];
  products: Product[];
  slots?: DeliverySlot[];
  coupons?: Coupon[];
}

export interface CatalogSuggestResponse {
  products: Product[];
  shops: Shop[];
  trending: string[];
}

export interface PublicCapabilities {
  maps: {
    provider: 'GOOGLE_MAPS' | 'INTERACTIVE_LOCAL';
    googleMapsApiKey: string | null;
  };
  payments: {
    provider: 'RAZORPAY' | 'STRIPE' | 'BUILT_IN_SANDBOX';
    razorpayKeyId: string | null;
    stripePublishableKey: string | null;
    supportedMethods: PaymentMethod[];
  };
  realtime: {
    transport: string;
    autoSimulationActive: boolean;
  };
  coupons: Coupon[];
  freeDeliveryThreshold: number;
  deliveryFeeFlat: number;
  platformFee: number;
}

export interface PaymentIntentResponse {
  intent: {
    provider: 'BUILT_IN_SANDBOX' | 'RAZORPAY';
    intentId: string;
    keyId: string | null;
    amountPaise: number;
    currency: string;
    upiDeepLink: string | null;
  };
  totalAmount: number;
}

export interface SavedAddress {
  id: number;
  label: 'Home' | 'Work' | 'Other';
  addressLine: string;
  landmark: string;
  areaId: number;
  areaName: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  isDefault: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderEstimate {
  itemsSubtotal: number;
  mrpSavings: number;
  discountAmount: number;
  couponCode: string | null;
  couponMessage: string | null;
  deliveryFee: number;
  platformFee: number;
  riderTip: number;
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
  subStatus?: string;
  deliveryMode?: DeliveryMode;
  deliverySlot?: string;
  deliveryInstructions?: string;
  riderTip?: number;
  couponCode?: string | null;
  discountAmount?: number;
  riderName: string;
  riderPhone: string;
  etaMins: number;
  riderProgress?: number;
  riderLat?: number | null;
  riderLng?: number | null;
  shopLat?: number | null;
  shopLng?: number | null;
  destLat?: number | null;
  destLng?: number | null;
  deliveryOtp?: string;
  autoProgress?: boolean;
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

export interface RiderInfo {
  id: number;
  name: string;
  phone: string;
  vehicleNumber: string;
  rating: number;
  areaId: number;
  areaName: string;
  status: 'AVAILABLE' | 'BUSY' | 'OFFLINE';
  currentLat: number;
  currentLng: number;
}

export interface InventoryAlert {
  id: number;
  name: string;
  unitLabel: string;
  stockQty: number;
  shopName: string;
  areaName: string;
}

export interface AdminInventoryItem {
  id: number;
  name: string;
  category: string;
  unitLabel: string;
  sellingPrice: number;
  mrp: number;
  stockQty: number;
  badge: string;
  isBestseller: number;
  shopId: number;
  shopName: string;
  areaId: number;
  areaName: string;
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
    isOpen?: number;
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
    subStatus?: string;
    deliveryMode?: DeliveryMode;
    deliverySlot?: string;
    riderName?: string;
    riderProgress?: number;
    etaMins?: number;
    source: string;
    itemsSubtotal: number;
    discountAmount?: number;
    deliveryFee: number;
    platformFee: number;
    riderTip?: number;
    totalAmount: number;
    shopPayout: number;
    commissionEarned: number;
    riderPayout: number;
    gatewayFee: number;
    netProfit: number;
    createdAt: string;
  }>;
  riders?: RiderInfo[];
  inventoryAlerts?: InventoryAlert[];
  simulatorRunning?: boolean;
  connectedClients?: {
    total: number;
    catalog: number;
    users: number;
    admins: number;
  };
}

export interface LiveToast {
  id: number;
  title: string;
  detail: string;
  tone: 'teal' | 'amber' | 'emerald' | 'rose';
}
