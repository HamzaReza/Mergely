// One fixed simulation step, plus the frame accumulator.
// Determinism: only + - * /, Math.sqrt/abs/min/max/floor and comparisons;
// pairs are visited by ascending slot index; no wall-clock time.

import {
  CAPACITY,
  COMBO_CAP,
  COMBO_WINDOW_STEPS,
  DANGER_MIN_AGE_STEPS,
  DANGER_SETTLED_SPEED,
  DANGER_STEPS,
  DANGER_Y,
  DT,
  FRICTION,
  GRAVITY,
  JAR_H,
  JAR_W,
  LINEAR_DAMPING,
  MAX_DEPENETRATION_SPEED,
  MAX_SPEED,
  MAX_STEPS_PER_FRAME,
  MAX_TIER,
  MERGE_SLOP,
  MIN_Y,
  OVER_DANGER,
  OVER_NONE,
  POP_STEPS,
  POSITION_CORRECTION,
  REST_SPEED,
  REST_STEPS,
  RESTITUTION_BODY,
  RESTITUTION_MIN_SPEED,
  RESTITUTION_WALL,
  SMOOTH_KEEP,
  SMOOTH_TAKE,
  SOLVER_ITERATIONS,
  WAKE_PENETRATION,
  WAKE_SPEED,
} from './constants';
import { annihilationPoints, mergePoints } from './scoring';
import {
  EVENT_ANNIHILATE,
  EVENT_MERGE,
  killBody,
  pushEvent,
  spawnBody,
  writeBody,
  type World,
} from './world';

const MAX_SPEED_SQ = MAX_SPEED * MAX_SPEED;
const MAX_DEPENETRATION_SQ = MAX_DEPENETRATION_SPEED * MAX_DEPENETRATION_SPEED;
const REST_SPEED_SQ = REST_SPEED * REST_SPEED;
const WAKE_SPEED_SQ = WAKE_SPEED * WAKE_SPEED;
const DANGER_SPEED_SQ = DANGER_SETTLED_SPEED * DANGER_SETTLED_SPEED;
const WALL_FRICTION_KEEP = 1 - FRICTION;
/** Bodies within this gap count as in contact for the velocity pass. */
const CONTACT_SLOP = 0.05;
/** Gap within which a body or the floor still counts as support for a sleeper. */
const SUPPORT_SLOP = 0.5;
/** Bodies within this gap belong to the same sleeping island. */
const ISLAND_SLOP = 0.5;

/** 1. Gravity, damping, speed cap and semi-implicit Euler on awake bodies. */
function integrate(world: World): void {
  'worklet';
  const { x, y, vx, vy, px, py, pvx, pvy, alive, asleep } = world;
  for (let i = 0; i < CAPACITY; i++) {
    if (alive[i] === 0 || asleep[i] === 1) continue;
    px[i] = x[i];
    py[i] = y[i];
    pvx[i] = vx[i];
    pvy[i] = vy[i];
    let bvx = vx[i] * LINEAR_DAMPING;
    let bvy = (vy[i] + GRAVITY * DT) * LINEAR_DAMPING;
    const sq = bvx * bvx + bvy * bvy;
    if (sq > MAX_SPEED_SQ) {
      const k = MAX_SPEED / Math.sqrt(sq);
      bvx *= k;
      bvy *= k;
    }
    vx[i] = bvx;
    vy[i] = bvy;
    x[i] += bvx * DT;
    y[i] += bvy * DT;
  }
}

/**
 * 2. Walls and floor: positional clamp (velocity is handled in the velocity
 * pass). A body the clamp pushes back off a side wall is flagged in
 * `world.scratch` as pressed against it, for wall friction.
 */
