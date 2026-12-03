import {
  CAPACITY,
  DANGER_FLASH_STEPS,
  DANGER_MIN_AGE_STEPS,
  DANGER_STEPS,
  DT,
  EVENT_ANNIHILATE,
  EVENT_MERGE,
  JAR_H,
  JAR_W,
  MASSES,
  MAX_LIVE,
  MAX_SPEED,
  MERGE_POINTS,
  OVER_CAP,
  OVER_DANGER,
  OVER_NONE,
  RADII,
  applyShake,
  createRng,
  createWorld,
  drainEvents,
  findFreeSlot,
  nextInt,
  removeBody,
  spawnBody,
  stepOnce,
  stepWorld,
  writeBody,
  type World,
} from '../../shared/sim';
import { liveSlots, maxSpeed, stepN } from './helpers';

/** Places an awake body directly (bypasses the drop rules). */
function place(world: World, tier: number, x: number, y: number, vx = 0, vy = 0): number {
  const i = findFreeSlot(world);
  writeBody(world, i, tier, x, y, vx, vy);
  world.liveCount += 1;
  return i;
}

function dropMany(seed: number, count: number): World {
  const w = createWorld(seed);
  const rng = createRng(seed);
  w.graceSteps = 1 << 30;
  let spawned = 0;
  while (spawned < count) {
    if (w.step % 30 === 0 && spawnBody(w, nextInt(rng, 5), 15 + nextInt(rng, 270)) >= 0) {
      spawned += 1;
    }
    stepOnce(w);
  }
  return w;
}

describe('stacking stability', () => {
  it.each([1, 2, 3, 4, 5, 6])('40 drops settle: max speed < 5 after 20 s (seed %i)', (seed) => {
    const w = dropMany(seed, 40);
    stepN(w, 20 * 120);
    expect(maxSpeed(w)).toBeLessThan(5);
  });

  it.each([1, 2, 3])('a settled pile goes fully to sleep and does not jitter (seed %i)', (seed) => {
    const w = dropMany(seed, 40);
    stepN(w, 20 * 120);
    const x = Float64Array.from(w.x);
    const y = Float64Array.from(w.y);
    stepN(w, 120);
    let moved = 0;
    for (const i of liveSlots(w)) moved = Math.max(moved, Math.hypot(w.x[i] - x[i], w.y[i] - y[i]));
    expect(moved).toBeLessThan(0.05);
    expect(liveSlots(w).filter((i) => w.asleep[i] === 0)).toHaveLength(0);
  });

  it.each([0, 4, 8])('a fruit dropped against a wall falls as fast as one in the middle (tier %i)', (tier) => {
    const landStep = (x: number): number => {
      const w = createWorld(1);
      spawnBody(w, tier, x);
      let n = 0;
      while (w.y[0] + RADII[tier] < JAR_H - 0.5 && n < 1000) {
        stepOnce(w);
        n += 1;
      }
      return n;
    };
    const middle = landStep(JAR_W / 2);
    expect(landStep(0)).toBe(middle);
    expect(landStep(JAR_W)).toBe(middle);
  });

  it('keeps every body inside the walls and above the floor', () => {
    const w = dropMany(9, 60);
    stepN(w, 600);
    for (const i of liveSlots(w)) {
      expect(w.x[i]).toBeGreaterThanOrEqual(w.r[i] - 1e-9);
      expect(w.x[i]).toBeLessThanOrEqual(JAR_W - w.r[i] + 1e-9);
      expect(w.y[i]).toBeLessThanOrEqual(JAR_H - w.r[i] + 1e-9);
    }
  });

  it.each([1, 2, 3, 4])('merges never launch neighbours upward (seed %i)', (seed) => {
    // Falling is fast (up to MAX_SPEED); a launch shows up as fast upward motion.
    // Bounces stay below 0.12 * 1400 = 168 units/s; depenetration is capped at 150.
    const w = createWorld(seed);
    const rng = createRng(seed);
    w.graceSteps = 1 << 30;
    let fastestUp = 0;
    for (let s = 0; s < 120 * 60; s++) {
      if (s % 40 === 0) spawnBody(w, nextInt(rng, 5), 15 + nextInt(rng, 270));
      stepOnce(w);
      for (const i of liveSlots(w)) fastestUp = Math.max(fastestUp, -w.vy[i]);
    }
    expect(w.mergeCount).toBeGreaterThan(50);
    expect(fastestUp).toBeLessThan(350);
  });

  it('a sleeper wakes when its support is removed', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    const bottom = place(w, 6, 150, JAR_H - RADII[6]);
    const top = place(w, 3, 150, JAR_H - 2 * RADII[6] - RADII[3]);
    stepN(w, 240);
    expect(w.asleep[top]).toBe(1);
    const restingY = w.y[top];
    removeBody(w, bottom);
    stepN(w, 120);
    expect(w.y[top]).toBeGreaterThan(restingY + 50);
  });
});

