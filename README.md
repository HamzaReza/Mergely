# Mergely

Mergely: Fruit Merge Puzzle. An Android-only physics merge puzzle game built with Expo (React Native). Drop fruit into a jar; two identical fruits that touch merge into the next bigger one.

Status: feature-complete (Phases 0–6); see `docs/MANUAL_TEST_CHECKLIST.md` for the device checks before release. See `docs/DECISIONS.md` for every decision and deviation from the spec.

## Requirements

- Node 22 (`.nvmrc`) and yarn 1.22.x. Use yarn only, and `npx expo install` for Expo packages.
- JDK 21 for the Firestore emulator (later phases).
- Android: a development build (`yarn android`) on a phone or emulator. Expo Go can't run the native modules.
- EAS CLI for release builds: `yarn global add eas-cli`.

## Setup

```bash
yarn install
cp .env.example .env   # fill in later phases; everything runs in mock/disabled mode without keys
```

## Scripts

| Script | What it does |
|---|---|
| `yarn android` | Debug build on a connected device (`expo run:android`). If port 8081 is taken: `yarn android --port 8082` and `adb reverse tcp:8082 tcp:8082`. |
| `yarn preview` | Local release-type APK (R8 on, test ad IDs) to `dist/mergely-preview.apk`. Test on this before every upload. |
| `yarn build` | Local production AAB to `dist/mergely.aab`. |
| `yarn submit` / `yarn release` | Upload the AAB to Play / build then upload. |
| `yarn typecheck` / `yarn lint` / `yarn test` | TypeScript, ESLint (0 warnings), Jest. |
| `yarn sim` | Headless simulation CLI (below). |
| `yarn sim:golden` | Regenerates the golden-hash fixture (only after an intentional simulation change). |
| `yarn gen:sounds` | Regenerates the sound effects in `assets/sounds/`. |
| `yarn gen:assets` | Regenerates the icons, splash, notification icon (`assets/images/`) and the Play icon and feature graphic (`store-listing/assets/`). |
| `yarn gen:screenshots` | Composes the Play phone and tablet screenshots from the raw device captures (`store-listing/assets/screenshots/`). |
| `yarn gen:promo` | Builds the promo video `store-listing/assets/mergely-promo.mp4` from the screen recordings in `scripts/promo/raw/` (needs ffmpeg). |
| `yarn listing:counts` | Recounts the character counts in the `store-listing/*.md` headings and fails over Play's limits. |
| `yarn gen:all` | Assets, sounds and the copies of `shared/` into `functions/`. |
| `yarn preview:fruits [out.png]` | Renders the fruit sprite sheet in Node (CanvasKit). |
| `yarn preview:scene [out.png] [--seed N] [--drops N] [--colorblind]` | Renders a real game scene in Node (CanvasKit). |

Local EAS builds use `$HOME/.eas-build-local` as the working folder and empty it first (the macOS temp folder gets cleaned mid-build, and the plugin refuses a non-empty folder). Debug and preview builds are signed with different keys: switching on a phone means uninstalling first, which wipes local data.

## Simulation CLI

```bash
yarn sim --seed 1 --drops 200                 # random-policy game; hash every 100 steps
yarn sim --seed 1 --drops 200 --out r.json    # also write the replay
yarn sim --replay r.json --mode daily         # re-simulate a replay
yarn sim --perf                               # 80 bodies, 1000 steps, ms per step
```

## Architecture notes

### `shared/sim`: the physics engine

A custom, circle-only, deterministic 2D engine in plain TypeScript with no imports from React Native, Skia, Reanimated or Node. The same code runs as a worklet on the UI thread, in Jest and in Cloud Functions (to verify daily leaderboard scores by re-simulating replays).

- **Determinism:** fixed step 1/120 s, integer step counters for all timers, only `+ - * /`, `Math.sqrt/abs/min/max/floor`, exact 32-bit integer ops for the RNG (sfc32) and hash (FNV-1a), pairs visited by ascending slot index. Same seed + same drops = identical world hash.
- **Buffers:** structure-of-arrays typed arrays, preallocated at capacity 96 (80 live max). No allocation per step.
- **Step:** integrate → 4 iterations of positional contact correction → velocity from displacement (capped depenetration) → velocity pass (restitution, friction) → merge pass → support check → sleep, danger line and game-over checks.
- **API:** `createWorld`, `spawnBody`, `queueDrop`, `stepOnce`, `stepWorld` (frame accumulator, max 5 steps per frame), `removeBody`, `applyShake`, `snapshot` / `restoreWorld`, `hashWorld`, `drainEvents`, `writeRenderBuffer`; `nextTier` (sequence), `mergePoints` (scoring), `simulateReplay` / `validateReplay` / `dailySeed` (replay).

