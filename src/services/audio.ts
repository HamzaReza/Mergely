// Game sound effects with react-native-audio-api (not expo-audio: see
// docs/DECISIONS.md). One AudioContext per session; every WAV is decoded once;
// each play is a fresh buffer source, so overlapping sounds need no pools.
// The context is suspended (not closed) in the background and during ads.
//
// This service owns the lifecycle: it follows AppState itself (background
// suspends, active resumes) and keeps explicit holds (an ad) separate. An ad
// is its own Activity, so AppState reports background/active around it too;
// an 'active' during the ad does not resume, only releasing the 'ad' hold
// does. Suspend/resume transitions run one at a time and each reads the wanted
// state when it runs, so a quick background + foreground cannot land out of
// order and leave the output suspended.

import { AppState, type NativeEventSubscription } from 'react-native';
import { AudioContext, type AudioBuffer } from 'react-native-audio-api';

import { logger } from '@/utils/logger';

const SOURCES = {
  drop: require('../../assets/sounds/drop.wav'),
  merge1: require('../../assets/sounds/merge1.wav'),
  merge2: require('../../assets/sounds/merge2.wav'),
  merge3: require('../../assets/sounds/merge3.wav'),
  merge4: require('../../assets/sounds/merge4.wav'),
  combo: require('../../assets/sounds/combo.wav'),
  bigMerge: require('../../assets/sounds/bigMerge.wav'),
  warning: require('../../assets/sounds/warning.wav'),
  gameover: require('../../assets/sounds/gameover.wav'),
  tap: require('../../assets/sounds/tap.wav'),
  coin: require('../../assets/sounds/coin.wav'),
  record: require('../../assets/sounds/record.wav'),
} as const;

export type SoundName = keyof typeof SOURCES;

/** Merge sound for the tier created: bands 0-2, 3-5, 6-8, 9-10. */
export function mergeSoundFor(tier: number): SoundName {
  if (tier <= 2) return 'merge1';
  if (tier <= 5) return 'merge2';
  if (tier <= 8) return 'merge3';
  return 'merge4';
}

let ctx: AudioContext | null = null;
let loading: Promise<void> | null = null;
const buffers = new Map<SoundName, AudioBuffer>();
let enabled = true;
/** Explicit reasons the output is held (e.g. 'ad'); background is tracked apart. */
const holds = new Set<string>();
/** The app is in the background (or an ad Activity covers it). */
let inBackground = false;
let appStateSub: NativeEventSubscription | null = null;
/** Suspend/resume transitions, chained so they run one at a time. */
let transitions: Promise<void> = Promise.resolve();

function silenced(): boolean {
  return inBackground || holds.size > 0;
}

/** Runs the output while in front with no hold; suspends it otherwise. */
function syncOutput(): void {
  const c = ctx;
  if (c === null) return;
  transitions = transitions.then(async () => {
    if (ctx !== c) return;
    // Not skipped when it looks like a no-op: a source's start() can resume
    // the context on its own, and repeating a transition is harmless.
    const wanted = silenced() ? 'suspended' : 'running';
    try {
      await (wanted === 'running' ? c.resume() : c.suspend());
    } catch (e) {
      logger.warn(`audio: ${wanted} transition failed`, e);
    }
  });
}

/** Creates the context, follows the app state and decodes every effect. Safe to call more than once. */
export function initAudio(): Promise<void> {
  if (loading) return loading;
  inBackground = AppState.currentState === 'background';
  appStateSub = AppState.addEventListener('change', (state) => {
    if (state === 'background') inBackground = true;
    else if (state === 'active') inBackground = false;
    else return;
    syncOutput();
  });
  loading = (async () => {
    try {
      const c = new AudioContext({ androidOutputProfile: 'media' });
      ctx = c;
      syncOutput();
      const names = Object.keys(SOURCES) as SoundName[];
      await Promise.all(
        names.map(async (name) => {
          try {
            const buffer = await c.decodeAudioData(SOURCES[name] as number);
            if (ctx === c) buffers.set(name, buffer);
          } catch (e) {
            logger.warn(`audio: decode failed for ${name}`, e);
          }
        }),
      );
    } catch (e) {
      logger.warn('audio: init failed', e);
      ctx = null;
    }
  })();
  return loading;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

export function play(name: SoundName, volume = 1): void {
  if (!enabled || ctx === null || silenced()) return;
  const buffer = buffers.get(name);
  if (!buffer) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (volume < 1) {
      const gain = ctx.createGain();
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(ctx.destination);
    } else {
      src.connect(ctx.destination);
    }
    src.start();
  } catch (e) {
    logger.warn(`audio: play failed for ${name}`, e);
  }
}

/** Suspends output for a reason (an ad). Never closes the context. */
export function holdAudio(reason: string): void {
  holds.add(reason);
  syncOutput();
}

/** Releases a hold; resumes once no hold is left and the app is in front. */
export function releaseAudio(reason: string): void {
  holds.delete(reason);
  // An ad Activity has just closed, so the app is in front again even if no
  // 'active' event has arrived yet.
  if (AppState.currentState !== 'background') inBackground = false;
  syncOutput();
}

/** Closes the context on app shutdown only. */
export async function shutdownAudio(): Promise<void> {
  appStateSub?.remove();
  appStateSub = null;
  const c = ctx;
  ctx = null;
  loading = null;
  buffers.clear();
  if (c) await c.close().catch(() => undefined);
}
