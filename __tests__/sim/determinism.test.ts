/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  CAPACITY,
  MODE_CLASSIC,
  MODE_DAILY,
  RADII,
  RENDER_STRIDE,
  benchTopUp,
  createRng,
  createWorld,
  dailySeed,
  hashHex,
  hashWorld,
  restoreWorld,
  simulateReplay,
  snapshot,
  stepOnce,
  validateReplay,
  writeBody,
  writeRenderBuffer,
  type Replay,
} from '../../shared/sim';
import { hashTrace, playRandom, stepN } from './helpers';

interface Golden {
  seed: number;
  drops: number;
  every: number;
  hashes: string[];
  final: { score: number; maxTier: number; steps: number; hash: string };
}

const golden = JSON.parse(readFileSync(join(__dirname, 'golden.json'), 'utf8')) as Golden;

describe('determinism', () => {
  it('same seed and drops give identical hashes every 100 steps', () => {
    expect(hashTrace(77, 120)).toEqual(hashTrace(77, 120));
  });

  it('different seeds diverge', () => {
    expect(hashTrace(1, 30).slice(-1)).not.toEqual(hashTrace(2, 30).slice(-1));
  });

  it('matches the committed golden hash fixture (cross-runtime guard)', () => {
    const hashes = hashTrace(golden.seed, golden.drops, golden.every).map(hashHex);
    expect(hashes).toEqual(golden.hashes);
    const { world } = playRandom(golden.seed, golden.drops);
    expect({
      score: world.score,
      maxTier: world.maxTierCreated,
      steps: world.step,
      hash: hashHex(hashWorld(world)),
    }).toEqual(golden.final);
  });

  it('snapshot -> restore continues identically', () => {
    const { world } = playRandom(5, 40);
    const copy = restoreWorld(JSON.parse(JSON.stringify(snapshot(world))));
    expect(hashWorld(copy)).toBe(hashWorld(world));
    world.over = 0;
    copy.over = 0;
    stepN(world, 500);
    stepN(copy, 500);
    expect(hashWorld(copy)).toBe(hashWorld(world));
  });
});

describe('replays', () => {
  it('round-trips: re-simulation reproduces score and final hash', () => {
    for (const mode of [MODE_CLASSIC, MODE_DAILY]) {
      const { world, replay } = playRandom(21, 150, mode);
      const res = simulateReplay(JSON.parse(JSON.stringify(replay)) as Replay, mode);
      expect(res.consistent).toBe(true);
      expect(res.score).toBe(world.score);
      expect(res.maxTier).toBe(world.maxTierCreated);
      expect(res.hash).toBe(hashWorld(world));
    }
  });

  it('a tampered drop changes the result', () => {
    const { world, replay } = playRandom(21, 150);
    const tampered = JSON.parse(JSON.stringify(replay)) as Replay;
    tampered.drops[10][1] = (tampered.drops[10][1] + 1) % 3001;
    expect(simulateReplay(tampered, MODE_CLASSIC).hash).not.toBe(hashWorld(world));
  });

  it('stays well under the 20 KB payload limit at 300 drops', () => {
    const { replay } = playRandom(3, 300);
    expect(JSON.stringify(replay).length).toBeLessThan(20000);
  });

  it('validateReplay rejects malformed input', () => {
    const ok: Replay = {
      v: 1,
      dateKey: '2026-12-02',
      seed: 5,
      drops: [
        [0, 1500],
        [54, 10],
      ],
      endStep: 500,
    };
    expect(validateReplay(ok)).toBeNull();
    expect(validateReplay(null)).toBe('not-object');
    expect(validateReplay({ ...ok, v: 2 })).toBe('version');
    expect(validateReplay({ ...ok, dateKey: '2026-1-2' })).toBe('dateKey');
    expect(validateReplay({ ...ok, seed: -1 })).toBe('seed');
    expect(validateReplay({ ...ok, endStep: 1e9 })).toBe('endStep');
    expect(validateReplay({ ...ok, drops: [[0, 3001]] })).toBe('drop-x');
    expect(
      validateReplay({
        ...ok,
        drops: [
          [0, 5],
          [53, 5],
        ],
      }),
    ).toBe('drop-cooldown');
    expect(validateReplay({ ...ok, drops: [[0, 1.5]] })).toBe('drop-type');
    expect(validateReplay({ ...ok, drops: [[600, 5]] })).toBe('drop-after-end');
    expect(validateReplay({ ...ok, drops: new Array(301).fill([0, 0]) })).toBe('drops');
  });

  it('dailySeed is stable per date and differs between dates', () => {
    expect(dailySeed('2026-12-02')).toBe(dailySeed('2026-12-02'));
    expect(dailySeed('2026-12-02')).not.toBe(dailySeed('2026-12-03'));
  });
});

describe('render buffer', () => {
  it('packs live bodies in slot order', () => {
    const w = createWorld(1);
    writeBody(w, 3, 2, 10, 20, 0, 0);
    writeBody(w, 7, 5, 30, 40, 0, 0);
    const buf = new Float32Array(CAPACITY * RENDER_STRIDE);
    expect(writeRenderBuffer(w, buf)).toBe(2);
    expect(Array.from(buf.slice(0, 4))).toEqual([10, 20, Math.fround(RADII[2]), 2]);
    expect(Array.from(buf.slice(RENDER_STRIDE, RENDER_STRIDE + 4))).toEqual([
      30,
      40,
      Math.fround(RADII[5]),
      5,
    ]);
  });
});

describe('performance', () => {
  it('steps 80 bodies fast enough (worst case 5 steps per frame)', () => {
    const world = createWorld(7);
    const rng = createRng(7);
    world.graceSteps = 1 << 30;
    for (let s = 0; s < 600; s++) {
      benchTopUp(world, rng, 80);
      stepOnce(world);
    }
    const merges0 = world.mergeCount;
    const t0 = performance.now();
    for (let s = 0; s < 1000; s++) {
      benchTopUp(world, rng, 80);
      stepOnce(world);
    }
    const msPerStep = (performance.now() - t0) / 1000;
    // The world must really have been simulating (not ended or empty).
    expect(world.over).toBe(0);
    expect(world.liveCount).toBeGreaterThanOrEqual(75);
    expect(world.mergeCount - merges0).toBeGreaterThan(50);
    console.log(`sim perf: ${msPerStep.toFixed(3)} ms/step with 80 bodies (Node)`);
    // Generous bound for slow CI machines; the device budget is checked on the phone.
    expect(msPerStep).toBeLessThan(3);
  });
});
