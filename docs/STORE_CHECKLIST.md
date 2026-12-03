# Google Play store checklist

Everything needed to publish **Mergely: Fruit Merge Puzzle** on Google Play. Android only; there
is no iOS setup. Work top to bottom: several steps depend on earlier ones (Play products need an
uploaded build with the billing permission, RevenueCat needs the Play products, the Data safety
form needs the hosted pages).

The clickable version of this checklist, with copy buttons for every free-text field, is
[`docs/PLAY_CONSOLE_ANSWERS.html`](PLAY_CONSOLE_ANSWERS.html). Infrastructure (Firebase, AdMob
units, `.env`, Functions, EAS environment, RevenueCat, webhook, SHA-1s) is in
[`docs/mergely-setup-guide.html`](mergely-setup-guide.html); store listing texts and graphics are
in [`store-listing/`](../store-listing/) (see [`store-listing/README.md`](../store-listing/README.md)).
This file does not repeat them.

Every answer below was checked against the code at version 1.0.0 (file references in brackets).
Answers that are a business choice rather than a fact from the code are marked **Recommended**,
with the reason and the alternative.

Facts used throughout:

| Item                     | Value                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------- |
| Developer                | Infratek Systems (the Play developer account that also publishes Pourly)               |
| Support / privacy email  | `rezahamza5@gmail.com` (`EXPO_PUBLIC_SUPPORT_EMAIL`, used by the live Hosting pages)   |
| Package (application id) | `com.mergely.fruit.app` (**permanent** once the first build is uploaded)               |
| Store title              | `Mergely: Fruit Merge Puzzle` (27 characters)                                          |
| Firebase project         | `mergely-app`                                                                          |
| Website                  | `https://mergely-app.web.app` (serves `app-ads.txt`)                                   |
| Privacy policy URL       | `https://mergely-app.web.app/privacy` (source `docs/PRIVACY_POLICY.md`, page `hosting/privacy.html`) |
| Terms URL                | `https://mergely-app.web.app/terms` (source `docs/TERMS_OF_SERVICE.md`, page `hosting/terms.html`)   |
| Account deletion URL     | `https://mergely-app.web.app/delete-account`                                           |
| RevenueCat webhook       | `https://us-central1-mergely-app.cloudfunctions.net/revenuecatWebhook`                 |
| AdMob publisher id       | `pub-5557539671515869` (already in the live `app-ads.txt`)                             |

Before starting: Hosting is deployed, so the URLs above load (`/privacy`, `/terms`,
`/delete-account` and `/app-ads.txt` were live on 2026-12-03). After editing `hosting/*.html`,
redeploy with `firebase deploy --only hosting`.

## 1. Create the app

- [ ] Play Console → **Create app**: app name `Mergely: Fruit Merge Puzzle`, default language
      **English (United States) – en-US**, **Game**, **Free**, accept the Developer Program
      Policies and US export laws declarations.
- [ ] Store settings → App category: **Game → Puzzle**. Tags: **Puzzle**, **Casual**, **Offline**,
      **Single player** (the same tags as Pourly). Contact email `rezahamza5@gmail.com`; website
      `https://mergely-app.web.app` (exactly: AdMob looks for `app-ads.txt` at the root of this
      domain). Phone number: leave empty.
- [ ] The developer account has a **payments profile** (merchant account). Products cannot be
      created without it (already done for Pourly if this is the same account).
- [ ] Test and release → App integrity → **Play App Signing**: keep Google-managed signing (the
      default). Copy the **app signing key** SHA-1 (and SHA-256) into the Firebase Android app
      (setup guide step 9); Google sign-in fails on Play installs without it.

## 2. App content (Policy → App content)

In the order the Play Console lists the declarations.

### 2.1 Privacy policy

- [ ] URL: `https://mergely-app.web.app/privacy`.

### 2.2 App access

- [ ] **All functionality in my app is available without any access restrictions.**
      No login is needed: guests play everything, including the daily challenge. Google sign-in
      is optional (it adds cloud save and leaderboard submission) and uses the Google account
      picker, so there are no credentials to hand to reviewers. [`src/services/auth.ts`:
      guests are never blocked]
- [ ] If Play still asks for instructions (it does not when the first option is chosen), paste:
      ```
      No login is required. Every feature, including the daily challenge, works as a guest. "Sign in with Google" (Settings → Account) is optional: it only adds cloud save and submits daily scores to the leaderboard. Purchases use Google Play's own test accounts (license testing).
      ```

