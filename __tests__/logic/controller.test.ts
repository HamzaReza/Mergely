import {
  DROP_COOLDOWN_STEPS,
  MODE_CLASSIC,
  OVER_DANGER,
  createRng,
  dequantizeX,
  hashWorld,
  nextTier,
  stepOnce,
} from '@shared/sim';

import {
  PHASE_AIMING,
  PHASE_COOLDOWN,
  PHASE_OVER,
  PHASE_READY,
  canDrop,
  isResumable,
  loadGame,
  newGame,
  release,
  saveGame,
  setAim,
  tick,
} from '@/game/controller';

function steps(g: ReturnType<typeof newGame>, n: number) {
  for (let i = 0; i < n; i++) tick(g, 1 / 120);
}

describe('controller', () => {
  it('starts ready, aims, drops, then cools down for 0.45 s', () => {
    const g = newGame(MODE_CLASSIC, 9, '2026-12-02');
    expect(g.phase).toBe(PHASE_READY);
    setAim(g, 100);
    expect(g.phase).toBe(PHASE_AIMING);
    expect(release(g, 100)).toBeGreaterThanOrEqual(0);
    expect(g.phase).toBe(PHASE_COOLDOWN);
    expect(release(g, 100)).toBe(-1);
    steps(g, DROP_COOLDOWN_STEPS - 1);
    expect(canDrop(g)).toBe(false);
    steps(g, 1);
    expect(canDrop(g)).toBe(true);
    expect(g.phase).toBe(PHASE_AIMING);
  });

  it('follows the seeded sequence and shows the next fruit', () => {
    const g = newGame(MODE_CLASSIC, 42, 'x');
    const rng = createRng(42);
    const expected = Array.from({ length: 6 }, (_, k) => nextTier(rng, k, MODE_CLASSIC));
    const got: number[] = [];
    for (let k = 0; k < 4; k++) {
      expect(g.next).toBe(expected[k + 1]);
      got.push(release(g, 150));
      steps(g, DROP_COOLDOWN_STEPS);
    }
    expect(got).toEqual(expected.slice(0, 4));
  });

  it('records each drop exactly as the server replays it', () => {
    const g = newGame(MODE_CLASSIC, 3, 'x');
    steps(g, 10);
    release(g, 123.456);
    expect(g.replay).toEqual([10, 1235]);
    expect(g.world.pendingX).toBe(dequantizeX(1235));
  });

  it('clamps the hovering fruit inside the walls', () => {
    const g = newGame(MODE_CLASSIC, 3, 'x');
    setAim(g, -50);
    expect(g.aimX).toBeGreaterThan(0);
    setAim(g, 999);
    expect(g.aimX).toBeLessThan(300);
  });

  it('save -> load round-trips, including a drop not yet applied', () => {
    const g = newGame(MODE_CLASSIC, 11, 'x');
    for (let k = 0; k < 12; k++) {
      release(g, 40 + k * 20);
      steps(g, DROP_COOLDOWN_STEPS + 5);
    }
    release(g, 200); // queued, not applied yet
    const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g, 1))));
    expect(copy.world.pendingDrop).toBe(1);
    for (let i = 0; i < 600; i++) {
      stepOnce(g.world);
      stepOnce(copy.world);
    }
    expect(hashWorld(copy.world)).toBe(hashWorld(g.world));
    expect(copy.next).toBe(g.next);
    expect(copy.replay).toEqual(g.replay);
  });

  it('stops and refuses drops once the game is over; over games are not resumable', () => {
    const g = newGame(MODE_CLASSIC, 1, 'x');
    g.world.over = OVER_DANGER;
    tick(g, 1 / 60);
    expect(g.phase).toBe(PHASE_OVER);
    expect(release(g, 100)).toBe(-1);
    expect(isResumable(saveGame(g, 0))).toBe(false);
  });

  it('pause freezes the simulation', () => {
    const g = newGame(MODE_CLASSIC, 1, 'x');
    release(g, 150);
    g.paused = true;
    const before = g.world.step;
    steps(g, 100);
    expect(g.world.step).toBe(before);
  });
});
