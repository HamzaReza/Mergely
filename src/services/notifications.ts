// Scheduled local reminders (expo-notifications; no remote push). Permission is
// never asked at launch: a soft prompt after the 3rd finished game, once more
// after the 15th if dismissed; the system dialog only after "Remind me".
// On every foreground and relevant change: cancel everything and schedule the
// plan from notificationPlanner (strings localized at scheduling time).
// The OS permission is re-read at start and on every foreground (it can change
// in Android settings); once Android will no longer show its dialog
// (canAskAgain false) the soft prompt is not offered.

import * as Notifications from 'expo-notifications';
import { AndroidImportance, type NotificationResponse } from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';

import { planReminders, type Reminder } from '@/game/notificationPlanner';
import i18n from '@/i18n';
import { useProgress } from '@/state/progressStore';
import { useSettings } from '@/state/settingsStore';
import { logger } from '@/utils/logger';

export const CHANNEL_ID = 'reminders';
export const FIRST_PROMPT_AFTER_GAMES = 3;
export const SECOND_PROMPT_AFTER_GAMES = 15;

/** Foreground banners are suppressed while a game is on screen. */
let inGame = false;
export function setInGame(on: boolean): void {
  inGame = on;
}

interface PermissionState {
  /** The OS permission has been read at least once this session. */
  known: boolean;
  /** Android still shows its dialog when asked. */
  canAskAgain: boolean;
}

/** Not persisted: read from the OS at start and on every foreground. */
export const useNotificationPermission = create<PermissionState>(() => ({
  known: false,
  canAskAgain: true,
}));

export function shouldOfferPrompt(
  n: { asked: boolean; askedCount: number; granted: boolean },
  gamesPlayed: number,
  permission: PermissionState = { known: true, canAskAgain: true },
): boolean {
  // Never before the permission was read, nor when Android would not prompt.
  if (n.granted || !permission.known || !permission.canAskAgain) return false;
  if (n.askedCount === 0) return gamesPlayed >= FIRST_PROMPT_AFTER_GAMES;
  if (n.askedCount === 1) return gamesPlayed >= SECOND_PROMPT_AFTER_GAMES;
  return false;
}

function copyFor(r: Reminder): { title: string; body: string } {
  const p = useProgress.getState();
  const t = i18n.t.bind(i18n);
  switch (r.kind) {
    case 'streak_risk':
      return { title: 'Mergely', body: t('notifications.streakRisk', { count: p.streak }) };
    case 'daily_ready':
      return { title: 'Mergely', body: t('notifications.dailyReady') };
    case 'gift_ready':
      return { title: 'Mergely', body: t('notifications.giftReady') };
    case 'record_chase':
      return {
        title: 'Mergely',
        body: t('notifications.recordChase', {
          score: new Intl.NumberFormat(i18n.language).format(p.bestScore),
        }),
      };
    default:
      return { title: 'Mergely', body: t(`notifications.comeback${r.step ?? 1}`) };
  }
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Reminders',
    importance: AndroidImportance.DEFAULT,
    lightColor: '#E8590C',
  });
}

let rescheduling: Promise<void> | null = null;

export function reschedule(): Promise<void> {
  if (rescheduling) return rescheduling;
  rescheduling = (async () => {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      const p = useProgress.getState();
      const enabled = useSettings.getState().notifications;
      if (!enabled || !p.notifications.granted) return;
      await ensureChannel();
      const plan = planReminders({
        now: Date.now(),
        streak: p.streak,
        lastDailyDate: p.lastDailyDate,
        dailyDoneDate: p.dailyAttemptDate,
        lastGiftDate: p.lastGiftDate,
        bestScore: p.bestScore,
        lastGameAt: p.lastGameAt,
        lastOpenAt: p.lastOpenAt,
        dailyEnabled: p.notifications.dailyEnabled,
        streakEnabled: p.notifications.streakEnabled,
      });
      for (const r of plan) {
        await Notifications.scheduleNotificationAsync({
          content: {
            ...copyFor(r),
            data: { url: `mergely://${r.screen === 'daily' ? 'daily' : ''}` },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: r.at,
            channelId: CHANNEL_ID,
          },
        });
      }
    } catch (e) {
      logger.warn('notifications: reschedule failed', e);
    } finally {
      rescheduling = null;
    }
  })();
  return rescheduling;
}

/** After "Remind me" in the soft prompt: the system permission dialog. */
export async function requestPermission(): Promise<boolean> {
  try {
    await ensureChannel();
    const res = await Notifications.requestPermissionsAsync();
    useNotificationPermission.setState({ known: true, canAskAgain: res.canAskAgain });
    useProgress.setState((s) => ({
      notifications: {
        ...s.notifications,
        asked: true,
        askedCount: s.notifications.askedCount + 1,
        granted: res.granted,
      },
    }));
    if (res.granted) void reschedule();
    return res.granted;
  } catch (e) {
    logger.warn('notifications: permission failed', e);
    return false;
  }
}

export function dismissPrompt(): void {
  useProgress.setState((s) => ({
    notifications: { ...s.notifications, asked: true, askedCount: s.notifications.askedCount + 1 },
  }));
}

/** Reads the OS permission into progress (granted) and the session store (canAskAgain). */
export async function syncPermission(): Promise<void> {
  try {
    const p = await Notifications.getPermissionsAsync();
    useNotificationPermission.setState({ known: true, canAskAgain: p.canAskAgain });
    if (useProgress.getState().notifications.granted !== p.granted)
      useProgress.setState((s) => ({ notifications: { ...s.notifications, granted: p.granted } }));
  } catch (e) {
    logger.warn('notifications: permission read failed', e);
  }
}

/** Each tap is routed once (a cold-start tap can also reach the listener). */
const handledResponses = new Set<string>();

function takeUrl(response: NotificationResponse): string | null {
  const key = `${response.notification.request.identifier}@${response.notification.date}`;
  if (handledResponses.has(key)) return null;
  handledResponses.add(key);
  const url = response.notification.request.content.data?.url;
  return typeof url === 'string' ? url : null;
}

/**
 * The tap that launched the app (cold start) is not delivered to the response
 * listener, which is added after the first frame: read it once and clear it.
 */
function readLaunchResponse(): NotificationResponse | null {
  try {
    const response = Notifications.getLastNotificationResponse();
    if (response) Notifications.clearLastNotificationResponse();
    return response;
  } catch (e) {
    logger.warn('notifications: reading the launch tap failed', e);
    return null;
  }
}

let started = false;

export function initNotifications(onOpen: (url: string) => void): void {
  if (started) return;
  started = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: !inGame,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  Notifications.addNotificationResponseReceivedListener((response) => {
    const url = takeUrl(response);
    if (url !== null) onOpen(url);
  });
  const launch = readLaunchResponse();
  const launchUrl = launch ? takeUrl(launch) : null;
  if (launchUrl !== null) onOpen(launchUrl);
  // Keep the stored permission in sync (it can change in Android settings).
  const refresh = () => void syncPermission().then(() => reschedule());
  refresh();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') refresh();
  });
  let timer: ReturnType<typeof setTimeout> | null = null;
  const later = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void reschedule(), 2000);
  };
  useProgress.subscribe((s, prev) => {
    if (
      s.dailyAttemptDate !== prev.dailyAttemptDate ||
      s.lastGiftDate !== prev.lastGiftDate ||
      s.lastGameAt !== prev.lastGameAt
    )
      later();
  });
  useSettings.subscribe((s, prev) => {
    if (s.notifications !== prev.notifications) later();
  });
}