function clampWalls(world: World): void {
  'worklet';
  const { x, y, r, alive, asleep, scratch } = world;
  for (let i = 0; i < CAPACITY; i++) {
    if (alive[i] === 0 || asleep[i] === 1) continue;
    const ri = r[i];
    if (x[i] < ri) {
      x[i] = ri;
      scratch[i] = 1;
    } else if (x[i] > JAR_W - ri) {
      x[i] = JAR_W - ri;
      scratch[i] = 1;
    }
    if (y[i] > JAR_H - ri) y[i] = JAR_H - ri;
    else if (y[i] < MIN_Y) y[i] = MIN_Y;
  }
}

/**
 * 3a. One positional solver iteration over all pairs (i < j): overlap is
 * corrected by POSITION_CORRECTION, split by inverse mass. Sleeping bodies
 * are immovable unless a moving or deeply overlapping neighbour wakes them.
 */
function solvePositions(world: World): void {
  'worklet';
  const { x, y, r, invMass, alive, asleep, restTime } = world;
  for (let i = 0; i < CAPACITY; i++) {
    if (alive[i] === 0) continue;
    for (let j = i + 1; j < CAPACITY; j++) {
      if (alive[j] === 0) continue;
      if (asleep[i] === 1 && asleep[j] === 1) continue;
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      const rs = r[i] + r[j];
      const d2 = dx * dx + dy * dy;
      if (d2 >= rs * rs) continue;

      let nx = 0;
      let ny = 1;
      let d = Math.sqrt(d2);
      if (d > 0.000001) {
        nx = dx / d;
        ny = dy / d;
      } else {
        d = 0;
      }
      const pen = rs - d;

      // Wake a sleeper that is hit by a moving body or pushed in too deep.
      // "Moving" uses the neighbour's smoothed velocity above WAKE_SPEED, so a
      // body merely resting on (or settling against) a sleeper doesn't wake it.
      if (asleep[i] === 1 || asleep[j] === 1) {
        const s = asleep[i] === 1 ? i : j;
        const o = s === i ? j : i;
        const ovx = world.svx[o];
        const ovy = world.svy[o];
        if (pen > WAKE_PENETRATION || ovx * ovx + ovy * ovy >= WAKE_SPEED_SQ) {
          asleep[s] = 0;
          restTime[s] = 0;
          world.px[s] = x[s];
          world.py[s] = y[s];
          world.pvx[s] = 0;
          world.pvy[s] = 0;
        }
      }
      const wi = asleep[i] === 1 ? 0 : invMass[i];
      const wj = asleep[j] === 1 ? 0 : invMass[j];
      const wsum = wi + wj;
      if (wsum === 0) continue;

      const corr = (pen * POSITION_CORRECTION) / wsum;
      x[i] -= nx * corr * wi;
      y[i] -= ny * corr * wi;
      x[j] += nx * corr * wj;
      y[j] += ny * corr * wj;
    }
  }
}

/**
 * 3b. Velocity from the actual displacement this step, so stacks carry no
 * phantom velocity. The part added by overlap correction is capped at
 * MAX_DEPENETRATION_SPEED, so a deep overlap pushes neighbours aside instead
 * of launching them.
 */
function deriveVelocities(world: World): void {
  'worklet';
  const { x, y, vx, vy, px, py, alive, asleep } = world;
  for (let i = 0; i < CAPACITY; i++) {
    if (alive[i] === 0 || asleep[i] === 1) continue;
    const dvx = (x[i] - px[i]) / DT - vx[i];
    const dvy = (y[i] - py[i]) / DT - vy[i];
    const sq = dvx * dvx + dvy * dvy;
    if (sq > MAX_DEPENETRATION_SQ) {
      const k = MAX_DEPENETRATION_SPEED / Math.sqrt(sq);
      vx[i] += dvx * k;
      vy[i] += dvy * k;
    } else {
      vx[i] += dvx;
      vy[i] += dvy;
    }
  }
}

/** Reflected normal speed: zero below RESTITUTION_MIN_SPEED to kill jitter. */
function bounce(approachSpeed: number, restitution: number): number {
  'worklet';
  return approachSpeed > RESTITUTION_MIN_SPEED ? approachSpeed * restitution : 0;
}

