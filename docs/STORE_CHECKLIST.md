# Store checklist (Google Play, RevenueCat, AdMob)

## Google Play Console

- **App**: package `com.mergely.fruit.app` (permanent once published), title `Mergely: Fruit Merge Puzzle`.
- **Listings**: `store-listing/` has 14 files. Play has no plain `es`: use `es-419` and `es-ES`. The texts are machine-drafted; have a native speaker review them.
- **Graphics**: `yarn gen:assets` writes `assets/store/feature-graphic.png` (1024×500, opaque 24-bit RGB: Play rejects an alpha channel) and the 512×512 icon. Screenshots: all from one device size, no status bar, dialogs centred (see `docs/DEVICE_NOTES.md`).
- **Website**: `https://<project>.web.app` exactly (it serves `app-ads.txt`).
- **Privacy policy URL**: `https://<project>.web.app/privacy`.
- **Account deletion URL** (Data safety → Data deletion): `https://<project>.web.app/delete-account`. In-app: Settings → Account → Delete account and data.
- **Content rating**: questionnaire → no violence, no user-generated content shared with others (the leaderboard shows first name + last initial only), in-app purchases yes, ads yes.
- **Ads declaration**: contains ads → Yes.
- **Target audience**: 13+ (not designed for children; ads are rated PG).
- **Data safety** (see `docs/PRIVACY_POLICY.md`):
  - Collected: email address and user ID (account, optional), name (first name + initial, leaderboard), app activity (game progress, scores), purchase history, device or other IDs (advertising ID, AdMob), approximate location: country from the device locale (leaderboard flag).
  - Encrypted in transit: yes. Users can request deletion: yes. Shared: advertising ID with AdMob; purchases with RevenueCat/Google.
- **In-app products** (Monetize → Products):
  - One-time products, each with purchase option id **`buy`**: `coins_500`, `coins_1500`, `coins_4000`, `remove_ads`, `starter_pack`.
  - Subscriptions: `vip_weekly`, `vip_monthly` (each with a base plan).
- **Release**: `yarn release` builds the AAB locally and submits it; promote it to the internal/closed testing track.

## RevenueCat

- Project → Android app with the package name; **Google Play service account** JSON uploaded. The service account needs **Pub/Sub Admin** (Pub/Sub Editor isn't enough) for real-time developer notifications.
- Products: import the 7 store products. RevenueCat's `baseProductId` drops everything after `:`, which `shared/products.ts` expects.
- Product types are set **in RevenueCat**: `coins_*` **consumable**; `remove_ads`, `starter_pack` **non-consumable**; `vip_*` subscriptions.
- Entitlements: `no_ads` ← `remove_ads`; `vip` ← `vip_weekly`, `vip_monthly`.
- Offering **`default`** (current) with a package per product.
- Webhook: URL `https://<region>-<project>.cloudfunctions.net/revenuecatWebhook`, Authorization header value = the `REVENUECAT_WEBHOOK_SECRET` secret.
- Public Android SDK key → `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.

## AdMob

- App (Android, linked to the Play listing) → app id into `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` (production env). Publisher id (`pub-…`) into `ADMOB_PUBLISHER_ID` for `app-ads.txt`.
- Ad units: one **Rewarded**, one **Interstitial** → `EXPO_PUBLIC_ADMOB_REWARDED_ANDROID`, `EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID`. No banners.
- Blocking controls → categories: block **Dating, Politics, Sexual content, Religion, Sexual & reproductive health, Social casino, Drugs & supplements, Get-rich-quick**.
- Privacy & messaging → GDPR message: **Consent**, **Manage options** and **Do not consent** turned on; keep the commonly used ad partners list.
- Preview builds use Google's test ids (`EXPO_PUBLIC_ADS_USE_TEST_IDS=true` with the sample app id); only production uses real units. A release without unit ids shows no ads.
