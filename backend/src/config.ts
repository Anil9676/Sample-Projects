import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const devFallbackAccess = crypto.createHash('sha256').update('quickcart-dev-access-secret-v1').digest('hex');
const devFallbackRefresh = crypto.createHash('sha256').update('quickcart-dev-refresh-secret-v1').digest('hex');

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  dbPath: process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'quickcart.sqlite'),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || devFallbackAccess,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || devFallbackRefresh,
  accessTokenTtl: '15m',
  refreshTokenTtlDays: 7,
  otpTtlMinutes: 5,
  maxOtpAttempts: 5,
  maxFailedLogins: 5,
  lockMinutes: 15,
  allowedOrigins: (
    process.env.ALLOWED_ORIGINS ||
    'http://localhost:4200,http://127.0.0.1:4200,http://localhost:4201,http://127.0.0.1:4201,http://localhost:4000,capacitor://localhost,https://localhost,http://localhost'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  economics: {
    deliveryFeeFlat: 20,
    freeDeliveryThreshold: 199,
    riderPayoutPerOrder: 15,
    platformFee: 5,
    onlineGatewayFeeRate: 0.018, // 1.8% gateway fee for UPI / Card; 0% for COD
  },
  realtime: {
    autoSimulateOrders:
      process.env.AUTO_SIMULATE_ORDERS !== 'false' && (process.env.NODE_ENV || 'development') !== 'test',
    tickIntervalMs: Number(process.env.REALTIME_TICK_MS || 2500),
  },
  integrations: {
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
    stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  },
} as const;
