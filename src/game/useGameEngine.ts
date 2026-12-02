// Bridges the UI-thread game loop and React. The simulation, effects and
// rendering state live in shared values on the UI runtime; React only hears
// about events (merges, drops, warnings, game over), batched once per frame.

import { useCallback, useEffect, useRef } from 'react';
import { useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';
import { runOnUISync, scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import {
  DANGER_FLASH_STEPS,
  EVENT_ANNIHILATE,
  MODE_CLASSIC,
  RADII,
  drainEvents,
} from '@shared/sim';

import {
  createEffects,
  clearEffects,
  spawnMergeEffects,
  stepEffects,
  type Effects,
} from '@/render/effects';

import {
  PHASE_OVER,
  hammer,
  loadGame,
  newGame,
  release,
  reroll,
  revive,
  saveGame,
  setAim,
  shake,
  tick,
  type GameState,
  type SavedGame,
} from './controller';

export interface MergeInfo {
  tier: number;
  combo: number;
  points: number;
  annihilate: boolean;
}

export interface GameBatch {
  merges: MergeInfo[];
  score: number;
  combo: number;
  maxTier: number;
  warning: boolean;
  over: number;
  steps: number;
}

export interface EngineOptions {
  reducedMotion: boolean;
  lowQuality: boolean;
}

export interface GameInfo {
  mode: number;
  seed: number;
  dateKey: string;
  scored: boolean;
  revived: boolean;
  current: number;
  next: number;
  drops: number;
  step: number;
  replay: number[];
}

interface Callbacks {
  onBatch: (b: GameBatch) => void;
  onDrop: (tier: number) => void;
  onHammer: (tier: number) => void;
  onAim: () => void;
  onSlowDevice: () => void;
}

/** Average frame time over this window that switches Auto quality to Low. */
const SLOW_FRAME_MS = 20;
const MONITOR_WINDOW_MS = 3000;

export function useGameEngine(options: EngineOptions, callbacks: Callbacks) {
  const game = useSharedValue<GameState | null>(null);
  const fx = useSharedValue<Effects | null>(null);
  const tickCount = useSharedValue(0);
  const time = useSharedValue(0);
  const desaturate = useSharedValue(0);
  const overSent = useSharedValue(false);
  const flashing = useSharedValue(false);
  const opts = useSharedValue<EngineOptions>(options);
  const monitor = useSharedValue({ ms: 0, frames: 0, done: false });
  /** While true, a tap removes a fruit (Hammer) instead of dropping. */
  const hammerMode = useSharedValue(false);

  useEffect(() => {
    opts.value = options;
  }, [opts, options]);

  const cbRef = useRef(callbacks);
  useEffect(() => {
    cbRef.current = callbacks;
  });
  const emitBatch = useCallback((b: GameBatch) => cbRef.current.onBatch(b), []);
  const emitDrop = useCallback((tier: number) => cbRef.current.onDrop(tier), []);
  const emitHammer = useCallback((tier: number) => cbRef.current.onHammer(tier), []);
  const emitAim = useCallback(() => cbRef.current.onAim(), []);
  const emitSlow = useCallback(() => cbRef.current.onSlowDevice(), []);

  useFrameCallback((info) => {
    'worklet';
    const g = game.value;
    if (g === null) return;
    const dtMs = info.timeSincePreviousFrame ?? 16.667;
    const dt = dtMs / 1000;
    const o = opts.value;
    time.value = time.value + dt;

    // Adaptive quality: one check after the first window of real play.
    const m = monitor.value;
    if (!m.done && !g.paused && g.phase !== PHASE_OVER) {
      m.ms += dtMs;
      m.frames += 1;
      if (m.ms >= MONITOR_WINDOW_MS) {
        if (m.ms / m.frames > SLOW_FRAME_MS && !o.lowQuality) scheduleOnRN(emitSlow);
        m.done = true;
      }
    }

    const steps = tick(g, dt);
    let e = fx.value;
    if (e === null) {
      e = createEffects();
      fx.value = e;
    }
    let batch: GameBatch | null = null;
    if (steps > 0) {
      const events = drainEvents(g.world);
      if (events.length > 0) {
        batch = { merges: [], score: 0, combo: 0, maxTier: 0, warning: false, over: 0, steps };
        for (let k = 0; k < events.length; k++) {
          const ev = events[k];
          const annihilate = ev.kind === EVENT_ANNIHILATE;
          spawnMergeEffects(e, ev.tier, ev.x, ev.y, RADII[ev.tier], ev.points, o);
          batch.merges.push({ tier: ev.tier, combo: ev.combo, points: ev.points, annihilate });
        }
      }
      const isFlashing = g.world.dangerSteps >= DANGER_FLASH_STEPS;
      if (isFlashing && !flashing.value) {
        if (batch === null)
          batch = { merges: [], score: 0, combo: 0, maxTier: 0, warning: false, over: 0, steps };
        batch.warning = true;
      }
      flashing.value = isFlashing;
    }
    if (g.phase === PHASE_OVER && !overSent.value) {
      overSent.value = true;
      desaturate.value = withTiming(1, { duration: o.reducedMotion ? 0 : 600 });
      if (batch === null)
        batch = { merges: [], score: 0, combo: 0, maxTier: 0, warning: false, over: 0, steps };
      batch.over = g.world.over;
    }
    if (batch !== null) {
      batch.score = g.world.score;
      batch.combo = g.world.combo;
      batch.maxTier = g.world.maxTierCreated;
      scheduleOnRN(emitBatch, batch);
    }
    stepEffects(e, o.reducedMotion ? dt * 2.5 : dt);
    tickCount.value = tickCount.value + 1;
  });

  /** Starts a fresh game (or resumes a save) on the UI runtime. */
  const start = useCallback(
    (
      saved: SavedGame | null,
      seed: number,
      dateKey: string,
      mode: number = MODE_CLASSIC,
      scored = false,
    ) => {
      scheduleOnUI(
        (s: SavedGame | null, sd: number, dk: string, md: number, sc: boolean) => {
          'worklet';
          game.value = s !== null ? loadGame(s) : newGame(md, sd, dk, sc);
          if (fx.value !== null) clearEffects(fx.value);
          desaturate.value = 0;
          overSent.value = false;
          flashing.value = false;
          hammerMode.value = false;
        },
        saved,
        seed,
        dateKey,
        mode,
        scored,
      );
    },
    [desaturate, flashing, fx, game, hammerMode, overSent],
  );

  /** Shake or Reroll right now. Returns false if the game refused it. */
  const applyBooster = useCallback(
    (kind: 'shake' | 'reroll'): boolean =>
      runOnUISync((k: string) => {
        'worklet';
        const g = game.value;
        if (g === null) return false;
        return k === 'shake' ? shake(g) : reroll(g);
      }, kind),
    [game],
  );

  const setHammerMode = useCallback(
    (on: boolean) => {
      scheduleOnUI((v: boolean) => {
        'worklet';
        hammerMode.value = v;
      }, on);
    },
    [hammerMode],
  );

  /** Removes the fruit at a world point while in hammer mode. */
  const hammerAt = useCallback(
    (x: number, y: number, slop: number) => {
      'worklet';
      const g = game.value;
      if (g === null || !hammerMode.value) return;
      const tier = hammer(g, x, y, slop);
      if (tier >= 0) {
        hammerMode.set(false);
        scheduleOnRN(emitHammer, tier);
      }
    },
    [emitHammer, game, hammerMode],
  );

  /** Revives after game over (Classic, once). Returns false if refused. */
  const reviveNow = useCallback((): boolean => {
    const ok = runOnUISync(() => {
      'worklet';
      const g = game.value;
      return g !== null && revive(g);
    });
    if (ok) {
      scheduleOnUI(() => {
        'worklet';
        overSent.value = false;
        flashing.value = false;
        desaturate.value = 0;
      });
    }
    return ok;
  }, [desaturate, flashing, game, overSent]);

  /** A plain copy of the game's identity and replay (for daily submission). */
  const info = useCallback(
    (): GameInfo | null =>
      runOnUISync(() => {
        'worklet';
        const g = game.value;
        if (g === null) return null;
        return {
          mode: g.mode,
          seed: g.seed,
          dateKey: g.dateKey,
          scored: g.scored,
          revived: g.revived,
          current: g.current,
          next: g.next,
          drops: g.drops,
          step: g.world.step,
          replay: g.replay.slice(),
        };
      }),
    [game],
  );

  const setPaused = useCallback(
    (paused: boolean) => {
      scheduleOnUI((p: boolean) => {
        'worklet';
        const g = game.value;
        if (g !== null) g.paused = p;
      }, paused);
    },
    [game],
  );

  /** Synchronous snapshot for persistence; null once the game is over. */
  const snapshotNow = useCallback((): SavedGame | null => {
    const now = Date.now();
    return runOnUISync((t: number) => {
      'worklet';
      const g = game.value;
      if (g === null || g.phase === PHASE_OVER || g.drops === 0) return null;
      return saveGame(g, t);
    }, now);
  }, [game]);

  /** Moves the hovering fruit; `notify` tells React a touch started (tutorial). */
  const aim = useCallback(
    (worldX: number, notify: boolean) => {
      'worklet';
      const g = game.value;
      if (g === null || g.paused || g.phase === PHASE_OVER || hammerMode.value) return;
      setAim(g, worldX);
      if (notify) scheduleOnRN(emitAim);
    },
    [emitAim, game, hammerMode],
  );

  const drop = useCallback(
    (worldX: number) => {
      'worklet';
      const g = game.value;
      if (g === null || hammerMode.value) return;
      const tier = release(g, worldX);
      if (tier >= 0) scheduleOnRN(emitDrop, tier);
    },
    [emitDrop, game, hammerMode],
  );

  return {
    game,
    fx,
    tickCount,
    time,
    desaturate,
    hammerMode,
    start,
    setPaused,
    snapshotNow,
    aim,
    drop,
    applyBooster,
    setHammerMode,
    hammerAt,
    reviveNow,
    info,
  };
}

export type GameEngine = ReturnType<typeof useGameEngine>;
