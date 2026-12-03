# Mergely: Privacy Policy

> **Checked for accuracy against the app; have a lawyer review before launch.**
> This text was checked against the app's real data flows (`src/services/`, `functions/src/`,
> `firebase/firestore.rules`) at version 1.0.0. It is not legal advice. The hosted copy is
> `hosting/privacy.html` (served at `https://mergely-app.web.app/privacy`); keep both in step and
> redeploy Hosting after a change. The Play Data safety answers derived from it are in
> `docs/STORE_CHECKLIST.md` §2.6.

**Effective date:** 2026-12-03

This policy explains what information the Android game **Mergely: Fruit Merge Puzzle**
("Mergely", "the app", package `com.mergely.fruit.app`) collects, why, who receives it and the
choices you have.

**Developer and data controller:** Infratek Systems
**Contact (privacy and support):** [rezahamza5@gmail.com](mailto:rezahamza5@gmail.com)

## 1. Summary

- You can play Mergely **without an account**, including the daily challenge. As a guest, your
  progress is stored **only on your device**.
- **Signing in with Google is optional.** If you sign in, we store your account identifiers and a
  copy of your progress in Google Firebase so it can follow you to other devices, and your daily
  challenge scores can appear on the **public daily leaderboard** as your **first name and last
  initial** with a country flag.
- Daily challenge scores are **verified on our server** by replaying your game; the replay is not
  stored.
- **Purchases** are processed by Google Play and managed through **RevenueCat**.
- **Ads** are served by **Google AdMob**, which uses your device's advertising ID. Ads start only
  from your 5th game, and in the EEA, the UK and Switzerland we ask for your consent first.
- Reminders are **local notifications** scheduled on your device. We collect no push tokens.
- Mergely has **no analytics service and no crash-reporting service**.
- You can **delete your account and its cloud data** in the app at any time, or ask us by email.

## 2. Information we collect and how we use it

### 2.1 Guest play (no account)

Your progress (best score, games played, discovered fruit, coins, hammers, shakes and rerolls,
daily challenge results and streaks, daily gift and mission progress, unlocked themes, the
tutorial flag and a list of purchase transaction ids already delivered) is saved in the app's
private storage on your device. It is **not sent to our servers**. Uninstalling the app or
clearing its storage removes it.

The app also stores, on the device only: your settings (sound, vibration, colour-blind
symbols, reduced motion, performance mode, language, reminders), the game in progress,
notification preferences, ad pacing timestamps, review-prompt history, a random installation id
and the last leaderboard it downloaded (for offline viewing).

### 2.2 Optional Google sign-in (Firebase Authentication)

If you choose **Sign in with Google**, the app uses Google Sign-In and **Firebase Authentication**
(a Google service) to create your Mergely account. We receive and store:

- your **Firebase user id** (a random identifier),
- your **email address**,
- your **name** from your Google profile (Firebase Authentication may also keep the profile photo
  link that Google provides; the app does not use it).

We use these to sign you in, to show which account is signed in, to link your purchases to your
account, to keep your cloud save and to create your leaderboard name. We do not send you
marketing email.

### 2.3 Cloud save (Cloud Firestore)

While you are signed in, a copy of your progress is stored in **Cloud Firestore** under your user
id, so it can be restored on another device. The document contains:

`v` (save format version), `bestScore`, `bestTier`, `gamesPlayed`, `discoveredTiers`, `coins`,
`hammers`, `shakes`, `rerolls`, `streak`, `bestStreak`, `lastDailyDate`, `dailyHistory` (your
latest 60 daily results: score, best fruit and whether it was verified), `giftDayIndex`,
`lastGiftDate`, `ownedThemes`, `processedTransactions` (up to 200 store order ids already
delivered, used to avoid granting a purchase twice), `tutorialDone`, `updatedAt` (server time of
the last save) and, if Google reports it as verified, your account `email` (so the document can
be identified when you contact support).

It never contains your settings, advertising data, notification settings or review history.
Security rules allow only you (your signed-in account) to read or write your document.

### 2.4 Daily challenge leaderboard and score verification

The daily challenge is the same game for everyone each day. Guests can play it, but only
signed-in players' scores are sent to the leaderboard.

When you finish your scored daily attempt while signed in (or when you next sign in, if you
played offline or as a guest), the app sends our server (a Google Cloud Function):

- a **replay** of your game: the date, the day's seed, the position and time of each fruit you
  dropped, and the step at which the game ended;
- the score the app calculated;
- the **two-letter region code** of your device's language and region setting (for example
  `DE`). This is a setting, not your location: the app has no location permission.

The server **re-plays the game** with the same rules as the app to check the score. The replay
is used only for this check and is **not stored**. If the score matches, the server writes your
leaderboard entry for that day:

`uid` (your Firebase user id), `score`, `tier` (the biggest fruit you made), `displayName`,
`region`, `verified` and `createdAt`.