/**
 * 3c. Velocity pass, once per step: restitution from the pre-step approach
 * speed, and tangential friction (FRICTION of the tangential velocity per
 * contact per step), for body pairs and for walls/floor.
 */
function solveVelocities(world: World): void {
  'worklet';
  const { x, y, vx, vy, pvx, pvy, r, invMass, alive, asleep, scratch } = world;
  for (let i = 0; i < CAPACITY; i++) {
    if (alive[i] === 0) continue;
    const awakeI = asleep[i] === 0;
    if (awakeI) {
      const ri = r[i];
      // Side-wall friction only while the body presses into the wall (moving
      // into it, or pushed back off it by the clamp). A body merely touching
      // the wall, such as one dropped right at the edge, falls freely.
      if (x[i] <= ri) {
        const pressed = scratch[i] === 1 || pvx[i] < 0 || vx[i] < 0;
        if (vx[i] < 0) vx[i] = 0;
        const e = bounce(-pvx[i], RESTITUTION_WALL);
        if (vx[i] < e) vx[i] = e;
        if (pressed) vy[i] *= WALL_FRICTION_KEEP;
      } else if (x[i] >= JAR_W - ri) {
        const pressed = scratch[i] === 1 || pvx[i] > 0 || vx[i] > 0;
        if (vx[i] > 0) vx[i] = 0;
        const e = bounce(pvx[i], RESTITUTION_WALL);
        if (vx[i] > -e) vx[i] = -e;
        if (pressed) vy[i] *= WALL_FRICTION_KEEP;
      }
      if (y[i] >= JAR_H - ri) {
        if (vy[i] > 0) vy[i] = 0;
        const e = bounce(pvy[i], RESTITUTION_WALL);
        if (vy[i] > -e) vy[i] = -e;
        vx[i] *= WALL_FRICTION_KEEP;
      }
    }
    for (let j = i + 1; j < CAPACITY; j++) {
      if (alive[j] === 0) continue;
      const awakeJ = asleep[j] === 0;
      if (!awakeI && !awakeJ) continue;
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      const reach = r[i] + r[j] + CONTACT_SLOP;
      const d2 = dx * dx + dy * dy;
      if (d2 >= reach * reach || d2 < 0.000000000001) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const wi = awakeI ? invMass[i] : 0;
      const wj = awakeJ ? invMass[j] : 0;
      const wsum = wi + wj;

      // Normal: never approach; bounce if the pre-step approach was fast enough.
      const vn = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
      const vnBefore = (pvx[j] - pvx[i]) * nx + (pvy[j] - pvy[i]) * ny;
      const target = bounce(-vnBefore, RESTITUTION_BODY);
      if (vn < target) {
        const jn = (target - vn) / wsum;
        vx[i] -= jn * nx * wi;
        vy[i] -= jn * ny * wi;
        vx[j] += jn * nx * wj;
        vy[j] += jn * ny * wj;
      }

      // Tangential friction.
      const tx = -ny;
      const ty = nx;
      const vt = (vx[j] - vx[i]) * tx + (vy[j] - vy[i]) * ty;
      const jt = (FRICTION * vt) / wsum;
      vx[i] += jt * tx * wi;
      vy[i] += jt * ty * wi;
      vx[j] -= jt * tx * wj;
      vy[j] -= jt * ty * wj;
    }
  }
}

/**
 * 3d. A sleeping body that no longer touches the floor or any body whose centre
 * is lower than its own wakes up, so it can never hang in mid-air after its
 * support slowly moved away.
 */
function checkSupport(world: World): void {
  'worklet';
  const { x, y, r, alive, asleep, restTime } = world;
  for (let i = 0; i < CAPACITY; i++) {
    if (alive[i] === 0 || asleep[i] === 0) continue;
    if (y[i] + r[i] >= JAR_H - SUPPORT_SLOP) continue;
    let supported = false;
    for (let j = 0; j < CAPACITY; j++) {
      if (j === i || alive[j] === 0 || y[j] <= y[i]) continue;
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      const reach = r[i] + r[j] + SUPPORT_SLOP;
      if (dx * dx + dy * dy <= reach * reach) {
        supported = true;
        break;
      }
    }
    if (!supported) {
      asleep[i] = 0;
      restTime[i] = 0;
    }
  }
}

