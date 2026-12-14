# QuickCart Express — Angular Door Delivery Platform (Web + Mobile PWA + Backend)

Full-stack hyperlocal door-delivery website and mobile-ready PWA built with **Angular 17** (Option 2: 3-Column QuickCart Express UI), **Tailwind CSS**, **Node.js + Express + TypeScript**, and **SQLite (`sql.js`)**.

---

## Core Features Implemented

1. **Option 2 Hyperlocal UI (Desktop + Mobile App Experience)**:
   - **Desktop**: 3-column workspace (Left photo-category rail, Center searchable catalog & filter chips, Right persistent Cart + Checkout + Live Delivery Tracker).
   - **Mobile App UI & PWA**: Automatic responsive mobile app shell with native bottom navigation (`Home`, `Shops`, `Call Order`, `Track`, `Cart`), desktop **"Mobile App" preview toggle**, `manifest.webmanifest`, `@angular/service-worker`, and `capacitor.config.ts` for native Android/iOS packaging.
2. **Smart Search (Area + Shop Name + Item Name)**:
   - Top **Area / Locality selector** (`Indiranagar 560038`, `Madhapur 500081`, `Kukatpally 500072`, `Koramangala 560034`, `Jubilee Hills 500033`) filters serviceable local shops and inventory.
   - Unified search bar with scope selector (`All | Items | Shops`) + filter chips (`Under ₹50`, `COD Eligible`, `Organic`, `Shop filter`, `Sort`).
3. **Payment & Cash on Delivery (COD)**:
   - Choose **Cash on Delivery (COD)** or **UPI / Card / NetBanking** directly in checkout.
   - All order totals, fees, and stock deductions are computed server-side inside atomic SQLite transactions.
4. **Live Order Tracking**:
   - Interactive neighborhood route map with live rider pin (`Shop` → `Rider` → `Home`), rider details + tap-to-call, 4-step status progress (`Placed` → `Packed` → `On the Way` → `Delivered`), and demo step progression.
5. **Call & Order**:
   - Direct phone helpline (`tel:+919876501234`) plus **"Request Instant 2-Min Callback"** modal.
   - Operators/Admins can convert incoming `CALL-XXX` tickets directly into live tracked orders in `/admin`.
6. **How You Earn Profit (Owner Profit & Operations Dashboard at `/admin`)**:
   - **Net Profit Per Order** = `Shop Commission (12%–17%) + Platform Fee (₹5) + Delivery Fee (₹20 if < ₹199) − Rider Payout (₹15) − Online Payment Gateway Fee (1.8% for UPI/Card, 0% for COD)`.
   - Real-time profit ledger per order, shop-wise commission breakdown, editable shop commission %, and live order status controller.
7. **Full Security & Authentication**:
   - Login & Registration with **Mobile Number (10 digits)** OR **Email ID**.
   - **Password** auth (`bcryptjs` hashing + strong password enforcement + 5-attempt account lockout) AND **6-Digit OTP Verification** (SHA-256 hashed OTP with 5-minute TTL and max 5 attempts).
   - Short-lived JWT Access Tokens (`15m`) + `HttpOnly` Refresh Token rotation with reuse-detection revocation, `helmet` security headers, strict CORS allowlist, `express-rate-limit`, `zod` input validation, parameterized SQL queries, and Role-Based Access Control (`CUSTOMER` / `ADMIN`).

---

## Demo Accounts (Seeded Automatically)

- **Customer Account**: `customer@quickcart.app` or mobile `9876543210` | Password: `User@1234`
- **Store Owner / Profit Admin**: `admin@quickcart.app` or mobile `9999988888` | Password: `Admin@1234`

---

## Running Locally

### 1. Start Backend API (`http://localhost:4000`)
```powershell
cd backend
npm install
npm run dev
```

### 2. Start Angular Frontend (`http://localhost:4200`)
```powershell
cd frontend
npm install
npm start
```

### 3. Run Backend Security & Profit Tests
```powershell
cd backend
npm test
```

### 4. Package as Android / iOS Mobile App (Optional via Capacitor)
```powershell
cd frontend
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