- **Your leaderboard name is created by the server** from your Google profile name: your **first
  name and the initial of your last name** (for example "Alex M."), never your full name or
  email. If your profile has no name, it shows "Player".
- **Leaderboard entries are public**: anyone using Mergely can see the top 50 names, flags,
  scores and fruit for each day, and the entries (including the random user id) can be read by
  anyone through our database's public interface.
- To prevent abuse the server also counts your submissions per day (at most 5) in
  `users/{your id}/dailySubmissions/{date}`.

Don't want to appear on the leaderboard? Play as a guest, or delete your account (section 8),
which removes your entries.

### 2.5 Purchases (Google Play and RevenueCat)

Payments are handled by **Google Play**; we never see your card or payment details. The app uses
**RevenueCat** to validate purchases and determine what you own (Remove Ads, VIP, Starter Pack).
RevenueCat receives your **purchase history** (product ids, order ids, purchase and expiry
times, store receipts), basic device and app information, and an **app user id**:

- when you are **signed in**, the app user id is your **Firebase user id**;
- otherwise it is an **anonymous id** generated by RevenueCat.

We do not send your email or name to RevenueCat.

**Server purchase delivery.** When you buy coins or the Starter Pack while signed in, RevenueCat
notifies our server, which records the purchase in your account
(`users/{your id}/grants/{order id}`: product id, coins and boosters granted, theme, the
RevenueCat event id, whether it was applied, and when). When the app applies it, it records the
time and a random id of the installation that applied it (not a device or advertising id). Refunds
are recorded the same way so the items can be taken back. Purchases made as a guest are delivered
on the device only.

### 2.6 Advertising (Google AdMob)

Mergely shows **rewarded ads** (you choose to watch one for a revive, double coins, a doubled
daily gift or free coins) and **interstitial ads** (full-screen, after some Classic games, with
frequency limits; never after a daily challenge). No ad-related code runs before you start your
5th game. Interstitials are not shown after you buy Remove Ads or while you are a VIP member.

Ads are served by **Google AdMob**. Google collects and processes, under its own policies, your
device's **advertising ID** and app set ID, **device information** (model, OS version, language,
IP address and the approximate location derived from it), and **usage and diagnostic data**
(app launches, taps, ad impressions and clicks, ad SDK performance and crash logs), for showing
ads, measurement, fraud prevention and, where you allow it, personalised ads. See
[How Google uses information from sites or apps that use its services](https://policies.google.com/technologies/partner-sites).

- **Consent:** in the European Economic Area, the United Kingdom and Switzerland, Google's User
  Messaging Platform (UMP) asks for your consent before any ad request. If you don't consent, no
  ads are requested in the release app. You can change your choice at any time in **Settings →
  Ad privacy options** (shown when it applies to you).
- **Content rating:** ad requests are limited to a maximum content rating of **PG** and are not
  tagged as directed at children.
- You can reset or delete your advertising ID, or opt out of personalised ads, in your Android
  settings (Settings → Privacy → Ads, or Google → Ads, depending on your device).

### 2.7 Notifications

Reminders (daily challenge, streak, daily gift, best-score and "come back" reminders) are **local
notifications** planned by the app on your device. No push service is used and we collect **no
push tokens**. We ask for permission only after you have finished 3 games and tapped "Remind
me", never at launch, and no reminder is scheduled between 22:00 and 08:00. You can turn
reminders off in Settings or in Android settings.

### 2.8 Ratings prompt

After a good game, the app may show Google Play's own in-app review dialog (at most 3 times, at
least 60 days apart). Your rating goes to Google Play; we don't receive anything from the
dialog.

### 2.9 What we do not collect

No analytics service, no crash-reporting service, no precise or background location, no
contacts, photos, files, microphone or camera access, no in-app chat and no user-generated
content. The app's internal event log runs only in development builds and is never sent
anywhere.

## 3. Legal bases (EEA, UK and Switzerland)

- **Contract (providing the service you ask for):** account sign-in, cloud save, the daily
  leaderboard, delivering and restoring purchases.
