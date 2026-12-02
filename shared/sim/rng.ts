// sfc32 PRNG. Integer-only (bitwise ops on 32-bit ints are exact on every engine).
//
// All shared/sim modules: define every function before the functions that call
// it. The worklets compiler captures a worklet's dependencies when it is
// defined, so a call to a function declared further down is undefined at run time.

export type RngState = [number, number, number, number];

export interface Rng {
  s: Uint32Array;
}

export function nextU32(rng: Rng): number {
  'worklet';
  const s = rng.s;
  const a = s[0];
  const b = s[1];
  const c = s[2];
  const d = s[3];
  const t = (((a + b) >>> 0) + d) >>> 0;
  s[3] = (d + 1) >>> 0;
  s[0] = (b ^ (b >>> 9)) >>> 0;
  s[1] = (c + (c << 3)) >>> 0;
  const cr = ((c << 21) | (c >>> 11)) >>> 0;
  s[2] = (cr + t) >>> 0;
  return t;
}

export function createRng(seed: number): Rng {
  'worklet';
  const s = new Uint32Array(4);
  s[0] = 0x9e3779b9;
  s[1] = 0x243f6a88;
  s[2] = 0xb7e15162;
  s[3] = seed >>> 0;
  const rng = { s };
  // Warm up so nearby seeds diverge.
  for (let i = 0; i < 15; i++) nextU32(rng);
  return rng;
}

/** Integer in [0, n). n must be a positive integer below 2^31. */
export function nextInt(rng: Rng, n: number): number {
  'worklet';
  return nextU32(rng) % n;
}

export function getRngState(rng: Rng): RngState {
  'worklet';
  return [rng.s[0], rng.s[1], rng.s[2], rng.s[3]];
}

export function setRngState(rng: Rng, state: RngState): void {
  'worklet';
  rng.s[0] = state[0] >>> 0;
  rng.s[1] = state[1] >>> 0;
  rng.s[2] = state[2] >>> 0;
  rng.s[3] = state[3] >>> 0;
}

/** Deterministic 32-bit hash of a string (FNV-1a), used to derive seeds. */
export function seedFromString(text: string): number {
  'worklet';
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
