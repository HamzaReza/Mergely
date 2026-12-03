// World state: structure-of-arrays buffers, preallocated at CAPACITY.
// Pure TypeScript, no React Native / Node imports, so the same code runs as a
// worklet, in Jest and in Cloud Functions.

import {
  CAPACITY,
  EVENT_CAPACITY,
  JAR_W,
  MASSES,
  MAX_LIVE,
  MAX_TIER,
  OVER_CAP,
  OVER_NONE,
  RADII,
  SHAKE_VX,
  SHAKE_VY,
  SPAWN_Y,
  WAKE_MARGIN,
} from './constants';

export const EVENT_MERGE = 0;
export const EVENT_ANNIHILATE = 1;

export interface MergeEvent {
  kind: number;
  /** Tier created (merge) or tier that vanished (annihilation, always 10). */
  tier: number;
  x: number;
  y: number;
  combo: number;
  points: number;
  step: number;
}

export interface World {
  seed: number;
  // Per-body buffers, indexed by slot.
  x: Float64Array;
  y: Float64Array;
  vx: Float64Array;
  vy: Float64Array;
  /** Position and velocity at the start of the current step (solver scratch). */
  px: Float64Array;
  py: Float64Array;
  pvx: Float64Array;
  pvy: Float64Array;
  /** Smoothed velocity (running average), used for the rest and danger checks. */
  svx: Float64Array;
  svy: Float64Array;
  r: Float64Array;
  invMass: Float64Array;
  tier: Int32Array;
  id: Int32Array;
  alive: Uint8Array;
  /** Steps since the body was dropped or created by a merge. */
  age: Int32Array;
  /** Consecutive steps below REST_SPEED. */
  restTime: Int32Array;
  /** Consecutive steps settled with its top above the danger line. */
  aboveLineTime: Int32Array;
  dropped: Uint8Array;
  /** Steps left in the merge pop animation. */
  popTimer: Int32Array;
  asleep: Uint8Array;
  /** Slots freed this step; reusable only after the step ends. */
  freedThisStep: Uint8Array;
  /** Per-step merge marker (each body merges at most once per step). */
  mergedThisStep: Uint8Array;
  /** Per-step scratch flags: pressed against a side wall, then island sleeping. */
  scratch: Uint8Array;

  step: number;
  accumulator: number;
  nextId: number;
  liveCount: number;
  over: number;
  /** Steps during which the danger line is ignored (revive grace). */
  graceSteps: number;
  /** Highest aboveLineTime of any body this step, for the danger flash. */
  dangerSteps: number;

  score: number;
  combo: number;
  lastMergeStep: number;
  mergeCount: number;
  maxTierCreated: number;

  // Pending drop, applied at the start of the next fixed step.
  pendingDrop: number;
  pendingTier: number;
  pendingX: number;

  // Merge-event ring buffer.
  evKind: Int32Array;
  evTier: Int32Array;
  evX: Float64Array;
  evY: Float64Array;
  evCombo: Int32Array;
  evPoints: Int32Array;
  evStep: Int32Array;
  evHead: number;
  evCount: number;
}

export function createWorld(seed: number): World {
  'worklet';
  return {
    seed: seed >>> 0,
    x: new Float64Array(CAPACITY),
    y: new Float64Array(CAPACITY),
    vx: new Float64Array(CAPACITY),
    vy: new Float64Array(CAPACITY),
    px: new Float64Array(CAPACITY),
    py: new Float64Array(CAPACITY),
    pvx: new Float64Array(CAPACITY),
    pvy: new Float64Array(CAPACITY),
    svx: new Float64Array(CAPACITY),
    svy: new Float64Array(CAPACITY),
    r: new Float64Array(CAPACITY),
    invMass: new Float64Array(CAPACITY),
    tier: new Int32Array(CAPACITY),
    id: new Int32Array(CAPACITY),
    alive: new Uint8Array(CAPACITY),
    age: new Int32Array(CAPACITY),
    restTime: new Int32Array(CAPACITY),
    aboveLineTime: new Int32Array(CAPACITY),
    dropped: new Uint8Array(CAPACITY),
    popTimer: new Int32Array(CAPACITY),
    asleep: new Uint8Array(CAPACITY),
    freedThisStep: new Uint8Array(CAPACITY),
    mergedThisStep: new Uint8Array(CAPACITY),
    scratch: new Uint8Array(CAPACITY),
    step: 0,
    accumulator: 0,
    nextId: 1,
    liveCount: 0,
    over: OVER_NONE,
    graceSteps: 0,
    dangerSteps: 0,
    score: 0,
    combo: 0,
    lastMergeStep: -1000000,
    mergeCount: 0,
    maxTierCreated: 0,
    pendingDrop: 0,
    pendingTier: 0,
    pendingX: 0,
    evKind: new Int32Array(EVENT_CAPACITY),
    evTier: new Int32Array(EVENT_CAPACITY),
    evX: new Float64Array(EVENT_CAPACITY),
    evY: new Float64Array(EVENT_CAPACITY),
    evCombo: new Int32Array(EVENT_CAPACITY),
    evPoints: new Int32Array(EVENT_CAPACITY),
    evStep: new Int32Array(EVENT_CAPACITY),
    evHead: 0,
    evCount: 0,
  };
}

