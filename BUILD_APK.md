# Building the Native Android APK & Enabling Real FCM Outside Notifications

The web workspace cannot compile Android binaries directly because Java/Android SDK/Gradle are not installed in the browser container. This project is pre-configured with **Capacitor** and **real Firebase Cloud Messaging (FCM)** so you can generate a real installable `.apk`.

## 1. Enable Real Native FCM (Outside Notifications)
1. Open [Firebase Console](https://console.firebase.google.com/) and select your project (`gen-lang-client-0225934871`).
2. Add an **Android app** with package name:
   ```
   com.ozaraexpress.app
   ```
3. Download **`google-services.json`**.
4. For **Web/Browser outside alerts**, go to **Project Settings → Cloud Messaging → Web Push certificates**, generate a key pair, and set:
   ```
   VITE_FIREBASE_VAPID_KEY="YOUR_PUBLIC_KEY"
   ```

## 2. Build the Real `.apk` Automatically via GitHub Actions (Recommended)
1. Sync/push this project to GitHub.
2. In your GitHub repo go to **Settings → Secrets and variables → Actions** and add:
   - `GOOGLE_SERVICES_JSON` → paste the contents of your downloaded `google-services.json`
   - `VITE_FIREBASE_VAPID_KEY` → (optional) your public Web Push VAPID key
3. Open the **Actions** tab → **Build Ozara Express Android APK** → **Run workflow**.
4. When finished, download **`ozara-express-debug-apk`** (`app-debug.apk`) and install it on any Android phone!

## 3. Or Build Locally with Android Studio
```bash
npm install
npm install --no-save @capacitor/cli @capacitor/android
npm run build
npx cap add android
# Copy google-services.json into android/app/google-services.json
npx cap sync android
npx cap open android
```
Then in Android Studio click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## 4. Sending Real Outside Push Notifications
Every user who enables alerts saves their real device FCM token to Firestore collection **`fcm_tokens`** (`userId`, `token`, `platform: 'android' | 'web'`, `enabled: true`).
You can send notifications targeting those tokens using:
- **Firebase Console → Messaging** (quick test or broadcast campaign), or
- A **Firebase Cloud Function** triggered when a new document is added to `orders`, `rides`, `chats`, `notifications`, or when an admin approves a rider in `riders`.
