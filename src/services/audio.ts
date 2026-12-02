// Game sound effects with react-native-audio-api (not expo-audio: see
// docs/DECISIONS.md). One AudioContext per session; every WAV is decoded once;
// each play is a fresh buffer source, so overlapping sounds need no pools.
// The context is suspended (not closed) in the background and during ads.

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
/** Reasons the context is currently suspended ('background', 'ad'). */
const holds = new Set<string>();

/** Creates the context and decodes every effect. Safe to call more than once. */
export function initAudio(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      ctx = new AudioContext({ androidOutputProfile: 'media' });
      const names = Object.keys(SOURCES) as SoundName[];
      await Promise.all(
        names.map(async (name) => {
          try {
            buffers.set(name, await ctx!.decodeAudioData(SOURCES[name] as number));
          } catch (e) {
            logger.warn(`audio: decode failed for ${name}`, e);
          }
        }),
      );
      if (holds.size > 0) await ctx.suspend();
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
  if (!enabled || ctx === null || holds.size > 0) return;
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

/** Suspends output for a reason (background, ad). Never closes the context. */
export function holdAudio(reason: string): void {
  holds.add(reason);
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => undefined);
}

/** Releases a hold; resumes once no reason is left. */
export function releaseAudio(reason: string): void {
  holds.delete(reason);
  if (holds.size === 0 && ctx && ctx.state === 'suspended') ctx.resume().catch(() => undefined);
}

/** Closes the context on app shutdown only. */
export async function shutdownAudio(): Promise<void> {
  const c = ctx;
  ctx = null;
  loading = null;
  buffers.clear();
  if (c) await c.close().catch(() => undefined);
}
