import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import type { AppDatabase } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import {
  generateOtpCode,
  generateRefreshTokenString,
  hashPassword,
  hashSecret,
  isStrongPassword,
  logAudit,
  normalizeIdentifier,
  signAccessToken,
  verifyPassword,
  type UserRole,
} from '../utils/security.js';

interface UserRow extends Record<string, unknown> {
  id: number;
  full_name: string;
  email: string | null;
  mobile: string | null;
  password_hash: string;
  role: UserRole;
  default_area_id: number | null;
  default_address: string;
  is_verified: number;
  failed_attempts: number;
  locked_until: string | null;
  created_at: string;
}

function sanitizeUser(user: UserRow) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    defaultAreaId: user.default_area_id,
    defaultAddress: user.default_address || '',
    isVerified: Boolean(user.is_verified),
  };
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function issueAuthSession(db: AppDatabase, res: Response, user: UserRow) {
  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role,
    name: user.full_name,
  });
  const refreshToken = generateRefreshTokenString();
  const refreshHash = hashSecret(refreshToken);
  const expiresAt = new Date(Date.now() + config.refreshTokenTtlDays * 86400_000).toISOString();

  db.run(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at, revoked) VALUES (?, ?, ?, 0)',
    [user.id, refreshHash, expiresAt]
  );

  res.cookie('qc_refresh_token', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    path: '/api/auth',
    maxAge: config.refreshTokenTtlDays * 86400_000,
  });

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
}

const requestOtpSchema = z.object({
  identifier: z.string().min(4).max(120),
  purpose: z.enum(['LOGIN', 'REGISTER']).default('LOGIN'),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().max(120).optional().or(z.literal('')),
  mobile: z.string().trim().max(20).optional().or(z.literal('')),
  password: z.string().min(8).max(72),
  defaultAreaId: z.number().int().positive().optional(),
  defaultAddress: z.string().trim().max(240).optional(),
  otpCode: z.string().trim().regex(/^\d{6}$/).optional(),
});

const loginPasswordSchema = z.object({
  identifier: z.string().min(4).max(120),
  password: z.string().min(1).max(72),
});

const loginOtpSchema = z.object({
  identifier: z.string().min(4).max(120),
  otpCode: z.string().trim().regex(/^\d{6}$/),
});