/** Clamps a hover/drop x so a body of this tier stays inside the walls. */
export function clampDropX(tier: number, x: number): number {
  'worklet';
  const r = RADII[tier];
  return Math.min(Math.max(x, r), JAR_W - r);
}

/** Lowest free slot that was not freed during the current step, or -1. */
export function findFreeSlot(world: World): number {
  'worklet';
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 0 && world.freedThisStep[i] === 0) return i;
  }
  return -1;
}

/** Writes a fresh, awake body into slot i. */
export function writeBody(
  world: World,
  i: number,
  tier: number,
  x: number,
  y: number,
  vx: number,
  vy: number,
): void {
  'worklet';
  world.x[i] = x;
  world.y[i] = y;
  world.vx[i] = vx;
  world.vy[i] = vy;
  world.pvx[i] = 0;
  world.pvy[i] = 0;
  world.svx[i] = 0;
  world.svy[i] = 0;
  world.r[i] = RADII[tier];
  world.invMass[i] = 1 / MASSES[tier];
  world.tier[i] = tier;
  world.id[i] = world.nextId;
  world.nextId += 1;
  world.alive[i] = 1;
  world.age[i] = 0;
  world.restTime[i] = 0;
  world.aboveLineTime[i] = 0;
  world.dropped[i] = 1;
  world.popTimer[i] = 0;
  world.asleep[i] = 0;
  world.mergedThisStep[i] = 0;
}

/**
 * Spawns a dropped body at SPAWN_Y with zero velocity. Returns its slot, or -1
 * if the game is over or the live cap is reached (which ends the game).
 */
export function spawnBody(world: World, tier: number, x: number): number {
  'worklet';
  if (world.over !== OVER_NONE) return -1;
  if (tier < 0 || tier > MAX_TIER) return -1;
  if (world.liveCount >= MAX_LIVE) {
    world.over = OVER_CAP;
    return -1;
  }
  const i = findFreeSlot(world);
  if (i < 0) {
    world.over = OVER_CAP;
    return -1;
  }
  writeBody(world, i, tier, clampDropX(tier, x), SPAWN_Y, 0, 0);
  world.liveCount += 1;
  return i;
}

/**
 * Queues a drop for the start of the next fixed step and returns the step
 * index it will apply at (what the replay records). Returns -1 if a drop is
 * already pending.
 */
export function queueDrop(world: World, tier: number, x: number): number {
  'worklet';
  if (world.pendingDrop !== 0 || world.over !== OVER_NONE) return -1;
  world.pendingDrop = 1;
  world.pendingTier = tier;
  world.pendingX = x;
  return world.step;
}

/** Wakes sleeping bodies within contact range of a body at (x, y) with radius r. */
export function wakeAround(world: World, x: number, y: number, r: number): void {
  'worklet';
  for (let k = 0; k < CAPACITY; k++) {
    if (world.alive[k] === 0 || world.asleep[k] === 0) continue;
    const dx = world.x[k] - x;
    const dy = world.y[k] - y;
    const reach = world.r[k] + r + WAKE_MARGIN;
    if (dx * dx + dy * dy <= reach * reach) {
      world.asleep[k] = 0;
      world.restTime[k] = 0;
    }
  }
}

/** Frees slot i (it becomes reusable after the current step) and wakes its neighbours. */
export function killBody(world: World, i: number): void {
  'worklet';
  if (world.alive[i] === 0) return;
  world.alive[i] = 0;
  world.freedThisStep[i] = 1;
  world.liveCount -= 1;
  wakeAround(world, world.x[i], world.y[i], world.r[i]);
}

/** Removes a body (Hammer booster). Returns false if the slot is empty. */
export function removeBody(world: World, index: number): boolean {
  'worklet';
  if (index < 0 || index >= CAPACITY || world.alive[index] === 0) return false;
  killBody(world, index);
  return true;
}

/** Deterministic impulse to every body by id parity (Shake booster). */
export function applyShake(world: World): void {
  'worklet';
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 0) continue;
    const dir = (world.id[i] & 1) === 0 ? 1 : -1;
    world.vx[i] += dir * SHAKE_VX;
    world.vy[i] += SHAKE_VY;
    world.asleep[i] = 0;
    world.restTime[i] = 0;
  }
}

