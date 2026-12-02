// Game controller: owns the world, the seeded fruit sequence, the drop cooldown
// and the replay recorder. Runs on the UI runtime next to the simulation, so
// every function is a worklet (define helpers before their callers: see
// docs/DECISIONS.md #22). Persistence uses the JSON-safe SavedGame form.

import {
  DROP_COOLDOWN_STEPS,
  MODE_CLASSIC,
  OVER_NONE,
  clampDropX,
  createRng,
  createWorld,
  dequantizeX,
  getRngState,
  nextTier,
  quantizeX,
  queueDrop,
  restoreWorld,
  setRngState,
  snapshot,
  stepWorld,
  type Rng,
  type RngState,
  type World,
  type WorldSnapshot,
} from '@shared/sim';

export const PHASE_READY = 0;
export const PHASE_AIMING = 1;
export const PHASE_COOLDOWN = 2;
export const PHASE_OVER = 3;

export interface GameState {
  mode: number;
  seed: number;
  dateKey: string;
  world: World;
  rng: Rng;
  current: number;
  next: number;
  drops: number;
  lastDropStep: number;
  /** Flat replay record: stepIndex, xQuantized, stepIndex, xQuantized, ... */
  replay: number[];
  phase: number;
  paused: boolean;
  aimX: number;
  aiming: boolean;
}

export interface SavedGame {
  v: 1;
  mode: number;
  seed: number;
  dateKey: string;
  world: WorldSnapshot;
  rng: RngState;
  current: number;
  next: number;
  drops: number;
  lastDropStep: number;
  replay: number[];
  savedAt: number;
}

export function newGame(mode: number, seed: number, dateKey: string): GameState {
  'worklet';
  const rng = createRng(seed);
  const current = nextTier(rng, 0, mode);
  const next = nextTier(rng, 1, mode);
  return {
    mode,
    seed: seed >>> 0,
    dateKey,
    world: createWorld(seed),
    rng,
    current,
    next,
    drops: 0,
    lastDropStep: -DROP_COOLDOWN_STEPS,
    replay: [],
    phase: PHASE_READY,
    paused: false,
    aimX: 150,
    aiming: false,
  };
}

/** True when a drop would be accepted right now. */
export function canDrop(g: GameState): boolean {
  'worklet';
  return (
    !g.paused &&
    g.world.over === OVER_NONE &&
    g.world.pendingDrop === 0 &&
    g.world.step - g.lastDropStep >= DROP_COOLDOWN_STEPS
  );
}

/** Moves the hovering fruit (world units, clamped inside the walls). */
export function setAim(g: GameState, x: number): void {
  'worklet';
  g.aimX = clampDropX(g.current, x);
  if (g.phase === PHASE_READY) g.phase = PHASE_AIMING;
}

/**
 * Drops the current fruit at x if allowed. The drop applies at the start of the
 * next fixed step and is recorded exactly as the server will replay it
 * (quantised x). Returns the dropped tier, or -1.
 */
export function release(g: GameState, x: number): number {
  'worklet';
  if (!canDrop(g)) return -1;
  const xq = quantizeX(clampDropX(g.current, x));
  const tier = g.current;
  const at = queueDrop(g.world, tier, dequantizeX(xq));
  if (at < 0) return -1;
  g.replay.push(at, xq);
  g.lastDropStep = at;
  g.drops += 1;
  g.current = g.next;
  g.next = nextTier(g.rng, g.drops + 1, g.mode);
  g.aimX = clampDropX(g.current, g.aimX);
  g.phase = PHASE_COOLDOWN;
  return tier;
}

/** Advances the game by one frame. Returns the number of fixed steps taken. */
export function tick(g: GameState, dtSeconds: number): number {
  'worklet';
  if (g.paused || g.phase === PHASE_OVER) return 0;
  const n = stepWorld(g.world, dtSeconds);
  if (g.world.over !== OVER_NONE) {
    g.phase = PHASE_OVER;
  } else if (g.phase === PHASE_COOLDOWN && canDrop(g)) {
    g.phase = PHASE_AIMING;
  }
  return n;
}

export function saveGame(g: GameState, now: number): SavedGame {
  'worklet';
  return {
    v: 1,
    mode: g.mode,
    seed: g.seed,
    dateKey: g.dateKey,
    world: snapshot(g.world),
    rng: getRngState(g.rng),
    current: g.current,
    next: g.next,
    drops: g.drops,
    lastDropStep: g.lastDropStep,
    replay: g.replay.slice(),
    savedAt: now,
  };
}

export function loadGame(s: SavedGame): GameState {
  'worklet';
  const rng = createRng(s.seed);
  setRngState(rng, s.rng);
  const world = restoreWorld(s.world);
  return {
    mode: s.mode,
    seed: s.seed,
    dateKey: s.dateKey,
    world,
    rng,
    current: s.current,
    next: s.next,
    drops: s.drops,
    lastDropStep: s.lastDropStep,
    replay: s.replay.slice(),
    phase: world.over !== OVER_NONE ? PHASE_OVER : PHASE_AIMING,
    paused: false,
    aimX: 150,
    aiming: false,
  };
}

/** Whether a saved game can be resumed (Classic, still running). */
export function isResumable(s: SavedGame | null): s is SavedGame {
  return s !== null && s.v === 1 && s.mode === MODE_CLASSIC && s.world.over === OVER_NONE;
}
