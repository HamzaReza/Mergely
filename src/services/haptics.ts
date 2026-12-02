// Haptics follow only the in-game Vibration toggle. expo-haptics is patched
// (patches/expo-haptics+*.patch) to vibrate with USAGE_MEDIA / USAGE_GAME so
// the system touch-feedback switch doesn't mute them.

import * as Haptics from 'expo-haptics';

let enabled = true;

export function setVibrationEnabled(on: boolean): void {
  enabled = on;
}

function run(p: Promise<void>): void {
  p.catch(() => undefined);
}

/** Light tap on drop. */
export function hapticDrop(): void {
  if (enabled) run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** Merge feedback by tier: selection tick, medium from tier 6, heavy from tier 9. */
export function hapticMerge(tier: number): void {
  if (!enabled) return;
  if (tier >= 9) run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
  else if (tier >= 6) run(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  else run(Haptics.selectionAsync());
}

/** The danger line starts flashing. */
export function hapticWarning(): void {
  if (enabled) run(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

export function hapticGameOver(): void {
  if (enabled) run(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}

export function hapticTap(): void {
  if (enabled) run(Haptics.selectionAsync());
}