function bumpCombo(world: World): number {
  'worklet';
  if (world.step - world.lastMergeStep <= COMBO_WINDOW_STEPS) {
    world.combo = Math.min(world.combo + 1, COMBO_CAP);
  } else {
    world.combo = 1;
  }
  world.lastMergeStep = world.step;
  return world.combo;
}

/**
 * 4. Merge pass: touching same-tier pairs by ascending (i, j); each body
 * merges at most once per step; the merged body goes into the lower slot.
 */
function mergePass(world: World): void {
  'worklet';
  const { x, y, vx, vy, r, tier, alive, mergedThisStep } = world;
  for (let i = 0; i < CAPACITY; i++) mergedThisStep[i] = 0;
  for (let i = 0; i < CAPACITY; i++) {
    if (alive[i] === 0 || mergedThisStep[i] === 1) continue;
    for (let j = i + 1; j < CAPACITY; j++) {
      if (alive[j] === 0 || mergedThisStep[j] === 1) continue;
      if (tier[j] !== tier[i]) continue;
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      const reach = r[i] + r[j] + MERGE_SLOP;
      if (dx * dx + dy * dy > reach * reach) continue;

      const t = tier[i];
      // Same tier means equal mass: midpoint and plain average velocity.
      const mx = (x[i] + x[j]) * 0.5;
      const my = (y[i] + y[j]) * 0.5;
      const mvx = (vx[i] + vx[j]) * 0.5;
      const mvy = (vy[i] + vy[j]) * 0.5;
      const combo = bumpCombo(world);
      world.mergeCount += 1;

      if (t === MAX_TIER) {
        const points = annihilationPoints(combo);
        world.score += points;
        killBody(world, i);
        killBody(world, j);
        pushEvent(world, EVENT_ANNIHILATE, t, mx, my, combo, points);
        break;
      }

      const nt = t + 1;
      const points = mergePoints(nt, combo);
      world.score += points;
      if (nt > world.maxTierCreated) world.maxTierCreated = nt;
      // Two bodies become one: only slot j is freed; slot i is rewritten in place.
      killBody(world, j);
      writeBody(world, i, nt, mx, my, mvx, mvy);
      world.popTimer[i] = POP_STEPS;
      mergedThisStep[i] = 1;
      mergedThisStep[j] = 1;
      pushEvent(world, EVENT_MERGE, nt, mx, my, combo, points);
      break;
    }
  }
}

/**
 * Island sleeping: a body that has rested for REST_STEPS falls asleep only
 * together with every awake body it touches (transitively). Putting one body
 * of a resting group to sleep on its own makes it immovable under a neighbour
 * that still leans on it; the neighbour then jumps and wakes it again, forever.
 */
function sleepIslands(world: World): void {
  'worklet';
  const { x, y, vx, vy, pvx, pvy, svx, svy, r, alive, asleep, restTime } = world;
  const ready = world.scratch;
  let any = false;
  for (let i = 0; i < CAPACITY; i++) {
    ready[i] = 0;
    if (alive[i] === 1 && asleep[i] === 0 && restTime[i] >= REST_STEPS) {
      ready[i] = 1;
      any = true;
    }
  }
  if (!any) return;
  // A ready body touching an awake body that is not ready is not ready either.
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < CAPACITY; i++) {
      if (ready[i] === 0) continue;
      for (let j = 0; j < CAPACITY; j++) {
        if (j === i || alive[j] === 0 || asleep[j] === 1 || ready[j] === 1) continue;
        const dx = x[j] - x[i];
        const dy = y[j] - y[i];
        const reach = r[i] + r[j] + ISLAND_SLOP;
        if (dx * dx + dy * dy <= reach * reach) {
          ready[i] = 0;
          changed = true;
          break;
        }
      }
    }
  }
  for (let i = 0; i < CAPACITY; i++) {
    if (ready[i] === 0) continue;
    asleep[i] = 1;
    vx[i] = 0;
    vy[i] = 0;
    pvx[i] = 0;
    pvy[i] = 0;
    svx[i] = 0;
    svy[i] = 0;
  }
}

