import { buildPending, flagEmoji, submitPending } from '@/services/leaderboard';
import { useGameStore } from '@/state/gameStore';

jest.mock('@/services/firebase', () => ({ firebase: () => null, FIREBASE_ENABLED: false }));
jest.mock('@/config/constants', () => ({ USE_SERVER_FUNCTIONS: false }));

describe('leaderboard client', () => {
  it('turns the flat replay record into [step, x] pairs', () => {
    const p = buildPending(
      {
        mode: 1,
        seed: 7,
        dateKey: '2026-12-02',
        scored: true,
        revived: false,
        current: 0,
        next: 1,
        drops: 2,
        step: 900,
        replay: [0, 1500, 60, 10],
      },
      321,
      5,
      '2026-12-02',
    );
    expect(p.replay).toEqual({
      v: 1,
      dateKey: '2026-12-02',
      seed: 7,
      drops: [
        [0, 1500],
        [60, 10],
      ],
      endStep: 900,
    });
  });

  it('flag emoji from a region code', () => {
    expect(flagEmoji('PK')).toBe('🇵🇰');
    expect(flagEmoji('')).toBe('');
    expect(flagEmoji('pk')).toBe('');
  });

  it('with USE_SERVER_FUNCTIONS=false a scored daily stays local (no submission)', async () => {
    useGameStore
      .getState()
      .setPendingDaily(
        buildPending(
          {
            mode: 1,
            seed: 7,
            dateKey: 'd',
            scored: true,
            revived: false,
            current: 0,
            next: 1,
            drops: 0,
            step: 1,
            replay: [],
          },
          1,
          1,
          'd',
        ),
      );
    expect(await submitPending()).toBe('local');
    expect(useGameStore.getState().pendingDaily).toBeNull();
  });
});