- **Consent:** personalised advertising and the storage or access of information on your device
  for advertising (collected through Google's consent form). You can withdraw consent at any time
  in Settings → Ad privacy options.
- **Legitimate interests:** non-personalised advertising that funds the free game; verifying
  daily scores and limiting submissions so the leaderboard is fair; preventing fraud and duplicate
  purchase grants; keeping the service secure.
- **Legal obligation:** keeping purchase and tax records where the law requires it.

## 4. Who receives your information

We do not sell your personal information. We share it only with service providers that run parts
of the app for us, with Google as an advertising partner, and, for the leaderboard, with other
players:

| Recipient                                                                            | What                                                           | Why                                                                |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| Google (Firebase Authentication, Cloud Firestore, Cloud Functions, Firebase Hosting) | Account identifiers, cloud save, leaderboard entries, replays, purchase grants | Sign-in, cloud save, score verification, purchase delivery, account deletion |
| RevenueCat, Inc.                                                                     | App user id, purchase history, device and app information      | Validating and restoring purchases                                 |
| Google Play                                                                          | Purchases (Google is the payment processor)                    | Payments and subscriptions                                         |
| Google AdMob (and ad partners selected by Google, where you consent)                 | Advertising ID, device, approximate location and usage data    | Ads, measurement, fraud prevention                                 |
| Other players and the public                                                         | Leaderboard name (first name + last initial), country flag, score, biggest fruit, random user id | The public daily leaderboard (signed-in players only) |

We may also disclose information if required by law, to protect our rights or users' safety, or
as part of a merger or sale of the app (in which case this policy continues to apply).

## 5. International transfers

Our service providers (Google and RevenueCat) process data in the United States and other
countries, which may have different data-protection laws than yours. Our Cloud Functions run in
the United States (`us-central1`). Where required, these transfers rely on safeguards such as the
European Commission's Standard Contractual Clauses and the providers' data-processing terms.

## 6. Security

All data the app sends (to Firebase, Cloud Functions, RevenueCat and AdMob) is **encrypted in
transit** using TLS. Firebase encrypts stored data at rest. Security rules restrict your cloud
save and purchase records to your own signed-in account; purchase records and leaderboard entries
can be created only by our server, and only after verification. No method of transmission or
storage is completely secure, but we take reasonable measures to protect your information.

## 7. Retention

- **Guest data:** on your device until you uninstall the app or clear its data.
- **Account, cloud save, purchase grants and submission counters:** until you delete your
  account.
- **Leaderboard entries:** kept (one per day you submitted a verified score) until you delete
  your account. Replays are not kept at all.
- **Server logs:** Google Cloud keeps operational logs of our Cloud Functions (request times,
  errors and technical metadata) for about 30 days.
- **RevenueCat and Google Play:** purchase records are kept by these providers as needed for
  billing, tax and fraud prevention, under their own retention policies.
- **AdMob:** retention is set by Google's policies.

## 8. Deleting your data

- **In the app:** Settings → Account → **Delete account and data** → **Delete everything**
  (shown while you are signed in).
- **Without the app:** see **https://mergely-app.web.app/delete-account**, or email
  [rezahamza5@gmail.com](mailto:rezahamza5@gmail.com) from the Google account you signed in
  with. We delete the account within 30 days.

Deletion removes your **daily leaderboard entries**, your **cloud save**, your **purchase grant
records and submission counters**, and your **Mergely sign-in account**, immediately and for
good. Progress already on your device stays there until you uninstall the app. Purchases
themselves are handled by Google Play: Remove Ads, VIP and the Starter Pack theme stay with your
Google Play account and can be restored, and **subscriptions must be cancelled in Google Play**
(deleting your account does not cancel them). Coins and boosters cannot be restored.

**Never signed in?** We hold no data about you on our servers; uninstall Mergely to remove the
progress stored on your device. For any other request (for example about purchase records that
RevenueCat holds for an anonymous id), email us.

## 9. Your rights

Depending on where you live, you may have the right to **access**, **correct**, **delete** or
**export** your personal information, to **object to** or **restrict** its processing, and to
**withdraw consent** at any time (without affecting earlier processing).

- **EEA, UK and Switzerland (GDPR / UK GDPR):** you may exercise the rights above and lodge a
  complaint with your local data protection authority.
- **California (CCPA/CPRA) and other US states:** you have the right to know what personal
  information we collect, to delete it, to correct it, and to opt out of its "sale" or "sharing"
  for cross-context behavioural advertising. We do not sell personal information for money. Ads
  served by Google AdMob may count as "sharing"; you can opt out of personalised ads in your
  Android settings and, where shown, in Settings → Ad privacy options. We will not discriminate
  against you for exercising your rights.

To exercise a right, email [rezahamza5@gmail.com](mailto:rezahamza5@gmail.com). We may need to
verify that the request comes from the account holder (for example by asking you to write from
the Google account you signed in with). We reply within 30 days (45 days where US state law
allows).

## 10. Children

Mergely is a general-audience game for players aged 16 and over and is **not directed at
children under 13** (or the higher minimum age that applies in your country, such as 16 in parts
of the EEA). We do not knowingly collect personal information from children. Ads are limited to a
PG content rating. If you believe a child has given us personal information, contact us and we
will delete it.

## 11. Changes to this policy

We may update this policy when the app or the law changes. We will change the effective date above
and, for significant changes, tell you in the app or on the store listing before they take effect.

## 12. Contact

Infratek Systems
Email: [rezahamza5@gmail.com](mailto:rezahamza5@gmail.com)