describe('merges', () => {
  it('two touching same-tier bodies become one of the next tier at the midpoint', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    const r = RADII[2];
    place(w, 2, 100, 300, 20, 0);
    place(w, 2, 100 + 2 * r, 300, -20, 0);
    const momentumBefore = MASSES[2] * 20 + MASSES[2] * -20;
    stepOnce(w);
    const slots = liveSlots(w);
    expect(slots).toEqual([0]);
    expect(w.tier[0]).toBe(3);
    expect(w.liveCount).toBe(1);
    // Merged velocity is the average (equal masses), so momentum is conserved.
    expect(MASSES[3] * w.vx[0]).toBeCloseTo(momentumBefore, 6);
    const ev = drainEvents(w);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ kind: EVENT_MERGE, tier: 3, combo: 1, points: MERGE_POINTS[2] });
    expect(ev[0].x).toBeCloseTo(100 + r, 0);
    expect(w.score).toBe(MERGE_POINTS[2]);
    expect(w.popTimer[0]).toBeGreaterThan(0);
  });

  it('does not merge different tiers or bodies that are apart', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    place(w, 1, 60, 400);
    place(w, 2, 60 + RADII[1] + RADII[2], 400);
    place(w, 1, 250, 400);
    stepOnce(w);
    expect(w.liveCount).toBe(3);
    expect(w.mergeCount).toBe(0);
  });

  it('each body merges at most once per step; the lowest pair goes first', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    const r = RADII[0];
    place(w, 0, 50, 400);
    place(w, 0, 50 + 2 * r, 400);
    place(w, 0, 50 + 4 * r, 400);
    stepOnce(w);
    expect(w.mergeCount).toBe(1);
    expect(w.tier[0]).toBe(1);
    expect(w.alive[1]).toBe(0);
    expect(w.alive[2]).toBe(1);
  });

  it('two tier-10 bodies vanish for the annihilation bonus', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    place(w, 10, 112, 300);
    place(w, 10, 112 + 2 * RADII[10], 300);
    stepOnce(w);
    expect(w.liveCount).toBe(0);
    const ev = drainEvents(w);
    expect(ev[0]).toMatchObject({ kind: EVENT_ANNIHILATE, tier: 10, points: 500 });
    expect(w.score).toBe(500);
  });

  it('freed slots are reused lowest-first, but only after the step ends', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    place(w, 0, 30, 400);
    place(w, 0, 30 + 2 * RADII[0], 400);
    stepOnce(w);
    expect(w.alive[1]).toBe(0);
    expect(spawnBody(w, 4, 200)).toBe(1);
  });
});

describe('combo', () => {
  it('increments within 0.6 s, caps at 5 and resets after', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    const combos: number[] = [];
    for (let k = 0; k < 7; k++) {
      place(w, 0, 20 + k * 40, 100);
      place(w, 0, 20 + k * 40, 100 + 2 * RADII[0]);
      stepOnce(w);
      for (const e of drainEvents(w)) combos.push(e.combo);
      stepN(w, 10);
    }
    expect(combos).toEqual([1, 2, 3, 4, 5, 5, 5]);
    stepN(w, 80);
    expect(w.combo).toBe(0);
  });
});

