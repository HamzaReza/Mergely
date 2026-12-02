// FNV-1a over quantised world state. Used for replay checks and the
// cross-runtime golden-hash test.

import { CAPACITY } from './constants';
import type { World } from './world';

function mix(h: number, v: number): number {
  'worklet';
  // Feed a 32-bit integer byte by byte.
  let out = h;
  const u = v | 0;
  out = Math.imul(out ^ (u & 0xff), 0x01000193);
  out = Math.imul(out ^ ((u >>> 8) & 0xff), 0x01000193);
  out = Math.imul(out ^ ((u >>> 16) & 0xff), 0x01000193);
  out = Math.imul(out ^ ((u >>> 24) & 0xff), 0x01000193);
  return out >>> 0;
}

/** Rounds to 1/100 of a unit (half up) as a 32-bit integer. */
function q(v: number): number {
  'worklet';
  return Math.floor(v * 100 + 0.5) | 0;
}

export function hashWorld(world: World): number {
  'worklet';
  let h = 0x811c9dc5;
  h = mix(h, world.step);
  h = mix(h, world.score);
  h = mix(h, world.combo);
  h = mix(h, world.liveCount);
  h = mix(h, world.over);
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 0) continue;
    h = mix(h, i);
    h = mix(h, world.id[i]);
    h = mix(h, world.tier[i]);
    h = mix(h, q(world.x[i]));
    h = mix(h, q(world.y[i]));
    h = mix(h, q(world.vx[i]));
    h = mix(h, q(world.vy[i]));
    h = mix(h, world.asleep[i]);
  }
  return h >>> 0;
}

export function hashHex(h: number): string {
  'worklet';
  const s = (h >>> 0).toString(16);
  return '00000000'.slice(s.length) + s;
}