### 2.3 Ads

- [ ] **Yes, my app contains ads.** Google AdMob: rewarded ads (revive, double coins, double
      daily gift, free coins) and interstitials between Classic games. No banners. Ads start only
      when the player begins their 5th game. [`src/services/ads.ts`, `src/game/adScheduler.ts`]

### 2.4 Content rating (IARC questionnaire)

- [ ] Email `rezahamza5@gmail.com`; category **Game**. Answers:

| Question (IARC, Game category)                                            | Answer  | Why (checked in code)                                                                                                     |
| ------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| Violence (any, including cartoon or fantasy violence)                    | **No**  | Fruit merge into bigger fruit; the Hammer booster removes one fruit with a pop. No characters are hurt, no blood.         |
| Fear / horror                                                             | **No**  |                                                                                                                           |
| Sexuality, nudity, suggestive themes                                      | **No**  |                                                                                                                           |
| Language (profanity, crude humour)                                        | **No**  |                                                                                                                           |
| Controlled substances (drugs, alcohol, tobacco)                           | **No**  |                                                                                                                           |
| Gambling, simulated gambling, random paid items                           | **No**  | No loot boxes, wheels or random paid rewards; every pack has fixed contents (`shared/products.ts`).                        |
| Users can interact or exchange content (chat, voice, images)              | **No**  | No chat or user-generated content. The leaderboard shows a server-made name ("First L."), a country flag and a score only. |
| Shares the user's current physical location with other users              | **No**  | The flag comes from the device's language/region setting, not from location services; no location permission.            |
| Allows users to purchase digital goods                                    | **Yes** | Coins, Remove Ads, Starter Pack, VIP subscription.                                                                         |
| Unrestricted internet access (web browser, search engine)                 | **No**  |                                                                                                                           |
| Is the app primarily a news or educational product                        | **No**  |                                                                                                                           |

Expected result: **ESRB Everyone, PEGI 3, USK 0, IARC 3+** (and the matching ClassInd and
ACB ratings), with the interactive element **In-App Purchases**. Ads are not a rating
element. If any authority returns a higher rating, check that no answer above was changed.

### 2.5 Target audience and content

- [ ] Target age groups: **Ages 16–17** and **Ages 18 and over**. *Recommended.* Reason: the ad
      request config is for a non-child audience (`tagForChildDirectedTreatment: false`,
      `tagForUnderAgeOfConsent: false`, max ad content rating PG in `src/services/ads.ts`), and
      16 is the highest EEA age of digital consent, so a 16+ audience matches
      `tagForUnderAgeOfConsent: false` everywhere. Alternative: also tick **Ages 13–15** if you
      want teens in the declared audience; do it only after the app sets
      `tagForUnderAgeOfConsent` for EEA users under 16 (a code change). Never tick a group under
      13: that puts the app under the Families policy (see 2.12).
- [ ] If Play asks whether the store listing could **unintentionally appeal to children**:
      **Yes**. *Recommended.* Reason: the fruit have cartoon faces, which Google lists as an
      appeal-to-children signal ("youthful animation or young characters"); answering honestly
      lets Play review it instead of rejecting the listing later. The app stays "not designed for
      children". Alternative: **No**, only if the screenshots and feature graphic show no fruit
      faces. Either way keep the listing text free of child-directed wording.
- [ ] "Restrict minor access" (offered when only adult ages are selected): leave off.

### 2.6 Data safety

Overview questions:

- [ ] Does your app collect or share any of the required user data types? **Yes**
- [ ] Is all of the user data collected by your app encrypted in transit? **Yes** (HTTPS/TLS to
      Firebase, Cloud Functions, RevenueCat and AdMob; Google states AdMob data is sent over
      TLS)
- [ ] Which account creation methods does your app support? **OAuth** (Sign in with Google via
      Firebase Authentication; no username or password)
