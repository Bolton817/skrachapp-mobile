# Skrach Art Mobile App (iOS & Android)

Cross-platform **Expo (React Native + Expo Router + TypeScript)** mobile app for **Skrach Art**, sharing the exact same backend, PostgreSQL database, Better Auth accounts, Cloudflare R2 media uploads, SkrachShop cart/orders, Creator Studio, and Operations Hub as the Next.js webapp (`../webapp`).

---

## 1. Local Development

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Set `EXPO_PUBLIC_API_URL` in `.env`:
   - **Production backend:** `https://app.skrachart.co.ke`
   - **Local Next.js backend on Android Emulator:** `http://10.0.2.2:3000`
   - **Local Next.js backend on Physical Phone (same Wi-Fi):** `http://<YOUR_PC_LAN_IP>:3000`
3. Start Expo:
   ```bash
   npm install
   npx expo start
   ```

---

## 2. Backend Prerequisites (in `../webapp`)

Before releasing the mobile app to testers or stores, deploy the Stage 1 updates in `../webapp`:
1. Run database migration so the `device_push_token` table exists:
   ```bash
   npx prisma migrate deploy
   ```
2. Configure environment variables in Vercel / hosting:
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (Google Sign-In)
   - `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`, `APPLE_APP_BUNDLE_IDENTIFIER=ke.co.skrachart.app` (required for iOS App Store when Google Sign-In is enabled)
   - `EXPO_PUSH_ACCESS_TOKEN` (optional, recommended for Expo Push API security)
   - Safaricom M-Pesa Daraja & Card provider credentials for live SkrachShop checkout

---

## 3. Building & Submitting to iOS App Store & Google Play (from Windows)

No Mac is required — **Expo Application Services (EAS)** builds signed iOS `.ipa` and Android `.aab`/`.apk` binaries in the cloud.

```bash
# 1. Install & log into EAS CLI
npm install -g eas-cli
eas login

# 2. Link EAS project (adds extra.eas.projectId into app.json for Push Notifications)
eas init

# 3. Build internal test APK (Android) & TestFlight preview (iOS)
eas build --platform android --profile preview
eas build --platform ios --profile preview

# 4. Build store production binaries
eas build --platform all --profile production

# 5. Submit directly to App Store Connect & Google Play Console
eas submit --platform ios
eas submit --platform android
```

---

## 4. App Store & Google Play Review Checklist

- [x] **Single Sign-In + Apple Sign-In:** Email OTP, Google OAuth, and Sign in with Apple supported.
- [x] **In-App Account Deletion:** Available in `Settings → Delete Account` (`DELETE /api/v1/users/me`).
- [x] **Billing Policy Compliance:** Physical SkrachShop goods use M-Pesa Daraja & Card in-app; digital Membership screen syncs status cleanly without non-IAP external checkout links.
- [x] **Privacy & Terms Screens:** Accessible directly from Login, Sign Up, and Settings.
- [x] **Permissions Declarations:** Camera, Photo Library, FaceID/Biometrics, and Push Notifications requested contextually.
