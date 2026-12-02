// jest.config.js runs tests in Europe/Berlin, so local-time and DST rules are exercised.
import {
  atLocal,
  inQuietHours,
  localKey,
  planReminders,
  type PlanInput,
} from '@/game/notificationPlanner';
import { shouldAskForReview, type ReviewContext } from '@/game/reviewRules';

const at = (y: number, mo: number, d: number, h = 9, mi = 0) =>
  new Date(y, mo - 1, d, h, mi).getTime();

const base = (now: number): PlanInput => ({
  now,
  streak: 0,
  lastDailyDate: null,
  dailyDoneDate: null,
  lastGiftDate: null,
  bestScore: 0,
  lastGameAt: 0,
  lastOpenAt: 0,
  dailyEnabled: true,
  streakEnabled: true,
});

describe('notification planner', () => {
  it('at most one per local day, never in quiet hours, only in the future', () => {
    const now = at(2026, 12, 2, 9);
    const plan = planReminders({
      ...base(now),
      bestScore: 500,
      lastGameAt: now,
      lastOpenAt: now,
      streak: 3,
      lastDailyDate: localKey(at(2026, 12, 1)),
    });
    const days = plan.map((r) => localKey(r.at));
    expect(new Set(days).size).toBe(days.length);
    for (const r of plan) {
      expect(r.at).toBeGreaterThan(now);
      expect(inQuietHours(r.at)).toBe(false);
    }
  });

  it('priority: streak risk beats daily ready, gift and the rest on the same day', () => {
    const now = at(2026, 12, 2, 9);
    const plan = planReminders({
      ...base(now),
      streak: 3,
      lastDailyDate: localKey(at(2026, 12, 1)),
    });
    expect(plan[0]).toMatchObject({ kind: 'streak_risk', screen: 'daily' });
    expect(new Date(plan[0].at).getHours()).toBe(20);
  });

  it('no streak risk for a streak under 2, or once the daily is done', () => {
    const now = at(2026, 12, 2, 9);
    const yesterday = localKey(at(2026, 12, 1));
    expect(
      planReminders({ ...base(now), streak: 1, lastDailyDate: yesterday }).some(
        (r) => r.kind === 'streak_risk',
      ),
    ).toBe(false);
    const done = planReminders({
      ...base(now),
      streak: 4,
      lastDailyDate: yesterday,
      dailyDoneDate: localKey(now),
    });
    expect(done.find((r) => localKey(r.at) === localKey(now))?.kind).toBe('gift_ready');
  });

  it('daily ready at 10:30 when the daily is not done; gift at 18:00 once claimed', () => {
    const now = at(2026, 12, 2, 8, 0);
    expect(planReminders(base(now))[0]).toMatchObject({ kind: 'daily_ready' });
    expect(new Date(planReminders(base(now))[0].at).getMinutes()).toBe(30);
    const lateNow = at(2026, 12, 2, 12);
    const todays = planReminders({ ...base(lateNow), dailyDoneDate: localKey(lateNow) }).filter(
      (r) => localKey(r.at) === localKey(lateNow),
    );
    expect(todays.map((r) => r.kind)).toEqual(['gift_ready']);
    const claimed = planReminders({
      ...base(lateNow),
      dailyDoneDate: localKey(lateNow),
      lastGiftDate: localKey(lateNow),
    });
    expect(claimed.some((r) => localKey(r.at) === localKey(lateNow))).toBe(false);
  });

  it('comebacks after the horizon survive; inside it daily ready outranks them', () => {
    const now = at(2026, 12, 2, 9);
    const p = planReminders({ ...base(now), lastOpenAt: now });
    expect(p.filter((r) => r.kind === 'comeback').map((r) => r.step)).toEqual([3, 4]);
    expect(p.filter((r) => r.kind === 'comeback').length).toBeLessThanOrEqual(4);
  });

  it('record chase at 19:30 on the 3rd day after the last game', () => {
    const now = at(2026, 12, 5, 9);
    const today = localKey(now);
    const p = planReminders({
      ...base(now),
      bestScore: 900,
      lastGameAt: at(2026, 12, 2, 21),
      dailyDoneDate: today,
      lastGiftDate: today,
    });
    const chase = p.find((r) => localKey(r.at) === today);
    expect(chase?.kind).toBe('record_chase');
    expect([new Date(chase!.at).getHours(), new Date(chase!.at).getMinutes()]).toEqual([19, 30]);
  });

  it('respects the toggles', () => {
    const now = at(2026, 12, 2, 9);
    expect(
      planReminders({
        ...base(now),
        dailyEnabled: false,
        streakEnabled: false,
        streak: 5,
        lastDailyDate: localKey(at(2026, 12, 1)),
      }),
    ).toEqual([]);
  });

  it('keeps wall-clock times across a DST change', () => {
    const now = at(2026, 3, 27, 9); // Europe moves clocks forward on 29 March 2026
    const plan = planReminders(base(now));
    for (const r of plan) {
      const h = new Date(r.at).getHours();
      expect([10, 18, 19, 20]).toContain(h);
    }
    expect(new Date(atLocal(now, 3, 10, 30)).getHours()).toBe(10);
  });
});

describe('review prompt', () => {
  const c: ReviewContext = {
    now: 10e9,
    gamesPlayed: 12,
    newRecord: true,
    maxTier: 5,
    lastPromptAt: 0,
    promptCount: 0,
    lastAdAt: 0,
  };
  it('after a new best or a tier >= 9, from the 10th game', () => {
    expect(shouldAskForReview(c)).toBe(true);
    expect(shouldAskForReview({ ...c, newRecord: false, maxTier: 9 })).toBe(true);
    expect(shouldAskForReview({ ...c, newRecord: false })).toBe(false);
    expect(shouldAskForReview({ ...c, gamesPlayed: 9 })).toBe(false);
  });
  it('at most once per 60 days, 3 times total, never right after an ad', () => {
    expect(shouldAskForReview({ ...c, lastPromptAt: c.now - 59 * 86400_000, promptCount: 1 })).toBe(
      false,
    );
    expect(shouldAskForReview({ ...c, lastPromptAt: c.now - 61 * 86400_000, promptCount: 1 })).toBe(
      true,
    );
    expect(shouldAskForReview({ ...c, promptCount: 3 })).toBe(false);
    expect(shouldAskForReview({ ...c, lastAdAt: c.now - 5000 })).toBe(false);
  });
});
