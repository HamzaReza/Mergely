# Device notes

## Builds

- **Debug** (`yarn android`): fast UI iteration with Metro. If port 8081 is taken by another project: `yarn android --port 8082` and `adb reverse tcp:8082 tcp:8082`. Debug builds show mock ads ("TEST AD (mock)") and, without a RevenueCat key, "TEST PURCHASE".
- **Preview** (`yarn preview`): release-type APK with R8, the real ad SDK on Google's test ids, real performance and audio. Test on this before every upload; debug builds don't shrink code, so a class of release-only crashes never shows in them.
- Debug and preview are signed with different keys: switching on a phone means uninstalling first, which wipes local data.
- Local EAS builds use `$HOME/.eas-build-local`, emptied before each build (the scripts do this).

## Xiaomi / MIUI

- Every USB install needs an on-screen confirmation (`INSTALL_FAILED_USER_RESTRICTED` if nobody taps it). Turn on Developer options → **Install via USB** and **USB debugging (Security settings)**.

## Checking sound without listening

- MIUI logcat prints a per-second count of non-silent milliseconds for the app's stream: `adb logcat | grep "AudioTrackImpl \[audioTrackData\]"`.
- `adb shell dumpsys audio` shows the stream state (look for the app's player and `STREAM_MUSIC`).
- A person still has to listen for timing (drop on release, merge sound on the pop).
- Errors to look for: `AudioFlinger could not create track`, `E_READ_ASSET`, decode errors.

## Driving the phone with adb

Before any `adb shell input` or screenshot, check the foreground window is exactly `com.mergely.fruit.app/com.mergely.fruit.app.MainActivity`:

```bash
adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp"
```

A full-screen ad (`com.google.android.gms.ads.AdActivity`) runs under the same package, so checking the package alone isn't enough. If a wait times out, stop; never tap after a timeout. Never tap inside real ads, make real purchases, sign out or delete accounts.

## Screenshots for the store

All from one device size (e.g. 1080×2400), status bar hidden (demo mode: `adb shell settings put global sysui_demo_allowed 1`, then `adb shell am broadcast -a com.android.systemui.demo -e command enter`), dialogs centred. Board renders can also be made without a phone: `yarn preview:scene out.png --seed 7 --drops 40 [--theme midnight]`.

## Performance

- Dev-only screen `/dev/spike` runs 80 actively merging bodies and shows fps and ms per step.
- Adaptive quality: if the first 3 s of play average over 20 ms per frame, Auto switches to Low (remembered). Settings → Performance overrides it.