export function pushEvent(
  world: World,
  kind: number,
  tier: number,
  x: number,
  y: number,
  combo: number,
  points: number,
): void {
  'worklet';
  const slot = (world.evHead + world.evCount) % EVENT_CAPACITY;
  world.evKind[slot] = kind;
  world.evTier[slot] = tier;
  world.evX[slot] = x;
  world.evY[slot] = y;
  world.evCombo[slot] = combo;
  world.evPoints[slot] = points;
  world.evStep[slot] = world.step;
  if (world.evCount < EVENT_CAPACITY) {
    world.evCount += 1;
  } else {
    // Full: overwrite the oldest event.
    world.evHead = (world.evHead + 1) % EVENT_CAPACITY;
  }
}

/** Returns and clears pending merge events, oldest first. */
export function drainEvents(world: World): MergeEvent[] {
  'worklet';
  const out: MergeEvent[] = [];
  for (let n = 0; n < world.evCount; n++) {
    const s = (world.evHead + n) % EVENT_CAPACITY;
    out.push({
      kind: world.evKind[s],
      tier: world.evTier[s],
      x: world.evX[s],
      y: world.evY[s],
      combo: world.evCombo[s],
      points: world.evPoints[s],
      step: world.evStep[s],
    });
  }
  world.evHead = 0;
  world.evCount = 0;
  return out;
}

/** Floats per body in the render buffer: x, y, r, tier, popTimer, id. */
export const RENDER_STRIDE = 6;

/**
 * Packs live bodies into a preallocated Float32Array for the renderer
 * (CAPACITY * RENDER_STRIDE floats). Returns the number of bodies written.
 */
export function writeRenderBuffer(world: World, out: Float32Array): number {
  'worklet';
  let n = 0;
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 0) continue;
    const o = n * RENDER_STRIDE;
    out[o] = world.x[i];
    out[o + 1] = world.y[i];
    out[o + 2] = world.r[i];
    out[o + 3] = world.tier[i];
    out[o + 4] = world.popTimer[i];
    out[o + 5] = world.id[i];
    n += 1;
  }
  return n;
}

/** JSON-safe copy of the whole world, for persistence and resume. */
export interface WorldSnapshot {
  v: 1;
  seed: number;
  bodies: number[][];
  step: number;
  nextId: number;
  over: number;
  graceSteps: number;
  score: number;
  combo: number;
  lastMergeStep: number;
  mergeCount: number;
  maxTierCreated: number;
  pendingDrop: number;
  pendingTier: number;
  pendingX: number;
}

export function snapshot(world: World): WorldSnapshot {
  'worklet';
  const bodies: number[][] = [];
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 0) continue;
    bodies.push([
      i,
      world.tier[i],
      world.id[i],
      world.x[i],
      world.y[i],
      world.vx[i],
      world.vy[i],
      world.age[i],
      world.restTime[i],
      world.aboveLineTime[i],
      world.dropped[i],
      world.popTimer[i],
      world.asleep[i],
      world.svx[i],
      world.svy[i],
    ]);
  }
  return {
    v: 1,
    seed: world.seed,
    bodies,
    step: world.step,
    nextId: world.nextId,
    over: world.over,
    graceSteps: world.graceSteps,
    score: world.score,
    combo: world.combo,
    lastMergeStep: world.lastMergeStep,
    mergeCount: world.mergeCount,
    maxTierCreated: world.maxTierCreated,
    pendingDrop: world.pendingDrop,
    pendingTier: world.pendingTier,
    pendingX: world.pendingX,
  };
}

export function restoreWorld(snap: WorldSnapshot): World {
  'worklet';
  const world = createWorld(snap.seed);
  for (let n = 0; n < snap.bodies.length; n++) {
    const b = snap.bodies[n];
    const i = b[0];
    const tier = b[1];
    world.alive[i] = 1;
    world.tier[i] = tier;
    world.r[i] = RADII[tier];
    world.invMass[i] = 1 / MASSES[tier];
    world.id[i] = b[2];
    world.x[i] = b[3];
    world.y[i] = b[4];
    world.vx[i] = b[5];
    world.vy[i] = b[6];
    world.age[i] = b[7];
    world.restTime[i] = b[8];
    world.aboveLineTime[i] = b[9];
    world.dropped[i] = b[10];
    world.popTimer[i] = b[11];
    world.asleep[i] = b[12];
    world.svx[i] = b[13];
    world.svy[i] = b[14];
    world.liveCount += 1;
  }
  world.step = snap.step;
  world.nextId = snap.nextId;
  world.over = snap.over;
  world.graceSteps = snap.graceSteps;
  world.score = snap.score;
  world.combo = snap.combo;
  world.lastMergeStep = snap.lastMergeStep;
  world.mergeCount = snap.mergeCount;
  world.maxTierCreated = snap.maxTierCreated;
  world.pendingDrop = snap.pendingDrop ?? 0;
  world.pendingTier = snap.pendingTier ?? 0;
  world.pendingX = snap.pendingX ?? 0;
  return world;
}
