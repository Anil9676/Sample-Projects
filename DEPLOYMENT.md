# QuickCart Express — Separate Deployment Guide (Website + Play Store + App Store)

This workspace is cleanly split into **3 independently deployable projects**:

| Folder | Purpose | Deploy Target |
| :--- | :--- | :--- |
| `backend/` | Shared REST API, Auth/OTP Security, Profit Engine & SQLite DB | Render, Railway, Fly.io, AWS EC2, or Docker |
| `frontend/` | **Website** (Desktop 3-Column + Responsive Web + PWA) | Vercel, Netlify, Cloudflare Pages, or Nginx/Docker |
| `mobile-app/` | **Mobile App** (Angular + Capacitor 6 Native Shell) | **Google Play Store** (`.aab`) & **Apple App Store** (`.ipa`) |

---

## Step 1: Deploy the Shared Backend API (`backend/`)

1. Host `backend/` on any Node 20+ host (Render / Railway / VPS / Docker) with a persistent disk mounted at `/app/data` for SQLite.
2. Copy `backend/.env.production.example` to your server environment variables and set strong random secrets:
   - `NODE_ENV=production`
   - `JWT_ACCESS_SECRET` (64+ random hex chars)
   - `JWT_REFRESH_SECRET` (different 64+ random hex chars)
   - `ALLOWED_ORIGINS=https://your-web-domain.com,https://www.your-web-domain.com,https://localhost,capacitor://localhost`
     - `https://localhost` is used by the **Android Play Store app**
     - `capacitor://localhost` is used by the **iOS App Store app**
   - `DB_PATH=/app/data/quickcart.sqlite`
3. Start command: `npm run build && npm start` (or build with `backend/Dockerfile`).
4. Verify your live API URL, e.g. `https://api.your-domain.com/api/health`.

---

## Step 2: Deploy the Website Separately (`frontend/`)

1. Update the API target in either:
   - `frontend/src/environments/environment.prod.ts` (`apiBaseUrl: 'https://api.your-domain.com'`) — **or**
   - `frontend/vercel.json` / `frontend/netlify.toml` / `frontend/nginx.conf` if proxying `/api/*` directly to your backend.
2. Build & deploy `frontend/`:
   ```powershell
   cd frontend
   npm ci
   npm run build
   ```
   - **Vercel**: Connect `frontend/` root directory -> uses `frontend/vercel.json` (`dist/frontend/browser`).
   - **Netlify**: Connect `frontend/` root directory -> uses `frontend/netlify.toml`.
   - **GitHub Pages (`.github/workflows/deploy-github-pages.yml`)**: Automatically builds `frontend/` on push to `main` and publishes to `https://anil9676.github.io/Sample-Projects/`. In GitHub Repo **Settings → Pages → Source**, select **GitHub Actions**.
   - **Docker / VPS**: Build with `frontend/Dockerfile` + `frontend/nginx.conf`.

---

## Step 2B: Deploy Full-Stack Website + Backend to Azure Portal (App Service)

Because `backend/src/app.ts` automatically serves `frontend/dist/frontend/browser`, you can host **both** the Angular Website and the Express + SQLite API in one **Azure App Service (Node 20 LTS)**:

1. In **Azure Portal** (`https://portal.azure.com`), create a **Web App**:
   - **Runtime stack**: `Node 20 LTS`
   - **OS**: `Linux`
   - **App Settings** (Environment Variables):
     - `NODE_ENV=production`
     - `JWT_ACCESS_SECRET=<random-64-char-secret>`
     - `JWT_REFRESH_SECRET=<random-64-char-secret>`
     - `DB_PATH=/home/data/quickcart.sqlite` (persists across restarts on Azure Linux `/home`)
2. Choose either GitHub deployment option:
   - **Option A (Azure Portal Deployment Center)**: In your Web App → **Deployment Center → Source: GitHub** → pick **`Anil9676/Sample-Projects`** (`main` branch).
   - **Option B (Pre-built CI Workflow)**: Download the **Publish Profile** in Azure Portal → add it as GitHub Secret `AZURE_WEBAPP_PUBLISH_PROFILE` (and optional variable `AZURE_WEBAPP_NAME`), and `.github/workflows/deploy-azure-webapp.yml` deploys both backend and website on every push to `main`.

---

## Step 3: Deploy the Mobile App Separately (`mobile-app/`)

### Before Building Android or iOS
1. Open `mobile-app/src/environments/environment.prod.ts` and set your live HTTPS backend URL:
   ```ts
   export const environment = {
     production: true,
     apiBaseUrl: 'https://api.your-domain.com',
   };
   ```
2. Update `appId` (unique reverse-domain ID like `com.yourcompany.quickcart`) and `appName` in `mobile-app/capacitor.config.ts`.
3. Build and sync web assets into the native projects:
   ```powershell
   cd mobile-app
   npm run build
   npx cap sync
   ```

### A. Publish to Google Play Store (Android `.aab`)
> Requires **Android Studio + JDK 17** on Windows/macOS/Linux.

1. Open the generated Android project in Android Studio:
   ```powershell
   cd mobile-app
   npx cap open android
   ```
2. In Android Studio:
   - Set app icons (`Image Asset` or replace `android/app/src/main/res/mipmap-*`) and check `versionCode` / `versionName` in `android/app/build.gradle`.
   - Go to **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.
   - Create/select your upload keystore (`.jks`) and keep it backed up safely!
3. Upload the generated `.aab` file to **Google Play Console** (`Production` or `Internal Testing`), complete Store Listing, Data Safety, and Privacy Policy, and submit for review.

### B. Publish to Apple App Store (iOS `.ipa`)
> Requires **macOS with Xcode** (or a cloud macOS CI service like Codemagic / Ionic Appflow / GitHub Actions `macos-latest`) and an **Apple Developer Program** account.

1. On a Mac, open the generated iOS workspace in Xcode:
   ```bash
   cd mobile-app
   npx cap sync ios
   npx cap open ios
   ```
2. In Xcode:
   - Select the **App** target → **Signing & Capabilities** → choose your Apple Developer Team and verify Bundle Identifier matches `capacitor.config.ts`.
   - Add app icons in `App/Assets.xcassets/AppIcon.appiconset` and set **Version** / **Build**.
   - Select **Any iOS Device (arm64)** → **Product → Archive** → **Distribute App → App Store Connect**.
3. Open **App Store Connect**, complete screenshots, App Privacy, and review info, and submit for App Store review.
