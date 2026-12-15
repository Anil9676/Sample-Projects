import { CommonModule } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { StorefrontService } from '../../core/services/storefront.service';

@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (store.authModalOpen()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
        <div class="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
          <!-- Header -->
          <div class="flex items-center justify-between bg-teal-700 px-5 py-4 text-white">
            <div>
              <h2 class="text-base font-bold">
                {{ tab() === 'login' ? 'Sign In to QuickCart' : 'Create Your Account' }}
              </h2>
              <p class="text-xs text-teal-100">
                Secured with bcrypt, JWT rotation & 6-digit OTP verification
              </p>
            </div>
            <button
              type="button"
              (click)="store.closeAuth()"
              class="rounded-lg p-1.5 text-teal-100 hover:bg-teal-600 hover:text-white"
              aria-label="Close login modal"
            >
              ✕
            </button>
          </div>

          <!-- Tabs -->
          <div class="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-xs font-semibold">
            <button
              type="button"
              (click)="switchTab('login')"
              class="py-3 transition"
              [class.bg-white]="tab() === 'login'"
              [class.text-teal-700]="tab() === 'login'"
              [class.border-b-2]="tab() === 'login'"
              [class.border-teal-700]="tab() === 'login'"
              [class.text-slate-500]="tab() !== 'login'"
            >
              Login (Mobile / Email)
            </button>
            <button
              type="button"
              (click)="switchTab('register')"
              class="py-3 transition"
              [class.bg-white]="tab() === 'register'"
              [class.text-teal-700]="tab() === 'register'"
              [class.border-b-2]="tab() === 'register'"
              [class.border-teal-700]="tab() === 'register'"
              [class.text-slate-500]="tab() !== 'register'"
            >
              New Registration
            </button>
          </div>

          <div class="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
            @if (errorMsg()) {
              <div class="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 border border-rose-200">
                {{ errorMsg() }}
              </div>
            }
            @if (infoMsg()) {
              <div class="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 border border-emerald-200">
                {{ infoMsg() }}
                @if (devOtpHint()) {
                  <span class="mt-1 block font-mono text-sm font-bold text-teal-900">
                    Demo OTP Code: {{ devOtpHint() }}
                  </span>
                }
              </div>
            }

            @if (tab() === 'login') {
              <!-- Password vs OTP Toggle -->
              <div class="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  (click)="loginMode.set('password')"
                  class="flex-1 rounded-lg py-1.5 transition"
                  [class.bg-white]="loginMode() === 'password'"
                  [class.text-slate-900]="loginMode() === 'password'"
                  [class.shadow-sm]="loginMode() === 'password'"
                  [class.text-slate-500]="loginMode() !== 'password'"
                >
                  Password Login
                </button>
                <button
                  type="button"
                  (click)="loginMode.set('otp')"
                  class="flex-1 rounded-lg py-1.5 transition"
                  [class.bg-white]="loginMode() === 'otp'"
                  [class.text-slate-900]="loginMode() === 'otp'"
                  [class.shadow-sm]="loginMode() === 'otp'"
                  [class.text-slate-500]="loginMode() !== 'otp'"
                >
                  OTP Login (Mobile / Email)
                </button>
              </div>

              <div class="space-y-3">
                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">
                    Mobile Number or Email ID
                  </label>
                  <input
                    type="text"
                    [(ngModel)]="loginIdentifier"
                    placeholder="e.g. 9876543210 or customer@quickcart.app"
                    class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>

                @if (loginMode() === 'password') {
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Password</label>
                    <input
                      type="password"
                      [(ngModel)]="loginPassword"
                      placeholder="Enter your password"
                      class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>
                  <button
                    type="button"
                    [disabled]="busy()"
                    (click)="submitPasswordLogin()"
                    class="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition"
                  >
                    {{ busy() ? 'Signing in...' : 'Sign In Securely' }}
                  </button>
                } @else {
                  <div class="flex gap-2">
                    <input
                      type="text"
                      maxlength="6"
                      [(ngModel)]="loginOtp"
                      placeholder="Enter 6-digit OTP"
                      class="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono tracking-widest outline-none focus:border-teal-600"
                    />
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="sendOtp('LOGIN')"
                      class="rounded-xl border border-teal-700 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                    >
                      Send OTP
                    </button>
                  </div>
                  <button
                    type="button"
                    [disabled]="busy()"
                    (click)="submitOtpLogin()"
                    class="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition"
                  >
                    {{ busy() ? 'Verifying OTP...' : 'Verify OTP & Sign In' }}
                  </button>
                }

                <!-- Quick Demo Account Shortcuts -->
                <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p class="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    One-Click Demo Logins
                  </p>
                  <div class="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      (click)="quickDemoLogin('customer@quickcart.app', 'User@1234')"
                      class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs hover:border-teal-600"
                    >
                      <span class="block font-bold text-slate-800">Customer Account</span>
                      <span class="text-[11px] text-slate-500">9876543210</span>
                    </button>
                    <button
                      type="button"
                      (click)="quickDemoLogin('admin@quickcart.app', 'Admin@1234')"
                      class="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-left text-xs hover:border-teal-600"
                    >
                      <span class="block font-bold text-teal-900">Owner / Profit Admin</span>
                      <span class="text-[11px] text-teal-700">9999988888</span>
                    </button>
                  </div>
                </div>
              </div>
            } @else {
              <!-- Registration Form -->
              <div class="space-y-3">
                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    [(ngModel)]="regName"
                    placeholder="e.g. Kiran Kumar"
                    class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      maxlength="13"
                      [(ngModel)]="regMobile"
                      placeholder="10-digit mobile"
                      class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">
                      Email ID
                    </label>
                    <input
                      type="email"
                      [(ngModel)]="regEmail"
                      placeholder="name@example.com"
                      class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>
                </div>
                <p class="text-[11px] text-slate-500">
                  Provide your Mobile Number, Email ID, or both.
                </p>

                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Default Area</label>
                    <select
                      [(ngModel)]="regAreaId"
                      class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                    >
                      @for (area of store.areas(); track area.id) {
                        <option [ngValue]="area.id">{{ area.name }} ({{ area.pincode }})</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-semibold text-slate-700">Strong Password</label>
                    <input
                      type="password"
                      [(ngModel)]="regPassword"
                      placeholder="Min 8 chars, Aa1"
                      class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label class="mb-1 block text-xs font-semibold text-slate-700">
                    Delivery Address (House / Flat / Street)
                  </label>
                  <input
                    type="text"
                    [(ngModel)]="regAddress"
                    placeholder="Flat 204, Green Park Street"
                    class="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>

                <!-- Optional/Recommended OTP Verification -->
                <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold text-slate-700">OTP Verification</span>
                    <button
                      type="button"
                      [disabled]="busy()"
                      (click)="sendOtp('REGISTER')"
                      class="text-xs font-bold text-teal-700 hover:underline"
                    >
                      Get 6-Digit OTP
                    </button>
                  </div>
                  <input
                    type="text"
                    maxlength="6"
                    [(ngModel)]="regOtp"
                    placeholder="Enter 6-digit OTP to verify mobile/email"
                    class="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-mono tracking-widest outline-none focus:border-teal-600"
                  />
                </div>

                <button
                  type="button"
                  [disabled]="busy()"
                  (click)="submitRegister()"
                  class="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition"
                >
                  {{ busy() ? 'Creating Account...' : 'Create Verified Account' }}
                </button>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class AuthModalComponent {
  readonly store = inject(StorefrontService);
  private readonly auth = inject(AuthService);

  readonly tab = signal<'login' | 'register'>('login');
  readonly loginMode = signal<'password' | 'otp'>('password');
  readonly busy = signal(false);
  readonly errorMsg = signal('');
  readonly infoMsg = signal('');
  readonly devOtpHint = signal('');

  loginIdentifier = '';
  loginPassword = '';
  loginOtp = '';

  regName = '';
  regMobile = '';
  regEmail = '';
  regPassword = '';
  regAreaId = 1;
  regAddress = '';
  regOtp = '';

  constructor() {
    effect(
      () => {
        if (this.store.authModalOpen()) {
          this.tab.set(this.store.authModalMode());
          this.errorMsg.set('');
          this.infoMsg.set('');
          if (this.store.selectedArea()) {
            this.regAreaId = this.store.selectedArea()!.id;
          }
        }
      },
      { allowSignalWrites: true }
    );
  }

  switchTab(next: 'login' | 'register'): void {
    this.tab.set(next);
    this.errorMsg.set('');
    this.infoMsg.set('');
    this.devOtpHint.set('');
    if (next === 'register' && this.store.selectedArea()) {
      this.regAreaId = this.store.selectedArea()!.id;
    }
  }

  sendOtp(purpose: 'LOGIN' | 'REGISTER'): void {
    const identifier =
      purpose === 'LOGIN' ? this.loginIdentifier.trim() : (this.regMobile || this.regEmail).trim();
    if (!identifier) {
      this.errorMsg.set('Enter your mobile number or email ID first.');
      return;
    }
    this.busy.set(true);
    this.errorMsg.set('');
    this.auth.requestOtp(identifier, purpose).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.infoMsg.set(res.message);
        this.devOtpHint.set(res.devOtpHint ?? '');
        if (res.devOtpHint && purpose === 'REGISTER') {
          this.regOtp = res.devOtpHint;
        } else if (res.devOtpHint && purpose === 'LOGIN') {
          this.loginOtp = res.devOtpHint;
        }
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMsg.set(err?.error?.error || 'Could not send OTP.');
      },
    });
  }

  submitPasswordLogin(): void {
    if (!this.loginIdentifier.trim() || !this.loginPassword) {
      this.errorMsg.set('Enter both your mobile/email and password.');
      return;
    }
    this.busy.set(true);
    this.errorMsg.set('');
    this.auth.loginWithPassword(this.loginIdentifier.trim(), this.loginPassword).subscribe({
      next: () => {
        this.busy.set(false);
        this.store.closeAuth();
        this.store.onAuthenticated();
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMsg.set(err?.error?.error || 'Sign in failed.');
      },
    });
  }

  quickDemoLogin(identifier: string, password: string): void {
    this.loginIdentifier = identifier;
    this.loginPassword = password;
    this.loginMode.set('password');
    this.submitPasswordLogin();
  }

  submitOtpLogin(): void {
    if (!this.loginIdentifier.trim() || !/^\d{6}$/.test(this.loginOtp.trim())) {
      this.errorMsg.set('Enter your mobile/email and the 6-digit OTP.');
      return;
    }
    this.busy.set(true);
    this.errorMsg.set('');
    this.auth.loginWithOtp(this.loginIdentifier.trim(), this.loginOtp.trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.store.closeAuth();
        this.store.onAuthenticated();
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMsg.set(err?.error?.error || 'Invalid OTP.');
      },
    });
  }

  submitRegister(): void {
    if (!this.regName.trim() || (!this.regMobile.trim() && !this.regEmail.trim())) {
      this.errorMsg.set('Enter your full name and either mobile number or email ID.');
      return;
    }
    this.busy.set(true);
    this.errorMsg.set('');
    this.auth
      .register({
        fullName: this.regName.trim(),
        mobile: this.regMobile.trim() || undefined,
        email: this.regEmail.trim() || undefined,
        password: this.regPassword,
        defaultAreaId: this.regAreaId,
        defaultAddress: this.regAddress.trim(),
        otpCode: this.regOtp.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.store.closeAuth();
          this.store.onAuthenticated();
        },
        error: (err) => {
          this.busy.set(false);
          this.errorMsg.set(err?.error?.error || 'Registration failed.');
        },
      });
  }
}