### Game screen

- `src/game/controller.ts`: the game state machine on the UI runtime (ready → aiming → cooldown → game over, pause on top), the seeded fruit sequence and the replay recorder.
- `src/game/useGameEngine.ts`: the per-frame loop (`useFrameCallback`), effects, adaptive quality, and the event batch sent to React.
- `src/render/`: layout, fruit art and atlas, the scene drawn per frame, effects, themes.
- `app/game.tsx`: HUD, overlays (Pause, Game Over), tutorial, sounds, haptics, saving.
- Android Back: every overlay registers its own handler (`src/utils/backStack.ts`), so Back closes only the topmost one; Back during play opens Pause.

### Threading

Phase 0 decision (provisional, see `docs/DECISIONS.md` #23): the simulation steps on the UI runtime inside Reanimated's `useFrameCallback`, mutating the world's typed arrays in place, and Skia draws from the same arrays. Game logic reaches React only on events via `scheduleOnRN`. The dev-only screen `app/dev/spike.tsx` measures it on a device with 80 bodies.

## Resolved versions (Phase 0)

| Package | Version |
|---|---|
| expo | 58.1.0 |
| react / react-native | 19.3.0 / 0.88.1 |
| react-native-reanimated / react-native-worklets | 4.7.1 / 0.13.0 |
| react-native-gesture-handler | 3.3.0 |
| @shopify/react-native-skia | 2.14.0 |
| react-native-audio-api | 1.0.2 |
| expo-router / expo-notifications / expo-haptics | 58.0.33 / 58.1.10 / 58.0.8 |
| firebase | 12.19.0 |
| react-native-purchases | 12.1.0 |
| react-native-google-mobile-ads | 17.4.0 |
| @react-native-google-signin/google-signin | 17.0.0 |
| zustand / i18next / react-i18next | 5.1.0 / 27.2.10 / 18.0.3 |
| typescript / jest / jest-expo / eslint | 6.0.3 / 30.5.2 / 58.0.16 / 9.39.5 |
| firebase-tools / @firebase/rules-unit-testing | 15.37.0 / 5.0.2 |

## Documentation

| File | Contents |
|---|---|
| `docs/mergely-setup-guide.html` | Interactive setup guide (open in a browser): Firebase, AdMob, Play, RevenueCat, `.env` builder, Functions + Hosting deploy, EAS, SHA-1s, with saved checkboxes |
| `docs/revenuecat-setup.html` | RevenueCat step by step (open in a browser): service account, Play permissions, products and types, entitlements, the `default` offering and its 7 packages, API key, webhook, test purchase, troubleshooting |
| `docs/DECISIONS.md` | Every decision and deviation from the spec (the log wins over the spec) |
| `docs/FIREBASE_SETUP.md` | Firebase project, SHA-1s, Google sign-in, secrets, deploy order |
| `docs/STORE_CHECKLIST.md` | Play Console, RevenueCat and AdMob setup |
| `docs/PLAY_CONSOLE_ANSWERS.html` | Clickable Play Console walkthrough (open in a browser): every App content form in Console order with the answer to pick, copy buttons for product names, descriptions, prices and URLs, saved checkboxes |
| `docs/PRIVACY_POLICY.md` | Privacy policy content and Play Data Safety answers |
| `docs/DEVICE_NOTES.md` | Debug vs preview builds, MIUI, checking sound, screenshots |
| `docs/MANUAL_TEST_CHECKLIST.md` | Checks before every store upload |
| `store-listing/` | 14 Play listings, the listing README (format, review, asset checklist) and every Play graphic, screenshot and the promo video in `store-listing/assets/` |

## Environment

Copy `.env.example` to `.env`. Every key is optional for development: without Firebase keys the app runs in disabled mode (guest only), without a RevenueCat key in development the Shop uses a "TEST PURCHASE" mock, and debug builds always use mock ads.