export function createAuthRouter(db: AppDatabase): Router {
  const router = Router();

  const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.nodeEnv === 'test' ? 200 : 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
  });

  router.post('/request-otp', authRateLimit, (req, res) => {
    const parsed = requestOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid email ID or 10-digit mobile number.' });
      return;
    }

    const norm = normalizeIdentifier(parsed.data.identifier);
    if (!norm) {
      res.status(400).json({ error: 'Invalid email address or 10-digit mobile number.' });
      return;
    }

    const existing = db.queryOne<UserRow>(
      norm.type === 'email'
        ? 'SELECT * FROM users WHERE email = ?'
        : 'SELECT * FROM users WHERE mobile = ?',
      [norm.value]
    );

    if (parsed.data.purpose === 'LOGIN' && !existing) {
      res.status(404).json({ error: 'No account found for this mobile/email. Please register first.' });
      return;
    }
    if (parsed.data.purpose === 'REGISTER' && existing) {
      res.status(409).json({ error: 'An account already exists with this mobile or email.' });
      return;
    }

    const otpCode = generateOtpCode();
    const codeHash = hashSecret(otpCode);
    const expiresAt = new Date(Date.now() + config.otpTtlMinutes * 60_000).toISOString();

    db.transaction(() => {
      db.run(
        'UPDATE otp_codes SET consumed = 1 WHERE identifier = ? AND purpose = ? AND consumed = 0',
        [norm.value, parsed.data.purpose],
        true
      );
      db.run(
        'INSERT INTO otp_codes (identifier, code_hash, purpose, expires_at) VALUES (?, ?, ?, ?)',
        [norm.value, codeHash, parsed.data.purpose, expiresAt],
        true
      );
      logAudit(db, existing?.id ?? null, 'OTP_SENT', req.ip, `${parsed.data.purpose}:${norm.type}`);
    });

    if (config.nodeEnv !== 'production') {
      console.log(`[QuickCart OTP] ${norm.value} (${parsed.data.purpose}) => ${otpCode}`);
    }

    res.json({
      message: `6-digit verification OTP sent to your ${norm.type === 'email' ? 'email ID' : 'mobile number'}.`,
      identifierType: norm.type,
      expiresInSeconds: config.otpTtlMinutes * 60,
      ...(config.nodeEnv !== 'production' ? { devOtpHint: otpCode } : {}),
    });
  });

  router.post('/register', authRateLimit, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid registration details.', details: parsed.error.flatten() });
      return;
    }

    const { fullName, email, mobile, password, defaultAreaId, defaultAddress, otpCode } = parsed.data;
    if (!email && !mobile) {
      res.status(400).json({ error: 'Provide either a mobile number or an email ID.' });
      return;
    }
    if (!isStrongPassword(password)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
      return;
    }

    let normalizedEmail: string | null = null;
    let normalizedMobile: string | null = null;

    if (email) {
      const norm = normalizeIdentifier(email);
      if (!norm || norm.type !== 'email') {
        res.status(400).json({ error: 'Invalid email address format.' });
        return;
      }
      normalizedEmail = norm.value;
    }

    if (mobile) {
      const norm = normalizeIdentifier(mobile);
      if (!norm || norm.type !== 'mobile') {
        res.status(400).json({ error: 'Invalid 10-digit mobile number.' });
        return;
      }
      normalizedMobile = norm.value;
    }

    const duplicate = db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE (email IS NOT NULL AND email = ?) OR (mobile IS NOT NULL AND mobile = ?)',
      [normalizedEmail, normalizedMobile]
    );
    if (duplicate) {
      res.status(409).json({ error: 'An account with this email or mobile number already exists.' });
      return;
    }

    let verified = 0;
    if (otpCode) {
      const targetIdentifiers = [normalizedMobile, normalizedEmail].filter(Boolean) as string[];
      const placeholders = targetIdentifiers.map(() => '?').join(', ');
      const otpRow = db.queryOne<{
        id: number;
        code_hash: string;
        expires_at: string;
        attempts: number;
      }>(
        `SELECT * FROM otp_codes
         WHERE identifier IN (${placeholders}) AND purpose = 'REGISTER' AND consumed = 0
         ORDER BY id DESC LIMIT 1`,
        targetIdentifiers
      );

      if (!otpRow || new Date(otpRow.expires_at).getTime() < Date.now()) {
        res.status(400).json({ error: 'Verification OTP expired or not requested.' });
        return;
      }
      if (otpRow.attempts >= config.maxOtpAttempts) {
        res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new OTP.' });
        return;
      }
      if (!safeTimingEqual(hashSecret(otpCode), otpRow.code_hash)) {
        db.run('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [otpRow.id]);
        res.status(400).json({ error: 'Incorrect 6-digit verification OTP.' });
        return;
      }
      db.run('UPDATE otp_codes SET consumed = 1 WHERE id = ?', [otpRow.id]);
      verified = 1;
    }

    const passwordHash = await hashPassword(password);
    const areaId = defaultAreaId ?? db.queryOne<{ id: number }>('SELECT id FROM areas ORDER BY id LIMIT 1')?.id ?? null;

    const inserted = db.run(
      `INSERT INTO users (full_name, email, mobile, password_hash, role, default_area_id, default_address, is_verified)
       VALUES (?, ?, ?, ?, 'CUSTOMER', ?, ?, ?)`,
      [fullName, normalizedEmail, normalizedMobile, passwordHash, areaId, defaultAddress ?? '', verified]
    );

    const newUser = db.queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [inserted.lastInsertRowid])!;
    logAudit(db, newUser.id, 'REGISTER', req.ip, `verified=${verified}`);

    res.status(201).json(issueAuthSession(db, res, newUser));
  });

  router.post('/login', authRateLimit, async (req, res) => {
    const parsed = loginPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide your email/mobile and password.' });
      return;
    }

    const norm = normalizeIdentifier(parsed.data.identifier);
    if (!norm) {
      res.status(400).json({ error: 'Enter a valid email ID or 10-digit mobile number.' });
      return;
    }

    const user = db.queryOne<UserRow>(
      norm.type === 'email'
        ? 'SELECT * FROM users WHERE email = ?'
        : 'SELECT * FROM users WHERE mobile = ?',
      [norm.value]
    );

    if (!user) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      res.status(423).json({
        error: 'Account temporarily locked due to repeated failed attempts. Try again later or use OTP login.',
      });
      return;
    }

    const valid = await verifyPassword(parsed.data.password, user.password_hash);
    if (!valid) {
      const nextFailures = user.failed_attempts + 1;
      const lockedUntil =
        nextFailures >= config.maxFailedLogins
          ? new Date(Date.now() + config.lockMinutes * 60_000).toISOString()
          : null;

      db.run('UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?', [
        nextFailures,
        lockedUntil,
        user.id,
      ]);
      logAudit(
        db,
        user.id,
        lockedUntil ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
        req.ip,
        `failures=${nextFailures}`
      );
      res.status(lockedUntil ? 423 : 401).json({
        error: lockedUntil
          ? 'Too many failed logins. Account locked for 15 minutes.'
          : 'Invalid credentials.',
      });
      return;
    }

    db.run('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);
    logAudit(db, user.id, 'LOGIN_SUCCESS', req.ip, 'password');

    res.json(issueAuthSession(db, res, user));
  });

  router.post('/login-otp', authRateLimit, (req, res) => {
    const parsed = loginOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid identifier and 6-digit OTP.' });
      return;
    }

    const norm = normalizeIdentifier(parsed.data.identifier);
    if (!norm) {
      res.status(400).json({ error: 'Enter a valid email ID or 10-digit mobile number.' });
      return;
    }

    const user = db.queryOne<UserRow>(
      norm.type === 'email'
        ? 'SELECT * FROM users WHERE email = ?'
        : 'SELECT * FROM users WHERE mobile = ?',
      [norm.value]
    );
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const otpRow = db.queryOne<{
      id: number;
      code_hash: string;
      expires_at: string;
      attempts: number;
    }>(
      `SELECT * FROM otp_codes
       WHERE identifier = ? AND purpose = 'LOGIN' AND consumed = 0
       ORDER BY id DESC LIMIT 1`,
      [norm.value]
    );

    if (!otpRow || new Date(otpRow.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'OTP expired or invalid. Request a new OTP.' });
      return;
    }
    if (otpRow.attempts >= config.maxOtpAttempts) {
      res.status(429).json({ error: 'Too many wrong OTP attempts. Request a new OTP.' });
      return;
    }
    if (!safeTimingEqual(hashSecret(parsed.data.otpCode), otpRow.code_hash)) {
      db.run('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [otpRow.id]);
      res.status(401).json({ error: 'Incorrect 6-digit OTP.' });
      return;
    }

    db.transaction(() => {
      db.run('UPDATE otp_codes SET consumed = 1 WHERE id = ?', [otpRow.id], true);
      db.run(
        'UPDATE users SET is_verified = 1, failed_attempts = 0, locked_until = NULL WHERE id = ?',
        [user.id],
        true
      );
      logAudit(db, user.id, 'LOGIN_SUCCESS', req.ip, 'otp');
    });

    const freshUser = db.queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [user.id])!;
    res.json(issueAuthSession(db, res, freshUser));
  });

  router.post('/refresh', (req, res) => {
    const token =
      (req.cookies?.qc_refresh_token as string | undefined) ||
      (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined);

    if (!token) {
      res.status(401).json({ error: 'Refresh token missing.' });
      return;
    }

    const tokenHash = hashSecret(token);
    const stored = db.queryOne<{
      id: number;
      user_id: number;
      expires_at: string;
      revoked: number;
    }>('SELECT * FROM refresh_tokens WHERE token_hash = ?', [tokenHash]);

    if (!stored) {
      res.status(401).json({ error: 'Invalid refresh token.' });
      return;
    }

    if (stored.revoked === 1) {
      // Reuse of a rotated token indicates possible theft -> revoke all user sessions
      db.run('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?', [stored.user_id]);
      res.status(401).json({ error: 'Session revoked for security. Please login again.' });
      return;
    }

    if (new Date(stored.expires_at).getTime() < Date.now()) {
      db.run('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?', [stored.id]);
      res.status(401).json({ error: 'Refresh session expired. Please login again.' });
      return;
    }

    const user = db.queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [stored.user_id]);
    if (!user) {
      res.status(401).json({ error: 'Account unavailable.' });
      return;
    }

    db.run('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?', [stored.id]);
    res.json(issueAuthSession(db, res, user));
  });

  router.post('/logout', (req, res) => {
    const token =
      (req.cookies?.qc_refresh_token as string | undefined) ||
      (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined);

    if (token) {
      db.run('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?', [hashSecret(token)]);
    }
    res.clearCookie('qc_refresh_token', { path: '/api/auth' });
    res.json({ message: 'Signed out cleanly.' });
  });

  router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = db.queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [req.user!.sub]);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  return router;
}