/** 5. Sleep bookkeeping, timers and game-over detection. */
function updateState(world: World): void {
  'worklet';
  const { y, vx, vy, svx, svy, r, alive, asleep, age, restTime, aboveLineTime, dropped, popTimer } =
    world;
  let danger = 0;
  const grace = world.graceSteps > 0;
  for (let i = 0; i < CAPACITY; i++) {
    if (alive[i] === 0) continue;
    age[i] += 1;
    if (popTimer[i] > 0) popTimer[i] -= 1;

    // Running average of velocity: solver micro-jitter in a stack averages
    // out, while a body that is really moving keeps its speed.
    svx[i] = svx[i] * SMOOTH_KEEP + vx[i] * SMOOTH_TAKE;
    svy[i] = svy[i] * SMOOTH_KEEP + vy[i] * SMOOTH_TAKE;
    const sq = svx[i] * svx[i] + svy[i] * svy[i];
    if (asleep[i] === 0) {
      if (sq < REST_SPEED_SQ) restTime[i] += 1;
      else restTime[i] = 0;
    }

    const settled =
      dropped[i] === 1 &&
      age[i] >= DANGER_MIN_AGE_STEPS &&
      (asleep[i] === 1 || sq < DANGER_SPEED_SQ);
    if (!grace && settled && y[i] - r[i] < DANGER_Y) {
      aboveLineTime[i] += 1;
      if (aboveLineTime[i] > danger) danger = aboveLineTime[i];
    } else {
      aboveLineTime[i] = 0;
    }
  }
  sleepIslands(world);
  world.dangerSteps = danger;
  if (world.graceSteps > 0) world.graceSteps -= 1;
  if (danger >= DANGER_STEPS) world.over = OVER_DANGER;
  if (world.step - world.lastMergeStep > COMBO_WINDOW_STEPS) world.combo = 0;
}

/** Advances the world by exactly one fixed step. No-op once the game is over. */
export function stepOnce(world: World): void {
  'worklet';
  if (world.over !== OVER_NONE) return;
  const freed = world.freedThisStep;
  const scratch = world.scratch;
  for (let i = 0; i < CAPACITY; i++) {
    freed[i] = 0;
    scratch[i] = 0;
  }

  if (world.pendingDrop !== 0) {
    world.pendingDrop = 0;
    spawnBody(world, world.pendingTier, world.pendingX);
    if (world.over !== OVER_NONE) return;
  }

  integrate(world);
  clampWalls(world);
  for (let it = 0; it < SOLVER_ITERATIONS; it++) {
    solvePositions(world);
    clampWalls(world);
  }
  deriveVelocities(world);
  solveVelocities(world);
  mergePass(world);
  checkSupport(world);
  updateState(world);
  world.step += 1;
  // Slots freed during this step become reusable now that it has ended.
  for (let i = 0; i < CAPACITY; i++) freed[i] = 0;
}

/**
 * Frame driver: accumulates real frame time and runs up to
 * MAX_STEPS_PER_FRAME fixed steps; excess time is dropped.
 * Returns the number of steps taken.
 */
export function stepWorld(world: World, dt: number): number {
  'worklet';
  if (world.over !== OVER_NONE) return 0;
  world.accumulator += dt > 0 ? dt : 0;
  let n = 0;
  while (world.accumulator >= DT && n < MAX_STEPS_PER_FRAME) {
    stepOnce(world);
    world.accumulator -= DT;
    n += 1;
    if (world.over !== OVER_NONE) break;
  }
  if (n === MAX_STEPS_PER_FRAME || world.over !== OVER_NONE) world.accumulator = 0;
  return n;
}
