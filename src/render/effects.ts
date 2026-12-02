// Visual effects state (UI runtime): ring flashes, particles, floating "+N"
// text and screen shake. Fixed-size buffers, no allocation per frame.
// Presentation only: nothing here feeds back into the simulation.

export const MAX_PARTICLES = 40;
export const LOW_MAX_PARTICLES = 10;
export const MAX_RINGS = 8;
export const MAX_FLOATS = 6;

const RING_LIFE = 0.35;
const PARTICLE_LIFE = 0.55;
const FLOAT_LIFE = 0.8;
const SHAKE_TIME = 0.16;
const SHAKE_DP = 6;
/** Merges creating this tier or bigger shake the screen. */
export const BIG_MERGE_TIER = 8;

export interface Effects {
  // Particles (world units, per second).
  px: Float64Array;
  py: Float64Array;
  pvx: Float64Array;
  pvy: Float64Array;
  pLife: Float64Array;
  pTier: Int32Array;
  pNext: number;
  // Rings.
  rx: Float64Array;
  ry: Float64Array;
  rr: Float64Array;
  rLife: Float64Array;
  rTier: Int32Array;
  rNext: number;
  // Floating text.
  fx: Float64Array;
  fy: Float64Array;
  fLife: Float64Array;
  fPoints: Int32Array;
  fNext: number;
  // Screen shake.
  shake: number;
  /** Simple deterministic jitter source for particle directions. */
  seed: number;
}

export function createEffects(): Effects {
  'worklet';
  return {
    px: new Float64Array(MAX_PARTICLES),
    py: new Float64Array(MAX_PARTICLES),
    pvx: new Float64Array(MAX_PARTICLES),
    pvy: new Float64Array(MAX_PARTICLES),
    pLife: new Float64Array(MAX_PARTICLES),
    pTier: new Int32Array(MAX_PARTICLES),
    pNext: 0,
    rx: new Float64Array(MAX_RINGS),
    ry: new Float64Array(MAX_RINGS),
    rr: new Float64Array(MAX_RINGS),
    rLife: new Float64Array(MAX_RINGS),
    rTier: new Int32Array(MAX_RINGS),
    rNext: 0,
    fx: new Float64Array(MAX_FLOATS),
    fy: new Float64Array(MAX_FLOATS),
    fLife: new Float64Array(MAX_FLOATS),
    fPoints: new Int32Array(MAX_FLOATS),
    fNext: 0,
    shake: 0,
    seed: 1,
  };
}

export function clearEffects(fx: Effects): void {
  'worklet';
  fx.pLife.fill(0);
  fx.rLife.fill(0);
  fx.fLife.fill(0);
  fx.shake = 0;
}

function rand(fx: Effects): number {
  'worklet';
  fx.seed = (fx.seed * 1103515245 + 12345) & 0x7fffffff;
  return fx.seed / 0x7fffffff;
}

export interface EffectOptions {
  reducedMotion: boolean;
  lowQuality: boolean;
}

/** Spawns the effects for one merge (or tier-10 annihilation). */
export function spawnMergeEffects(
  fx: Effects,
  tier: number,
  x: number,
  y: number,
  radius: number,
  points: number,
  o: EffectOptions,
): void {
  'worklet';
  // Ring flash (kept under reduced motion: it does not move the scene).
  const r = fx.rNext;
  fx.rx[r] = x;
  fx.ry[r] = y;
  fx.rr[r] = radius;
  fx.rLife[r] = RING_LIFE;
  fx.rTier[r] = tier;
  fx.rNext = (r + 1) % MAX_RINGS;

  const f = fx.fNext;
  fx.fx[f] = x;
  fx.fy[f] = y - radius * 0.4;
  fx.fLife[f] = FLOAT_LIFE;
  fx.fPoints[f] = points;
  fx.fNext = (f + 1) % MAX_FLOATS;

  if (!o.reducedMotion) {
    const cap = o.lowQuality ? LOW_MAX_PARTICLES : MAX_PARTICLES;
    const count = o.lowQuality ? 4 : Math.min(6 + tier, 14);
    for (let k = 0; k < count; k++) {
      const p = fx.pNext % cap;
      const a = (k / count) * 6.2832 + rand(fx) * 0.6;
      const speed = 90 + rand(fx) * 140 + tier * 12;
      fx.px[p] = x + Math.cos(a) * radius * 0.6;
      fx.py[p] = y + Math.sin(a) * radius * 0.6;
      fx.pvx[p] = Math.cos(a) * speed;
      fx.pvy[p] = Math.sin(a) * speed - 60;
      fx.pLife[p] = PARTICLE_LIFE;
      fx.pTier[p] = tier;
      fx.pNext = (p + 1) % cap;
    }
    if (tier >= BIG_MERGE_TIER && !o.lowQuality) fx.shake = SHAKE_TIME;
  }
}

/** Advances effect timers; dt in seconds (already scaled for reduced motion). */
export function stepEffects(fx: Effects, dt: number): void {
  'worklet';
  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (fx.pLife[i] <= 0) continue;
    fx.pLife[i] -= dt;
    fx.pvy[i] += 900 * dt;
    fx.px[i] += fx.pvx[i] * dt;
    fx.py[i] += fx.pvy[i] * dt;
  }
  for (let i = 0; i < MAX_RINGS; i++) if (fx.rLife[i] > 0) fx.rLife[i] -= dt;
  for (let i = 0; i < MAX_FLOATS; i++) {
    if (fx.fLife[i] <= 0) continue;
    fx.fLife[i] -= dt;
    fx.fy[i] -= 55 * dt;
  }
  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt);
}

/** Current shake offset in screen points (deterministic wobble). */
export function shakeOffset(fx: Effects, axis: number): number {
  'worklet';
  if (fx.shake <= 0) return 0;
  const t = fx.shake / SHAKE_TIME;
  return Math.sin(fx.shake * (axis === 0 ? 190 : 230)) * SHAKE_DP * t;
}

export const RING_LIFE_S = RING_LIFE;
export const PARTICLE_LIFE_S = PARTICLE_LIFE;
export const FLOAT_LIFE_S = FLOAT_LIFE;

/** Merge pop: scale 0.6 -> 1.15 -> 1.0 over the sim's pop timer (220 ms). */
export function popScale(popTimer: number, popSteps: number): number {
  'worklet';
  if (popTimer <= 0) return 1;
  const t = 1 - popTimer / popSteps;
  return t < 0.45 ? 0.6 + (0.55 * t) / 0.45 : 1.15 - (0.15 * (t - 0.45)) / 0.55;
}
