import { submitDailyScore, displayNameFrom } from '../src/daily';
import { FnError } from '../src/errors';
import {
  DROP_COOLDOWN_STEPS,
  MODE_DAILY,
  OVER_NONE,
  createRng,
  createWorld,
  dailySeed,
  dequantizeX,
  nextInt,
  nextTier,
  queueDrop,
  quantizeX,
  stepOnce,
  type Replay,
} from '../src/sim';
import { dailyStore } from './fakes';

const NOW = Date.UTC(2026, 11, 2, 12);
const TODAY = '2026-12-02';

function playDaily(dateKey: string, drops: number): { replay: Replay; score: number } {
  const seed = dailySeed(dateKey);
  const w = createWorld(seed);
  const seq = createRng(seed);
  const pol = createRng(7);
  const out: [number, number][] = [];
  let next = 0;
  while (w.over === OVER_NONE && (out.length < drops || w.step < next + 300)) {
    if (out.length < drops && w.step >= next) {
      const xq = quantizeX(nextInt(pol, 3000) / 10);
      const at = queueDrop(w, nextTier(seq, out.length, MODE_DAILY), dequantizeX(xq));
      out.push([at, xq]);
      next = at + DROP_COOLDOWN_STEPS + nextInt(pol, 30);
    }
    stepOnce(w);
  }
  return { replay: { v: 1, dateKey, seed, drops: out, endStep: w.step }, score: w.score };
}

const caller = { uid: 'u1', name: 'Hamza Reza' };

async function expectCode(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toBeInstanceOf(FnError);
  await expect(p).rejects.toMatchObject({ code });
}

describe('submitDailyScore', () => {
  const game = playDaily(TODAY, 60);

  it('verifies a genuine replay and writes the entry', async () => {
    const { store, entries } = dailyStore();
    const res = await submitDailyScore(
      store,
      caller,
      { replay: game.replay, claimedScore: game.score, region: 'PK' },
      NOW,
    );
    expect(res).toEqual({ verified: true, score: game.score });
    expect(entries.get(`${TODAY}/u1`)).toMatchObject({
      score: game.score,
      displayName: 'Hamza R.',
      region: 'PK',
      verified: true,
    });
  });

  it('rejects a tampered score or replay without writing', async () => {
    const { store, entries } = dailyStore();
    expect(
      await submitDailyScore(
        store,
        caller,
        { replay: game.replay, claimedScore: game.score + 10 },
        NOW,
      ),
    ).toEqual({
      verified: false,
      score: game.score,
    });
    // Every fruit dropped against the left wall: a different game, a different score.
    const tampered = { ...game.replay, drops: game.replay.drops.map(([s]) => [s, 0]) };
    const res = await submitDailyScore(
      store,
      caller,
      { replay: tampered, claimedScore: game.score },
      NOW,
    );
    expect(res.verified).toBe(false);
    expect(entries.size).toBe(0);
  });

  it('requires sign-in, a valid replay, the right date and seed', async () => {
    const { store } = dailyStore();
    await expectCode(
      submitDailyScore(store, null, { replay: game.replay, claimedScore: 1 }, NOW),
      'unauthenticated',
    );
    await expectCode(
      submitDailyScore(store, caller, { replay: { v: 2 }, claimedScore: 1 }, NOW),
      'invalid-argument',
    );
    const old = playDaily('2026-11-20', 5);
    await expectCode(
      submitDailyScore(store, caller, { replay: old.replay, claimedScore: old.score }, NOW),
      'failed-precondition',
    );
    await expectCode(
      submitDailyScore(
        store,
        caller,
        { replay: { ...game.replay, seed: 1 }, claimedScore: 1 },
        NOW,
      ),
      'invalid-argument',
    );
  });

  it('rejects payloads over 20 KB', async () => {
    const { store } = dailyStore();
    const big = { replay: game.replay, claimedScore: game.score, region: 'x'.repeat(25_000) };
    await expectCode(submitDailyScore(store, caller, big, NOW), 'invalid-argument');
  });

  it('keeps only the best verified score and rate-limits to 5 per day', async () => {
    const { store, entries } = dailyStore();
    const small = playDaily(TODAY, 3);
    await submitDailyScore(store, caller, { replay: game.replay, claimedScore: game.score }, NOW);
    await submitDailyScore(store, caller, { replay: small.replay, claimedScore: small.score }, NOW);
    expect(entries.get(`${TODAY}/u1`)!.score).toBe(Math.max(game.score, small.score));
    for (let k = 0; k < 3; k++)
      await submitDailyScore(
        store,
        caller,
        { replay: small.replay, claimedScore: small.score },
        NOW,
      );
    await expectCode(
      submitDailyScore(store, caller, { replay: small.replay, claimedScore: small.score }, NOW),
      'resource-exhausted',
    );
  });

  it('builds display names as first name + last initial', () => {
    expect(displayNameFrom('Hamza Reza')).toBe('Hamza R.');
    expect(displayNameFrom('Cher')).toBe('Cher');
    expect(displayNameFrom('  ')).toBe('Player');
    expect(displayNameFrom(null)).toBe('Player');
  });
});
