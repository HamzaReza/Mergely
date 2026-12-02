import { JAR_H, JAR_W } from '@shared/sim';

import {
  BIG_MERGE_TIER,
  LOW_MAX_PARTICLES,
  MAX_FLOATS,
  MAX_PARTICLES,
  createEffects,
  popScale,
  shakeOffset,
  spawnMergeEffects,
  stepEffects,
} from '@/render/effects';
import {
  BAR_HEIGHT,
  HUD_HEIGHT,
  computeLayout,
  screenToWorldX,
  worldToScreenX,
} from '@/render/layout';

const insets = { top: 24, bottom: 16, left: 0, right: 0 };

describe('layout', () => {
  it.each([
    [360, 640],
    [360, 800],
    [412, 915],
    [800, 1280],
    [600, 960],
  ])('fits the jar between HUD and booster bar at %ix%i', (w, h) => {
    const l = computeLayout(w, h, insets);
    expect(l.boardX).toBeGreaterThanOrEqual(0);
    expect(l.boardX + JAR_W * l.scale).toBeLessThanOrEqual(w);
    expect(l.boardY).toBeGreaterThanOrEqual(insets.top + HUD_HEIGHT);
    expect(l.boardY + JAR_H * l.scale).toBeLessThanOrEqual(h - insets.bottom - BAR_HEIGHT);
    expect(l.scale).toBeGreaterThan(0.5);
  });

  it('maps world <-> screen x both ways', () => {
    const l = computeLayout(412, 915, insets);
    for (const x of [0, 12.5, 150, 300])
      expect(screenToWorldX(l, worldToScreenX(l, x))).toBeCloseTo(x, 9);
  });
});

describe('effects', () => {
  const full = { reducedMotion: false, lowQuality: false };

  it('caps particles and floating texts', () => {
    const fx = createEffects();
    for (let k = 0; k < 20; k++) spawnMergeEffects(fx, 7, 100, 100, 50, 10, full);
    expect(fx.pLife.filter((v) => v > 0).length).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(fx.fLife.filter((v) => v > 0).length).toBeLessThanOrEqual(MAX_FLOATS);
  });

  it('uses at most 10 particles and no shake on Low quality', () => {
    const fx = createEffects();
    for (let k = 0; k < 10; k++)
      spawnMergeEffects(fx, 9, 100, 100, 50, 10, { reducedMotion: false, lowQuality: true });
    expect(fx.pLife.filter((v) => v > 0).length).toBeLessThanOrEqual(LOW_MAX_PARTICLES);
    expect(fx.shake).toBe(0);
  });

  it('reduced motion: no particles or shake, but ring and points stay', () => {
    const fx = createEffects();
    spawnMergeEffects(fx, 9, 100, 100, 50, 10, { reducedMotion: true, lowQuality: false });
    expect(fx.pLife.some((v) => v > 0)).toBe(false);
    expect(fx.shake).toBe(0);
    expect(fx.rLife.some((v) => v > 0)).toBe(true);
    expect(fx.fLife.some((v) => v > 0)).toBe(true);
  });

  it('shakes only for big merges and the shake decays to zero', () => {
    const fx = createEffects();
    spawnMergeEffects(fx, BIG_MERGE_TIER - 1, 0, 0, 10, 1, full);
    expect(fx.shake).toBe(0);
    spawnMergeEffects(fx, BIG_MERGE_TIER, 0, 0, 10, 1, full);
    expect(fx.shake).toBeGreaterThan(0);
    expect(Math.abs(shakeOffset(fx, 0))).toBeLessThanOrEqual(6);
    stepEffects(fx, 1);
    expect(fx.shake).toBe(0);
    expect(shakeOffset(fx, 1)).toBe(0);
  });

  it('pop goes 0.6 -> 1.15 -> 1.0', () => {
    expect(popScale(26, 26)).toBeCloseTo(0.6, 5);
    const peak = Math.max(...Array.from({ length: 27 }, (_, k) => popScale(k, 26)));
    expect(peak).toBeCloseTo(1.15, 1);
    expect(popScale(0, 26)).toBe(1);
  });
});
