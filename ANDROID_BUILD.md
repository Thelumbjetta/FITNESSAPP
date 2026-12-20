# Android Packaging Guide — Stride & Still

Stride & Still is already configured as an installable **Progressive Web App (PWA)** with offline caching, maskable icons, and Android launcher shortcuts (`Workouts`, `Mood & Breathing`, `Sound Studio`, `Habits`).

Because Android SDK / Gradle / Java are not installed in this cloud environment, the final signed `.apk` or `.aab` binary must be built using one of the three options below.

---

## Option 1: Instant Install on Android (Fastest, No Computer Needed)

1. Open the app URL in **Chrome on Android**:
   `https://ais-pre-hsgdhkmdyrvlkp7ulckgv2-1040527800996.asia-southeast1.run.app`
2. Tap **Install app** (or Chrome menu **⋮** → **Add to Home screen** → **Install**).
3. Stride & Still launches full-screen as a standalone app with offline support and long-press shortcuts.

---

## Option 2: Build an APK / Play Store AAB with PWABuilder (Recommended)

1. Publish/share the app so it has a live HTTPS URL.
2. Go to [https://www.pwabuilder.com](https://www.pwabuilder.com) and enter your app URL.
3. Click **Package for stores** → **Android** → **Generate Package**.
4. Download the zip containing both the installable **`.apk`** (for direct Android installs) and **`.aab`** (for Google Play Store).
5. To hide the browser URL bar in a Trusted Web Activity (TWA), upload the provided `assetlinks.json` to `/.well-known/assetlinks.json` with your signing key's SHA-256 fingerprint.

---

## Option 3: Build Locally with Bubblewrap (TWA) or Capacitor

### A. Bubblewrap TWA (uses included `twa-manifest.json`)
Requires Node.js + Java 17 + Android SDK:

```bash
npm install -g @bubblewrap/cli
bubblewrap build
```

This generates `app-release-signed.apk` and `app-release-bundle.aab` from `twa-manifest.json`. Update `"host"` if you deploy to a custom domain.

### B. Capacitor Native Wrapper (uses included `capacitor.config.json`)
Requires Node.js + Android Studio:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

---

## Notes for Google Sign-In & Permissions

- **Firebase Auth**: Ensure your published domain is listed under **Firebase Console → Authentication → Settings → Authorized domains**. For native Capacitor builds, consider adding a native Google Sign-In plugin or using your hosted HTTPS URL in the WebView.
- **Location (Travel GPS)**: Works automatically in Chrome/TWA (`locationDelegation: true` is enabled in `twa-manifest.json`). For Capacitor, add `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` to `AndroidManifest.xml`.
- **Bluetooth (Smartwatch Sync)**: Web Bluetooth works in Android Chrome and TWA; for Capacitor, add the Android Bluetooth permissions or a BLE plugin.