describe('anti-tunnelling', () => {
  it('max speed per step is below the smallest diameter', () => {
    expect(MAX_SPEED * DT).toBeLessThan(2 * RADII[0]);
  });

  it('the fastest small body cannot pass through a resting body', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    const big = place(w, 5, 150, JAR_H - RADII[5]);
    stepN(w, 120);
    const small = place(w, 0, 150, 20, 0, 5000);
    for (let s = 0; s < 120; s++) {
      stepOnce(w);
      expect(w.y[small]).toBeLessThan(w.y[big]);
    }
  });

  it('caps speed at MAX_SPEED', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    const i = place(w, 0, 150, -300, 0, 99999);
    stepOnce(w);
    expect(Math.hypot(w.vx[i], w.vy[i])).toBeLessThanOrEqual(MAX_SPEED + 1e-6);
  });
});

describe('danger line', () => {
  function tower(): { w: World; topSlot: number } {
    const w = createWorld(1);
    place(w, 10, 150, JAR_H - RADII[10]);
    const topSlot = place(w, 9, 150, JAR_H - 2 * RADII[10] - RADII[9]);
    return { w, topSlot };
  }

  it('ends the game after 2.0 s settled above the line, not before', () => {
    const { w, topSlot } = tower();
    expect(w.y[topSlot] - w.r[topSlot]).toBeLessThan(70);
    let flashSeen = false;
    let overAt = -1;
    for (let s = 0; s < 1200 && w.over === OVER_NONE; s++) {
      stepOnce(w);
      if (w.dangerSteps >= DANGER_FLASH_STEPS) flashSeen = true;
      if (w.over !== OVER_NONE) overAt = w.step;
    }
    expect(w.over).toBe(OVER_DANGER);
    expect(flashSeen).toBe(true);
    // Counted from step 0: settled at age 120, then 240 steps above the line.
    expect(overAt).toBeGreaterThanOrEqual(DANGER_MIN_AGE_STEPS + DANGER_STEPS - 1);
    expect(overAt).toBeLessThan(DANGER_MIN_AGE_STEPS + DANGER_STEPS + 60);
  });

  it('is ignored during revive grace', () => {
    const { w } = tower();
    w.graceSteps = 2000;
    stepN(w, 1200);
    expect(w.over).toBe(OVER_NONE);
  });

  it('a freshly dropped fruit at spawn height does not count', () => {
    const w = createWorld(1);
    spawnBody(w, 0, 150);
    stepN(w, 600);
    expect(w.over).toBe(OVER_NONE);
  });
});

describe('world API', () => {
  it('ends the game when a drop would exceed the live cap', () => {
    const w = createWorld(1);
    for (let k = 0; k < MAX_LIVE; k++) place(w, k % 2 === 0 ? 0 : 1, 150, -1000 + k);
    expect(spawnBody(w, 0, 150)).toBe(-1);
    expect(w.over).toBe(OVER_CAP);
  });

  it('removeBody frees the slot and rejects empty slots', () => {
    const w = createWorld(1);
    const i = place(w, 3, 150, 300);
    expect(removeBody(w, i)).toBe(true);
    expect(w.liveCount).toBe(0);
    expect(removeBody(w, i)).toBe(false);
    expect(removeBody(w, CAPACITY + 1)).toBe(false);
  });

  it('shake pushes bodies apart by id parity and wakes them', () => {
    const w = createWorld(1);
    w.graceSteps = 1 << 30;
    const a = place(w, 2, 100, JAR_H - RADII[2]);
    const b = place(w, 2, 200, JAR_H - RADII[2]);
    stepN(w, 240);
    expect(w.asleep[a] + w.asleep[b]).toBe(2);
    applyShake(w);
    expect(w.asleep[a] + w.asleep[b]).toBe(0);
    expect(Math.sign(w.vx[a])).toBe(-Math.sign(w.vx[b]));
    expect(w.vy[a]).toBeLessThan(0);
  });

  it('stepWorld runs at most 5 steps per frame and drops the excess', () => {
    const w = createWorld(1);
    expect(stepWorld(w, 1 / 60)).toBe(2);
    expect(stepWorld(w, 1)).toBe(5);
    expect(w.accumulator).toBe(0);
  });
});
