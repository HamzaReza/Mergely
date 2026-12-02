# Firebase setup

Everything Mergely needs from Firebase and Google Cloud, in order. Until this is done the app runs in "disabled" mode: guests only, no cloud save or leaderboard, nothing crashes.

## 1. Project

1. Create a Firebase project (Console → Add project). Analytics is not needed.
2. Put its project id in `.firebaserc` (it says `mergely-app` now) and in `.env` as `EXPO_PUBLIC_FIREBASE_PROJECT_ID`.
3. Upgrade to the **Blaze** plan (Cloud Functions require it; Mergely's usage normally stays inside the free tier).

## 2. Android app

1. Project settings → Add app → Android. Package name: `com.mergely.fruit.app`.
2. Add **three SHA-1 fingerprints** (Project settings → Your apps → Android → Add fingerprint). Google sign-in fails with `DEVELOPER_ERROR` (code 10) without the right one:
   - **Debug keystore** (for `yarn android`): `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android`
   - **EAS upload key**: `eas credentials -p android` → the keystore's SHA-1.
   - **Play App Signing key**: Play Console → your app → Test and release → App integrity → App signing → "App signing key certificate" SHA-1. Without it, copies installed from Play can't sign in.
3. You do **not** need `google-services.json`: Mergely uses the Firebase JS SDK, configured from environment variables.

## 3. Web app and config values

1. Project settings → Add app → Web (name it "Mergely config"). Copy the config into `.env`:
   `EXPO_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID`.
2. For EAS builds, add the same values as EAS environment variables (`eas env:create`) or to the build profile's `env`.

## 4. Google sign-in

1. Authentication → Sign-in method → enable **Google**. Set the support email.
2. Copy the **Web client ID** (Authentication → Google → Web SDK configuration) into `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. It must be the *Web* client of the same project.
3. Google Cloud console → APIs & Services → OAuth consent screen: add a **support email**, then either publish it ("In production") or add your testers as test users.
4. Authentication → Settings → Authorized domains must include `<project>.firebaseapp.com` and `<project>.web.app`.

## 5. Firestore

1. Firestore Database → Create database (production mode, a region near your players).
2. Rules and indexes are deployed from this repo (step 8). **Deploy rule changes before shipping a client that writes new fields.**

## 6. Cloud Functions

1. Node 22 runtime (set in `firebase.json`).
2. Secret for the RevenueCat webhook (never in `functions/.env`):
   `firebase functions:secrets:set REVENUECAT_WEBHOOK_SECRET` — use a long random string; the same value goes into RevenueCat's webhook "Authorization header value".
3. On the very first deploy, "Failed to list functions" means the APIs were only just enabled: wait a minute and deploy again.
4. Set an Artifact Registry cleanup policy so old function images don't cost money:
   `firebase functions:artifacts:setpolicy`
5. "Unknown trigger" next to `revenuecatWebhook` in the console is only a display quirk.

## 7. Hosting

`public/` is built from `hosting/` by `scripts/build-hosting.mjs` (runs as the Hosting predeploy). It needs `EXPO_PUBLIC_SUPPORT_EMAIL` and `ADMOB_PUBLISHER_ID` (`pub-…`) in `.env`, and refuses to deploy placeholders. The pages: `/` , `/privacy`, `/terms`, `/delete-account`, `404`, `app-ads.txt`.

Put the Hosting URL (`https://<project>.web.app`) in `.env`: `EXPO_PUBLIC_PRIVACY_URL=https://<project>.web.app/privacy`, `EXPO_PUBLIC_TERMS_URL=https://<project>.web.app/terms`, and use `https://<project>.web.app` as the Play listing's **Website** (it must match exactly for `app-ads.txt`).

## 8. Deploy order

```bash
firebase deploy --only firestore
```

```bash
firebase deploy --only functions
```

```bash
firebase deploy --only hosting
```

Rules first, then functions, then hosting.

## 9. Checks

- Rules tests on the emulator (needs JDK 21+ as `JAVA_HOME`): `yarn rules:test`
- Functions tests: `cd functions && yarn test`
- `USE_SERVER_FUNCTIONS` in `src/config/constants.ts`: `true` uses the leaderboard and server fulfilment; `false` keeps daily scores local and fulfils every purchase on the device.
