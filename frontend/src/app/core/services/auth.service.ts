import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { AuthResponse, OtpRequestResponse, User } from '../models/quickcart.models';
import { buildStaticAuthResponse, isStaticPagesHost } from './static-demo';

const STORAGE_KEY = 'quickcart_auth_v1';

interface StoredAuth {
  accessToken: string;
  refreshToken: string;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly userSig = signal<User | null>(null);
  private readonly accessTokenSig = signal<string | null>(null);
  private refreshTokenValue: string | null = null;

  readonly currentUser = this.userSig.asReadonly();
  readonly accessToken = this.accessTokenSig.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.userSig() && this.accessTokenSig()));
  readonly isAdmin = computed(() => this.userSig()?.role === 'ADMIN');

  constructor() {
    this.restoreSession();
  }

  private restoreSession(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredAuth;
      if (parsed?.accessToken && parsed?.user) {
        this.accessTokenSig.set(parsed.accessToken);
        this.refreshTokenValue = parsed.refreshToken || null;
        this.userSig.set(parsed.user);
      }
    } catch {
      this.clearSession();
    }
  }

  private saveSession(res: AuthResponse): void {
    this.accessTokenSig.set(res.accessToken);
    this.refreshTokenValue = res.refreshToken;
    this.userSig.set(res.user);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        user: res.user,
      })
    );
  }

  clearSession(): void {
    this.accessTokenSig.set(null);
    this.refreshTokenValue = null;
    this.userSig.set(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  private get useStaticDemo(): boolean {
    return isStaticPagesHost() && !environment.apiBaseUrl;
  }

  requestOtp(identifier: string, purpose: 'LOGIN' | 'REGISTER'): Observable<OtpRequestResponse> {
    if (this.useStaticDemo) {
      return of({
        message: '6-digit demo OTP generated.',
        identifierType: identifier.includes('@') ? 'email' : 'mobile',
        expiresInSeconds: 300,
        devOtpHint: '482910',
      });
    }
    return this.http.post<OtpRequestResponse>('/api/auth/request-otp', { identifier, purpose });
  }

  loginWithPassword(identifier: string, password: string): Observable<AuthResponse> {
    if (this.useStaticDemo) {
      return of(buildStaticAuthResponse(identifier)).pipe(tap((res) => this.saveSession(res)));
    }
    return this.http
      .post<AuthResponse>('/api/auth/login', { identifier, password }, { withCredentials: true })
      .pipe(tap((res) => this.saveSession(res)));
  }

  loginWithOtp(identifier: string, otpCode: string): Observable<AuthResponse> {
    if (this.useStaticDemo) {
      return of(buildStaticAuthResponse(identifier)).pipe(tap((res) => this.saveSession(res)));
    }
    return this.http
      .post<AuthResponse>('/api/auth/login-otp', { identifier, otpCode }, { withCredentials: true })
      .pipe(tap((res) => this.saveSession(res)));
  }

  register(payload: {
    fullName: string;
    email?: string;
    mobile?: string;
    password: string;
    defaultAreaId?: number;
    defaultAddress?: string;
    otpCode?: string;
  }): Observable<AuthResponse> {
    if (this.useStaticDemo) {
      const authRes = buildStaticAuthResponse(payload.email || payload.mobile || 'user');
      authRes.user.fullName = payload.fullName;
      return of(authRes).pipe(tap((res) => this.saveSession(res)));
    }
    return this.http
      .post<AuthResponse>('/api/auth/register', payload, { withCredentials: true })
      .pipe(tap((res) => this.saveSession(res)));
  }

  refreshSession(): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        '/api/auth/refresh',
        { refreshToken: this.refreshTokenValue },
        { withCredentials: true }
      )
      .pipe(tap((res) => this.saveSession(res)));
  }

  logout(): void {
    const token = this.refreshTokenValue;
    this.clearSession();
    this.http
      .post('/api/auth/logout', { refreshToken: token }, { withCredentials: true })
      .subscribe({ error: () => {} });
  }
}
