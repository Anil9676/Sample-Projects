import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import type { AppDatabase } from '../db/database.js';

export type UserRole = 'CUSTOMER' | 'ADMIN';

export interface AccessTokenPayload {
  sub: number;
  role: UserRole;
  name: string;
}

export interface NormalizedIdentifier {
  type: 'email' | 'mobile';
  value: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^\d{10}$/;

/**
 * Normalizes and validates either an email address or a 10-digit mobile number.
 */
export function normalizeIdentifier(raw: string): NormalizedIdentifier | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes('@')) {
    const email = trimmed.toLowerCase();
    return EMAIL_RE.test(email) ? { type: 'email', value: email } : null;
  }

  let digits = trimmed.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91') && digits.length === 13) {
    digits = digits.slice(3);
  } else if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }

  return MOBILE_RE.test(digits) ? { type: 'mobile', value: digits } : null;
}

export function isStrongPassword(password: string): boolean {
  if (password.length < 8 || password.length > 72) return false;
  return /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password);
}

export function hashSecret(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateRefreshTokenString(): string {
  return crypto.randomBytes(48).toString('hex');
}

export async function hashPassword(password: string): Promise<string> {
  const rounds = config.nodeEnv === 'test' ? 6 : 10;
  return bcrypt.hash(password, rounds);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, config.jwtAccessSecret, {
    expiresIn: config.accessTokenTtl,
    issuer: 'quickcart-api',
    audience: 'quickcart-client',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, config.jwtAccessSecret, {
    issuer: 'quickcart-api',
    audience: 'quickcart-client',
  });
  if (typeof decoded === 'string' || !decoded || typeof decoded.sub !== 'number') {
    throw new Error('Invalid token payload');
  }
  return {
    sub: decoded.sub,
    role: decoded.role as UserRole,
    name: String(decoded.name ?? ''),
  };
}

export function logAudit(
  db: AppDatabase,
  userId: number | null,
  action: string,
  ip: string | undefined,
  details: string
): void {
  db.run(
    'INSERT INTO audit_logs (user_id, action, ip, details) VALUES (?, ?, ?, ?)',
    [userId, action, ip ?? 'unknown', details]
  );
}
