// Local reminder plan (pure; the clock and state are passed in). Times are in
// the device's local time zone, so a fresh plan after a time-zone or DST
// change lands at the right wall-clock times. Rules (spec §16):
//  - streak_risk 20:00 on a day after a completed daily, streak >= 2, daily not done;
//  - daily_ready 10:30 on days the daily isn't done;
//  - gift_ready 18:00 on days the gift isn't claimed;
//  - record_chase 19:30 on the 3rd day after the last game (with a best score);
//  - comeback +24 h, +72 h, +7 d, +14 d after the last open, then stop;
//  - at most one per local day (priority in that order), never 22:00-08:00.

export type ReminderKind =
  'streak_risk' | 'daily_ready' | 'gift_ready' | 'record_chase' | 'comeback';

export interface Reminder {
  kind: ReminderKind;
  at: number;
  /** Deep link screen. */
  screen: 'daily' | 'home';
  /** comeback step 1..4 (picks the copy). */
  step?: number;
}

export interface PlanInput {
  now: number;
  streak: number;
  lastDailyDate: string | null;
  /** Local date of today's completed scored daily, if any. */
  dailyDoneDate: string | null;
  lastGiftDate: string | null;
  bestScore: number;
  lastGameAt: number;
  lastOpenAt: number;
  dailyEnabled: boolean;
  streakEnabled: boolean;
}

const PRIORITY: ReminderKind[] = [
  'streak_risk',
  'daily_ready',
  'gift_ready',
  'record_chase',
  'comeback',
];
export const HORIZON_DAYS = 7;
export const COMEBACK_OFFSETS_MS = [24, 72, 7 * 24, 14 * 24].map((h) => h * 3600_000);
export const QUIET_START_HOUR = 22;
export const QUIET_END_HOUR = 8;

export function localKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Local wall-clock time `hour:minute` on the day `dayOffset` days after `now`. */
export function atLocal(now: number, dayOffset: number, hour: number, minute: number): number {
  const d = new Date(now);
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + dayOffset,
    hour,
    minute,
    0,
    0,
  ).getTime();
}

export function inQuietHours(ms: number): boolean {
  const h = new Date(ms).getHours();
  return h >= QUIET_START_HOUR || h < QUIET_END_HOUR;
}

/** Moves a time out of quiet hours to the next 10:00. */
function outOfQuiet(ms: number): number {
  if (!inQuietHours(ms)) return ms;
  const d = new Date(ms);
  const sameDay = d.getHours() < QUIET_END_HOUR;
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + (sameDay ? 0 : 1),
    10,
    0,
    0,
    0,
  ).getTime();
}

function dayBefore(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return localKey(new Date(y, m - 1, d - 1, 12).getTime());
}

export function planReminders(p: PlanInput): Reminder[] {
  const candidates: Reminder[] = [];
  const todayKey = localKey(p.now);

  for (let day = 0; day < HORIZON_DAYS; day++) {
    const key = localKey(atLocal(p.now, day, 12, 0));
    const dailyDone = p.dailyDoneDate === key;
    if (
      p.streakEnabled &&
      p.streak >= 2 &&
      !dailyDone &&
      p.lastDailyDate !== null &&
      dayBefore(key) === p.lastDailyDate
    ) {
      candidates.push({ kind: 'streak_risk', at: atLocal(p.now, day, 20, 0), screen: 'daily' });
    }
    if (p.dailyEnabled && !dailyDone) {
      candidates.push({ kind: 'daily_ready', at: atLocal(p.now, day, 10, 30), screen: 'daily' });
    }
    if (p.dailyEnabled && !(day === 0 && p.lastGiftDate === todayKey)) {
      candidates.push({ kind: 'gift_ready', at: atLocal(p.now, day, 18, 0), screen: 'home' });
    }
  }
  if (p.dailyEnabled && p.bestScore > 0 && p.lastGameAt > 0) {
    candidates.push({ kind: 'record_chase', at: atLocal(p.lastGameAt, 3, 19, 30), screen: 'home' });
  }
  if (p.dailyEnabled && p.lastOpenAt > 0) {
    COMEBACK_OFFSETS_MS.forEach((offset, i) => {
      candidates.push({
        kind: 'comeback',
        at: outOfQuiet(p.lastOpenAt + offset),
        screen: 'home',
        step: i + 1,
      });
    });
  }

  // Future only, never in quiet hours, one per local day by priority.
  const byDay = new Map<string, Reminder>();
  for (const r of candidates) {
    if (r.at <= p.now || inQuietHours(r.at)) continue;
    const key = localKey(r.at);
    const current = byDay.get(key);
    if (!current || PRIORITY.indexOf(r.kind) < PRIORITY.indexOf(current.kind)) byDay.set(key, r);
  }
  return [...byDay.values()].sort((a, b) => a.at - b.at);
}
