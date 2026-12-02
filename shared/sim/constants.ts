// All simulation constants. Literal numbers only (no computed powers), so the
// values are identical on Hermes, V8 and in Cloud Functions.
// Time-based rules are expressed in fixed steps of DT (1/120 s).

export const JAR_W = 300;
export const JAR_H = 420;

/** Fixed step, 1/120 s. */
export const DT = 0.008333333333333333;
export const STEPS_PER_SECOND = 120;
export const MAX_STEPS_PER_FRAME = 5;

export const CAPACITY = 96;
export const MAX_LIVE = 80;
export const TIER_COUNT = 11;
export const MAX_TIER = 10;

export const RADII = [12, 15, 18.8, 23.4, 29.3, 36.6, 45.8, 57.2, 71.5, 89.4, 111.7];
/** mass = r^2, written out as literals. */
export const MASSES = [
  144, 225, 353.44, 547.56, 858.49, 1339.56, 2097.64, 3271.84, 5112.25, 7992.36, 12476.89,
];

export const GRAVITY = 1900;
export const LINEAR_DAMPING = 0.9985;
export const RESTITUTION_BODY = 0.12;
export const RESTITUTION_WALL = 0.08;
/** Below this relative normal speed (units/s) restitution is zero, to kill jitter. */
export const RESTITUTION_MIN_SPEED = 40;
/** Fraction of tangential contact velocity removed per contact per step. */
export const FRICTION = 0.12;
export const POSITION_CORRECTION = 0.8;
export const SOLVER_ITERATIONS = 4;
/**
 * Cap on the speed that overlap correction may add to a body (units/s). Keeps a
 * merge inside a packed pile from flinging fruit (pushes add up layer by layer).
 */
export const MAX_DEPENETRATION_SPEED = 45;
export const MAX_SPEED = 1400;
/** A safety clamp only; there is no ceiling collision. */
export const MIN_Y = -420;

/** Speed below which a body counts toward falling asleep (units/s). */
export const REST_SPEED = 4;
/** Velocity smoothing for the rest/danger checks: svx = svx * KEEP + vx * TAKE. */
export const SMOOTH_KEEP = 0.875;
export const SMOOTH_TAKE = 0.125;
/** 0.4 s below REST_SPEED puts a body to sleep. */
export const REST_STEPS = 48;
/**
 * A sleeper wakes when an overlapping neighbour moves faster than this
 * (smoothed, units/s). Higher than REST_SPEED so the tiny shifts that happen
 * when a neighbour falls asleep don't wake it again in an endless cycle.
 */
export const WAKE_SPEED = 10;
/** Penetration that wakes a sleeping body regardless of the other body's speed. */
export const WAKE_PENETRATION = 2;
/** Extra distance around a removed body within which sleepers are woken. */
export const WAKE_MARGIN = 2;

/** Two same-tier bodies merge when centre distance <= r1 + r2 + MERGE_SLOP. */
export const MERGE_SLOP = 0.5;

export const SPAWN_Y = 40;
export const DANGER_Y = 70;
/** A body counts for the danger line only when slower than this (units/s)... */
export const DANGER_SETTLED_SPEED = 6;
/** ...and at least 1.0 s after it was dropped or created. */
export const DANGER_MIN_AGE_STEPS = 120;
/** 2.0 s continuously above the line ends the game. */
export const DANGER_STEPS = 240;
/** The line flashes red from 1.0 s onward. */
export const DANGER_FLASH_STEPS = 120;

/** 0.45 s between drops. */
export const DROP_COOLDOWN_STEPS = 54;
/** A merge within 0.6 s of the previous one increments the combo. */
export const COMBO_WINDOW_STEPS = 72;
export const COMBO_CAP = 5;
/** Merge pop animation length, 220 ms. */
export const POP_STEPS = 26;

/** Shake impulse (units/s). */
export const SHAKE_VX = 260;
export const SHAKE_VY = -520;

/** Size of the merge-event ring buffer. */
export const EVENT_CAPACITY = 64;

export const OVER_NONE = 0;
export const OVER_DANGER = 1;
export const OVER_CAP = 2;
