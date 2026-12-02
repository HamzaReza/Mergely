type PerfClock = { now(): number };

/** High-resolution milliseconds where available (any runtime), else Date.now(). */
export function nowMs(): number {
  'worklet';
  const perf = (globalThis as { performance?: PerfClock }).performance;
  return perf && typeof perf.now === 'function' ? perf.now() : Date.now();
}