- [ ] Delete account URL: `https://mergely-app.web.app/delete-account` (explains the in-app
      steps and offers deletion by email for people who can't open the app)
- [ ] Do you provide a way for users to request that some or all of their data is deleted,
      without requiring them to delete their account? **No** (the only server-side deletion is
      the whole account: `deleteMyAccount` removes the leaderboard entries, `users/{uid}` with
      its grants and daily-submission counters, and the Auth user, `functions/src/account.ts`;
      guests hold no server data)

Data types. "Collected" = sent off the device. Service providers processing data on our behalf
(Firebase, RevenueCat) count as **collected, not shared**; AdMob is Google's own advertising
service and is declared **shared**, per Google's
[AdMob data disclosure](https://developers.google.com/admob/android/privacy/play-data-disclosure)
(Google Mobile Ads SDK 25.5.0 in this build).

| Data type (Play category)                                    | SDK / service, what exactly                                                                                                                                               | Collected | Shared | Optional?                                                                | Purposes                                                                     | Ephemeral |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------ | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | --------- |
| Personal info → **Name**                                     | Firebase Auth keeps the Google profile name; the leaderboard stores and publicly shows only "First L." (`displayNameFrom`, `functions/src/daily.ts`)                       | Yes       | No     | Optional (only when signing in)                                          | App functionality, Account management                                        | No        |
| Personal info → **Email address**                            | Firebase Auth; the cloud save doc also keeps the verified account email (`src/services/cloudSave.ts`)                                                                    | Yes       | No     | Optional (only when signing in)                                          | Account management                                                           | No        |
| Personal info → **User IDs**                                 | Firebase uid (Auth, Firestore, leaderboard entries); RevenueCat app user id (anonymous id on every install with a RevenueCat key, the Firebase uid once signed in)       | Yes       | No     | **Required** (RevenueCat assigns an anonymous id whenever the store starts) | App functionality, Account management, Fraud prevention, security and compliance | No        |
| Financial info → **Purchase history**                        | RevenueCat (Google Play Billing receipts, product ids, order ids); Firestore `users/{uid}/grants` for signed-in purchases                                               | Yes       | No     | Optional (only when buying)                                              | App functionality, Analytics, Fraud prevention, security and compliance      | No        |
| Location → **Approximate location**                          | AdMob derives it from the IP address; the leaderboard stores the 2-letter region code from the device's locale setting and shows it as a flag                            | Yes       | Yes    | Required (AdMob)                                                         | App functionality, Analytics, Advertising or marketing, Fraud prevention, security and compliance | No        |
| App activity → **App interactions**                          | AdMob: app launches, taps, ad views and clicks                                                                                                                          | Yes       | Yes    | Required                                                                 | Analytics, Advertising or marketing, Fraud prevention, security and compliance | No        |
| App activity → **Other actions**                             | Cloud save (best score, games played, coins, boosters, streaks, last 60 daily results, themes, delivered order ids); daily scores and replays sent to `submitDailyScore` | Yes       | No     | Optional (only when signed in)                                           | App functionality, Fraud prevention, security and compliance (replay verification) | No        |
| App info and performance → **Crash logs**                    | AdMob (ad SDK crash logs)                                                                                                                                                 | Yes       | Yes    | Required                                                                 | Analytics, Advertising or marketing, Fraud prevention, security and compliance | No        |
| App info and performance → **Diagnostics**                   | AdMob (app launch time, hang rate, energy use, ad performance)                                                                                                            | Yes       | Yes    | Required                                                                 | Analytics, Advertising or marketing, Fraud prevention, security and compliance | No        |
| Device or other IDs                                          | AdMob: advertising ID, app set ID. Mergely: a random per-install id written to purchase grants when a signed-in install claims one (`claimedBy`, `src/services/grants.ts`) | Yes       | Yes    | Required (AdMob)                                                         | App functionality, Analytics, Advertising or marketing, Fraud prevention, security and compliance | No        |

Notes on the calls made in the table:

- **Name: collected, not shared.** *Recommended.* The leaderboard shows "First L." publicly, but
  only after the player signs in and plays the scored daily, which the app explains ("Sign in to
  put your score on the leaderboard"); Play exempts user-initiated transfers the user reasonably
  expects. Alternative: mark Name as **shared** (purpose App functionality) if you prefer the
  strictest reading; it only adds "Personal info" to the listing's "shared" line.
- **Approximate location for the leaderboard flag.** *Recommended* to tick App functionality: a
  locale region is a setting, not a location, but it is shown publicly as a country. The row is
  required for AdMob anyway, so this adds a purpose, not a data type.
- **Daily replays** are processed in memory by the server (re-simulated, then discarded; only
  the verified score, best fruit tier, "First L." and region are stored). They don't need their
  own row: Other actions already covers them, and the row is not ephemeral because scores are
  stored.

Not collected: precise location, contacts, photos/videos, audio, files, calendar, messages, web
history, health and fitness, installed apps, search history, crash logs or diagnostics from our
own code (no Crashlytics, no Sentry; `logger.warn` writes to the device log only), analytics
(the analytics adapter is vendor-less and drops events in release builds,
[`src/services/analytics.ts`], DECISIONS #64). Reminders are local notifications: no push token
is requested and Firebase Cloud Messaging is never initialised (no `google-services.json`). The
in-app review dialog is Google Play's and sends nothing to us.

- [ ] Re-check the AdMob rows against Google's current
      [AdMob data disclosure](https://developers.google.com/admob/android/privacy/play-data-disclosure)
      and RevenueCat's data-safety guidance at submission time; SDK disclosures change.

### 2.7 Advertising ID

- [ ] **Yes**, the app uses an advertising ID. Purposes: **Advertising or marketing**,
      **Analytics**, **Fraud prevention, security and compliance** (AdMob). The release manifest
      contains `com.google.android.gms.permission.AD_ID` (from `play-services-ads`; see §3).

### 2.8 Government apps

- [ ] **No**, the app is not developed by or on behalf of a government.

### 2.9 Financial features

- [ ] **My app doesn't provide any financial features.** In-app purchases of game items are not
      financial features.

### 2.10 Health

- [ ] **My app does not have any health features.**

### 2.11 News apps

- [ ] **No**, the app is not a news app.

### 2.12 Families

- [ ] **Do not join the Families program** and do not target under-13 groups. *Recommended.*
      Reason: the Families policy requires Families self-certified ad SDK configuration,
      child-directed ad requests and no ads for unknown-age users, which conflicts with
      `tagForChildDirectedTreatment: false` and AdMob's personalised ads with UMP consent, and
      Google sign-in plus a public leaderboard name would collect children's personal data
      (COPPA). Alternative: opt in
      only after changing `src/services/ads.ts` to child-directed requests (G-rated, no
      personalised ads) and removing Google sign-in for children; not worth it for v1.

### 2.13 Other declarations (if shown)

- [ ] COVID-19 contact tracing / status: **No** (if the form still exists).
- [ ] Foreground service permissions: **not required**. The manifest has only the plain
      `FOREGROUND_SERVICE` permission from WorkManager, with no `FOREGROUND_SERVICE_*` type
      permission, so Play does not ask for a declaration.
- [ ] Exact alarms, full-screen intents, photo/video, location, SMS, call log, accessibility:
      **not used**, no declaration.

## 3. Permissions (what the release build asks for)

From `app.config.ts` and the plugins, verified in the merged manifest of the last local build
(`android/app/build/intermediates/merged_manifests/debug/…`, minus debug-only entries). Check the
release AAB in Play Console → App bundle explorer → Permissions after the first upload.

| Permission                                                                        | Comes from                                   | Runtime prompt                                                                    |
| --------------------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------- |
| `INTERNET`, `ACCESS_NETWORK_STATE`                                                | React Native, Firebase, AdMob, RevenueCat    | No                                                                                |
| `VIBRATE`                                                                         | expo-haptics                                 | No                                                                                |
| `POST_NOTIFICATIONS`                                                              | expo-notifications (Android 13+)             | **Yes**, only after the in-app "Remind me" soft prompt (3rd finished game, never at launch) |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`                                             | expo-notifications, WorkManager, AdMob       | No (reschedules local reminders after a reboot)                                   |
| `com.google.android.gms.permission.AD_ID`, `ACCESS_ADSERVICES_AD_ID`, `ACCESS_ADSERVICES_ATTRIBUTION`, `ACCESS_ADSERVICES_TOPICS` | play-services-ads (AdMob) | No |
| `com.android.vending.BILLING`                                                     | react-native-purchases (Play Billing)        | No                                                                                |
| `com.google.android.c2dm.permission.RECEIVE`                                      | firebase-messaging, pulled in by expo-notifications (unused: no push) | No                                                     |
| `FOREGROUND_SERVICE`                                                              | androidx.work (WorkManager)                  | No                                                                                |
| `BIND_GET_INSTALL_REFERRER_SERVICE`                                               | Play Install Referrer (AdMob / RevenueCat)   | No                                                                                |
| Launcher badge permissions (Samsung, HTC, Sony, Huawei, OPPO…)                    | expo-notifications (ShortcutBadger)          | No                                                                                |

**Blocked** in `android.blockedPermissions` (DECISIONS #68): `READ_EXTERNAL_STORAGE`,
`WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW`, `RECORD_AUDIO`. **Not present**:
`SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM` (reminders use inexact date triggers), any location,
camera, contacts or storage permission. Debug builds also show `ACCESS_LOCAL_NETWORK`,
`CHANGE_WIFI_MULTICAST_STATE` and `SYSTEM_ALERT_WINDOW` from the dev client; release builds don't.

## 4. In-app products and subscriptions (Monetize with Play → Products)

Upload a build with the billing permission first (§8: an internal-track AAB); Play enables
product creation only after it has seen `com.android.vending.BILLING`.

Prices are **Recommended**: they are the prices the app's development shop shows
(`MOCK_PRICES` in `src/services/iap.ts`), so screenshots and testing match the store. Set the
US price; Play converts it to local prices (review the converted prices for your top markets).
The live app always shows Play's localised price from RevenueCat, never a hard-coded one.
Alternative: Pourly's tiers (US$0.99 / 2.99 / 6.99 coins, US$2.99 weekly / US$7.99 monthly VIP)
if you want the sister apps priced alike; the app needs no change either way.

### 4.1 One-time products

Ids must match `shared/products.ts` **exactly**. Play limits: name ≤ 55 characters, description
≤ 200 characters.

| Product id     | Grants (`shared/products.ts`)                                     | RevenueCat type   | Price (Recommended) |
| -------------- | ----------------------------------------------------------------- | ----------------- | ------------------- |
| `coins_500`    | 500 coins                                                         | Consumable        | US$0.99             |
| `coins_1500`   | 1,500 coins                                                       | Consumable        | US$2.49             |
| `coins_4000`   | 4,000 coins                                                       | Consumable        | US$5.99             |
| `remove_ads`   | Entitlement `no_ads`: no interstitials                            | Non-consumable    | US$2.99             |
| `starter_pack` | 1,500 coins, 5 hammers, 5 shakes, 5 rerolls, Aurora theme         | Non-consumable    | US$1.99             |

Name and description to enter for each (the names match the in-app Shop):

`coins_500`

- Name: `500 Coins`
- Description: `500 coins for boosters, revives and new themes.`

`coins_1500`

- Name: `1,500 Coins`
- Description: `1,500 coins for boosters, revives and new themes.`

`coins_4000`

- Name: `4,000 Coins`
- Description: `4,000 coins for boosters, revives and new themes. The best value pack.`

`remove_ads`

- Name: `Remove Ads`
- Description: `No more ads between games, for good. Rewarded ads stay optional, so you can still watch one for a revive or bonus coins.`

`starter_pack`

- Name: `Starter Pack`
- Description: `A one-time bundle: 1,500 coins, 5 hammers, 5 shakes, 5 rerolls and the exclusive Aurora theme. Offered for 72 hours.`

- [ ] Create each product with the id, name, description and price above, and **activate** it.
      Play's one-time product has no consumable flag: consumption is set by the RevenueCat
      product type (§6).
- [ ] **Purchase option**: give each product one purchase option with id **`buy`**
      (`PLAY_PURCHASE_OPTION` in `shared/products.ts`; permanent once saved), type **Buy** (not
      Rent), the price above, **backwards compatible** on, and **active**. RevenueCat may report
      `coins_500:buy`; the app and the webhook keep only the part before `:`
      (`productFromStoreId`).
- [ ] Tax category / content: default ("Digital app sales"); not a "Streaming" or "Social" good.

### 4.2 Subscriptions

Play limits: name ≤ 55 characters, up to 4 benefits of ≤ 40 characters each, description ≤ 80
characters.

| Subscription id | Base plan id | Billing period | Renewal       | Price (Recommended) | Entitlement |
| --------------- | ------------ | -------------- | ------------- | ------------------- | ----------- |
| `vip_weekly`    | `weekly`     | 1 week         | Auto-renewing | US$1.99             | `vip`       |
| `vip_monthly`   | `monthly`    | 1 month        | Auto-renewing | US$5.99             | `vip`       |

`vip_weekly`

- Name: `VIP Weekly`
- Description: `All VIP perks, billed every week. Cancel anytime in Google Play.`

`vip_monthly`

- Name: `VIP Monthly`
- Description: `All VIP perks, billed every month. Better value than weekly.`

Benefits (same four for both; they match the Shop's VIP text and `src/config/economy.ts`):

1. `No ads between games`
2. `Double coins after every game`
3. `100 coins + 1 of each booster daily`
4. `Exclusive Gold theme`

- [ ] Create both subscriptions with the names, benefits and description above and one
      auto-renewing base plan each (ids `weekly` and `monthly`), and **activate** the base plans.
      No free trial or introductory offer: the app's copy promises none. If you add one, update
      the store listing and the terms.
- [ ] Grace period and account hold: keep Play's defaults; RevenueCat handles them.
- [ ] Resubscribe: allowed (default).

### 4.3 License testing

- [ ] Play Console (account level) → Setup → **License testing**: add the testers' Google
      accounts, response **RESPOND_NORMALLY**. Test purchases are free and subscriptions renew
      every few minutes (weekly = 5 min, monthly = 5 min). Add the same accounts to the internal
      testing track.

## 5. Monetization setup (Play side of RevenueCat)

The RevenueCat project, service account and webhook are in the setup guide (steps 7–8). Play
needs:

- [ ] Users and permissions → invite the RevenueCat **service account** email with *View app
      information*, *View financial data*, *Manage orders and subscriptions*.
- [ ] Monetize with Play → **Monetization setup → Real-time developer notifications**: paste the
      Pub/Sub topic shown in RevenueCat (the service account needs **Pub/Sub Admin**), then
      "Send test notification".

## 6. RevenueCat products (summary; details in the setup guide)

- [ ] Import all seven ids. Types: `coins_500`, `coins_1500`, `coins_4000` **Consumable**;
      `remove_ads`, `starter_pack` **Non-consumable** (otherwise Restore can't bring back the
      Aurora theme); `vip_weekly:weekly`, `vip_monthly:monthly` subscriptions.
- [ ] Entitlements `no_ads` ← `remove_ads`; `vip` ← both VIP subscriptions.
- [ ] Offering **`default`** marked Current, one package per product (the app matches by
      product id, not package id).
- [ ] Webhook `https://us-central1-mergely-app.cloudfunctions.net/revenuecatWebhook`,
      Authorization = the `REVENUECAT_WEBHOOK_SECRET` value; "Send test event" returns `200`.

## 7. AdMob (Play-relevant parts)

- [ ] AdMob → Apps → link the app to its **Play listing** once it is published (or add it as
      unlisted now and link later). App id → `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID`.
- [ ] **app-ads.txt**: `hosting/app-ads.txt` builds to
      `google.com, pub-5557539671515869, DIRECT, f08c47fec0942fa0` and is live at
      `https://mergely-app.web.app/app-ads.txt`. The Play **Website** field must be exactly
      `https://mergely-app.web.app`. AdMob verifies within about 24 h of the listing going live.
- [ ] Blocking controls: max ad content rating **PG** (the app also requests PG in code);
      sensitive categories blocked as in the setup guide.
- [ ] Privacy & messaging → **European regulations** (GDPR) message published (Consent, Manage
      options, Do not consent); optionally the **US state regulations** message. The app shows it
      through UMP from the 5th game and Settings → **Ad privacy options** reopens it.
- [ ] Never click your own production ads; test with `yarn preview` (Google's test units).

## 8. Build and submit with EAS

Production environment variables (EAS → Environment variables, `production`) are listed in the
setup guide step 5. They must **not** include `EXPO_PUBLIC_ADS_USE_TEST_IDS`.

```sh
yarn preview   # local release-type APK with test ads → dist/mergely-preview.apk (device checks)
yarn build     # local production AAB → dist/mergely.aab (versionCode auto-incremented remotely)
yarn submit    # eas submit -p android --profile production --path dist/mergely.aab
yarn release   # yarn build && yarn submit
```

- [ ] The **first** upload to a new app must be done by hand: Play Console → Test and release →
      Testing → **Internal testing** → Create release → upload `dist/mergely.aab`. Afterwards
      `yarn submit` / `yarn release` work.
- [ ] `eas submit` needs a Google service account JSON with release permissions (EAS →
      Credentials → Google Service Account, or `serviceAccountKeyPath`; never commit the key).
      `eas.json`'s `submit.production` has no track set, so EAS uploads to the **internal** track.
- [ ] `eas credentials` → copy the **upload key** SHA-1/SHA-256 into Firebase too.
- [ ] Before each store build: `yarn typecheck`, `yarn lint`, `yarn test`, the `functions/` tests
      and `yarn rules:test`, then `docs/MANUAL_TEST_CHECKLIST.md` on `yarn preview`.

## 9. Release tracks

Every release on every track asks for **Release notes**: paste the whole of
`store-listing/release-notes/<version>.txt` (all 14 languages, already in Play's `<lang>…</lang>`
format; 1.0.0 is ready).

- [ ] **Internal testing** (up to 100 testers, available within minutes): license testers; run
      `docs/MANUAL_TEST_CHECKLIST.md`, including test purchases, Restore, VIP, and Google sign-in
      from a Play-installed build (Play App Signing SHA-1).
- [ ] **Closed testing**: personal developer accounts created after 13 November 2023 must run a
      closed test with **at least 12 testers opted in continuously for the preceding 14 days**
      before they can apply for production access (Play Console Help, "App testing requirements
      for new personal developer accounts", checked 2026-12-03). Organisation accounts are
      exempt. If this account already published Pourly to production, the requirement is already
      met. Collect feedback and watch Android vitals during the 14 days.
- [ ] **Apply for production** (Dashboard → Apply for production): answer the questions about
      the closed test (how testers were recruited, feedback received, changes made).
- [ ] **Production**: countries (all where AdMob and Play Billing are available), staged rollout
      (for example 10% → 50% → 100%), then send for review.

## 10. Store listing (Grow users → Store presence → Main store listing)

- [ ] Texts: `store-listing/<locale>.md` (14 files; `es-419` and `es-ES` separate). Process,
      graphics and upload order: `store-listing/README.md`. Not repeated here.
- [ ] Translations: add every locale file as a Play translation.
- [ ] Graphics: 512 × 512 icon, 1024 × 500 feature graphic (no alpha), phone screenshots, as
      described in `store-listing/README.md`.

## 11. Pre-launch report

- [ ] After each upload to a testing track: Test and release → **Pre-launch report**. Check
      crashes, ANRs, accessibility warnings (touch target size, contrast, missing labels),
      security warnings and the screenshots from the Firebase Test Lab devices.
- [ ] The robo crawler can't sign in with Google or buy; that is expected. It plays as a guest
      and rarely reaches the 5th game, where consent and ads start; if it does, Google filters
      Test Lab ad traffic.

## 12. Go-live checklist

- [ ] Firebase on **Blaze**; Firestore rules, indexes, Functions (`revenuecatWebhook`,
      `submitDailyScore`, `deleteMyAccount`) and Hosting deployed; `REVENUECAT_WEBHOOK_SECRET`
      set; webhook test event returns 200.
- [ ] `/privacy`, `/terms`, `/delete-account` and `/app-ads.txt` load on
      `https://mergely-app.web.app` and match `docs/PRIVACY_POLICY.md` / `docs/TERMS_OF_SERVICE.md`;
      legal texts **reviewed by a lawyer**.
- [ ] Firebase Android app has the SHA-1 and SHA-256 of the debug key, the EAS upload key and the
      **Play App Signing** key.
- [ ] Play products and subscriptions active with the exact ids and purchase option `buy`;
      RevenueCat products typed correctly, entitlements `no_ads` and `vip`, offering `default`
      current, service-account credentials valid.
- [ ] AdMob app id and both unit ids in the production environment; GDPR message published;
      app-ads.txt verified.
- [ ] Production build made **without** `EXPO_PUBLIC_ADS_USE_TEST_IDS`; the version in Settings
      matches the release.
- [ ] App content complete: privacy policy, app access, ads (yes), content rating, target audience
      (16+), data safety (table above), advertising ID, government/financial/health/news (no),
      account deletion URL.
- [ ] Store listing natively reviewed in every language; title `Mergely: Fruit Merge Puzzle`;
      graphics uploaded.
- [ ] `docs/MANUAL_TEST_CHECKLIST.md` passed on the release candidate, including a signed-in
      purchase delivered through `users/{uid}/grants`, a verified daily score on the leaderboard,
      and Delete account removing the leaderboard entry.
- [ ] Closed-test requirement met (12 testers, 14 days) or not applicable; staged rollout
      planned; support inbox `rezahamza5@gmail.com` monitored.
