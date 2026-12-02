# Manual test checklist (before every store upload)

## 1. Automated checks (all green)

```bash
yarn tsc --noEmit && yarn lint
```

```bash
yarn jest --ci
```

```bash
(cd functions && yarn install --frozen-lockfile && yarn build && yarn test)
```

```bash
yarn rules:test
```

```bash
npx expo-doctor
```

```bash
npx expo export --platform android
```

```bash
npx expo prebuild --no-install --platform android --clean
```

## 2. Preview build on a real phone (ideally Xiaomi/MIUI)

`yarn preview`, install, then:

- [ ] Cold launch: splash, straight into a game on first launch; tutorial hand appears; first drop within 3 s.
- [ ] Play 3 games: first drops and first button sounds are audible; merges pop with sound and haptics.
- [ ] Vibration on silent/vibrate mode follows only the in-game Vibration toggle; sound follows only the Sound toggle.
- [ ] Danger line flashes from 1 s, game over at 2 s; game-over card, Retry restarts instantly.
- [ ] Kill the app mid-game and relaunch: Continue resumes exactly.
- [ ] Reach the 5th game: consent form (EEA) / ads start; watch a rewarded ad (free coins, revive, double coins, gift ×2) and get an interstitial on Retry/Home after the 6th+ game: **sound works right after each ad**.
- [ ] Home key and back during a game: Pause card, audio resumes.
- [ ] Android Back closes only the topmost popup; in a game it opens Pause.
- [ ] Boosters: hammer (tap a fruit; tap empty space does nothing), shake, reroll; 3-use limit; not-enough-coins dialog (Shop button in game, Close only inside the Shop).
- [ ] Shop flows with test cards only: no real purchases. Restore purchases.
- [ ] Google sign-in on a **Play-installed** copy (SHA-1 of the Play signing key); cloud save merges on a second device.
- [ ] Daily challenge: scored attempt, practice, leaderboard shows the verified score; a tampered/old submission is rejected.
- [ ] Airplane mode: everything playable; leaderboard shows the cached board.
- [ ] Arabic: chrome is right-to-left after restart, the board is not mirrored.
- [ ] Colour-blind symbols, reduced motion (no pop/shake/particles), Performance Low.
- [ ] Small phone (360 dp) and a tablet: jar fits, HUD and booster bar don't overlap.
- [ ] 80-body chain merge stays smooth (`/dev/spike` in a debug build for numbers).
- [ ] Thermal soak: 2 hours of play without throttling stutter or crashes.
- [ ] Reminders: after the 3rd game the soft prompt; "Remind me" → system dialog; a tapped reminder opens Daily/Home.

## 3. Logcat

```bash
adb logcat | grep -E "FATAL|AndroidRuntime|ReactNativeJS|AudioFlinger could not create track|E_READ_ASSET|decode"
```

Nothing from the list above.

## 4. Release

`yarn release`, then promote to the testing track in Play Console.
