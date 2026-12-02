# Privacy policy and Data Safety

The published policy is `hosting/privacy.html` (served at `/privacy`). This file is the same content for review, plus the Play Data Safety mapping.

## What Mergely collects

| Data | When | Why | Shared with |
|---|---|---|---|
| Google account email, user id, display name | Only after "Sign in with Google" | Cloud save; first name + last initial on the daily leaderboard | Google Firebase (processor) |
| Game progress: scores, coins, boosters, themes, streaks, daily history | After sign-in | Cloud save | Google Firebase |
| Daily challenge replays and scores; country code from the device locale | When a scored daily is submitted (signed in) | Server-side score verification; flag on the leaderboard | Google Firebase |
| Advertising id, ad interactions | From the 5th game, with consent where the law requires it | Ads (rewarded and interstitial) | Google AdMob |
| Purchase history | When buying | Delivering and restoring purchases | Google Play, RevenueCat |

- No analytics vendor: the analytics adapter only logs in development builds.
- Guests: nothing leaves the device except ad requests (with consent) and purchases.
- Data is encrypted in transit (HTTPS/TLS).
- Deletion: Settings → Account → Delete account and data (an authenticated callable that deletes only the caller's own data: cloud save, grants, leaderboard entries and the Auth user), or `/delete-account` on the website.
- Children: not directed at children under 13; ad content rating capped at PG; `tagForChildDirectedTreatment` and `tagForUnderAgeOfConsent` are false.

## Play Data Safety answers

- Data collected: **Personal info** → Email address, Name, User IDs (optional, account); **App activity** → Other app activity (game progress); **Financial info** → Purchase history; **Device or other IDs** (advertising); **Location** → Approximate location (country derived from locale; optional, leaderboard).
- Shared: device or other IDs with AdMob for advertising.
- Processed ephemerally: no. Required or optional: account data optional; advertising id as described by AdMob.
- Encrypted in transit: yes. Deletion request: yes (in-app and web).
