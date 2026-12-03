import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { TIER_COUNT } from '@shared/sim';

import { ECONOMY, type Reward } from '@/config/economy';
import { payForBooster, type Booster, type PayResult } from '@/game/boosters';
import {
  applyReward,
  buyWithCoins,
  claimGift as claimGiftRule,
  claimVipDaily,
  coinsForGame,
  collectionReward,
  dailyReward,
  recordDailyPlayed,
  spendCoins as spendCoinsRule,
} from '@/game/economy';
import {
  applyGrant as applyGrantRule,
  type GrantInput,
  type PendingPurchase,
} from '@/game/fulfillment';
import {
  applyMissionEvents,
  claimChest as claimChestRule,
  claimMission as claimMissionRule,
  missionsFor,
  type MissionEvents,
} from '@/game/missions';
import { canUseTheme, checkThemeUnlock, themePrice, type UnlockCheck } from '@/render/themes';
import { localDateKey } from '@/utils/date';

import { PROGRESS_VERSION, migrateProgress } from './migrations';
import { jsonStorage } from './storage';

export interface ProgressState {
  schemaVersion: number;
  installDate: string;
  lastOpenAt: number;
  lastSeenAt: number;
  /** When the last game ended (reminder planning). */
  lastGameAt: number;
  sessionCount: number;
  gamesPlayed: number;
  bestScore: number;
  bestTier: number;
  discoveredTiers: boolean[];
  coins: number;
  hammers: number;
  shakes: number;
  rerolls: number;
  streak: number;
  bestStreak: number;
  lastDailyDate: string | null;
  /** Local date of today's scored daily attempt (used once the first drop is made). */
  dailyAttemptDate: string | null;
  dailyHistory: Record<string, { score: number; tier: number; verified: boolean }>;
  giftDayIndex: number;
  lastGiftDate: string | null;
  lastVipClaimDate: string | null;
  missions: {
    date: string | null;
    progress: Record<string, number>;
    claimed: string[];
    chestClaimed: boolean;
  };
  ownedThemes: string[];
  activeTheme: string;
  entitlements: { noAds: boolean; vip: boolean };
  processedTransactions: string[];
  /** Guest purchases whose payment is still pending (granted once it completes). */
  pendingPurchases: PendingPurchase[];
  /**
   * Random id of this install, written as claimedBy when it claims a server
   * grant, so a claim lost to a crash can be found and applied again.
   */
  installId: string;
  starterPackExpiresAt: number | null;
  starterPackPurchased: boolean;
  ads: {
    lastInterstitialAt: number;
    lastRewardedAt: number;
    gamesSinceInterstitial: number;
    freeCoinsClaimsToday: number;
    freeCoinsDate: string | null;
    lastFreeCoinsAt: number;
  };
  notifications: {
    asked: boolean;
    askedCount: number;
    granted: boolean;
    dailyEnabled: boolean;
    streakEnabled: boolean;
  };
  review: { lastPromptAt: number; promptCount: number };
  tutorialDone: boolean;
  sync: {
    accountUid: string | null;
    lastSyncedBalances: { coins: number; hammers: number; shakes: number; rerolls: number } | null;
    lastSyncAt: number;
  };
}

function createInstallId(now: number): string {
  return `${now.toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function defaultProgress(now: number = Date.now()): ProgressState {
  return {
    schemaVersion: PROGRESS_VERSION,
    installDate: localDateKey(new Date(now)),
    lastOpenAt: now,
    lastSeenAt: now,
    lastGameAt: 0,
    sessionCount: 0,
    gamesPlayed: 0,
    bestScore: 0,
    bestTier: 0,
    discoveredTiers: new Array<boolean>(TIER_COUNT).fill(false),
    coins: ECONOMY.startCoins,
    hammers: ECONOMY.startHammers,
    shakes: ECONOMY.startShakes,
    rerolls: ECONOMY.startRerolls,
    streak: 0,
    bestStreak: 0,
    lastDailyDate: null,
    dailyAttemptDate: null,
    dailyHistory: {},
    giftDayIndex: 0,
    lastGiftDate: null,
    lastVipClaimDate: null,
    missions: { date: null, progress: {}, claimed: [], chestClaimed: false },
    ownedThemes: ['classic'],
    activeTheme: 'classic',
    entitlements: { noAds: false, vip: false },
    processedTransactions: [],
    pendingPurchases: [],
    installId: createInstallId(now),
    starterPackExpiresAt: null,
    starterPackPurchased: false,
    ads: {
      lastInterstitialAt: 0,
      lastRewardedAt: 0,
      gamesSinceInterstitial: 0,
      freeCoinsClaimsToday: 0,
      freeCoinsDate: null,
      lastFreeCoinsAt: 0,
    },
    notifications: {
      asked: false,
      askedCount: 0,
      granted: false,
      dailyEnabled: true,
      streakEnabled: true,
    },
    review: { lastPromptAt: 0, promptCount: 0 },
    tutorialDone: false,
    sync: { accountUid: null, lastSyncedBalances: null, lastSyncAt: 0 },
  };
}

export interface GameResult {
  score: number;
  maxTier: number;
}

/** Pure reducer: records a finished game. Returns the patch to apply. */
export function applyGameResult(
  s: Pick<ProgressState, 'gamesPlayed' | 'bestScore' | 'bestTier'>,
  r: GameResult,
): { patch: Pick<ProgressState, 'gamesPlayed' | 'bestScore' | 'bestTier'>; newRecord: boolean } {
  const newRecord = r.score > s.bestScore;
  return {
    patch: {
      gamesPlayed: s.gamesPlayed + 1,
      bestScore: Math.max(s.bestScore, r.score),
      bestTier: Math.max(s.bestTier, r.maxTier),
    },
    newRecord,
  };
}

/** Pure reducer: marks a tier discovered. Returns null if already known. */
export function discoverTier(discovered: boolean[], tier: number): boolean[] | null {
  if (discovered[tier]) return null;
  const next = discovered.slice();
  next[tier] = true;
  return next;
}

/** Analytics callbacks (set by the analytics service; the store stays free of services). */
export const progressEvents: {
  onThemeUnlocked?: (id: string) => void;
  onMissionClaimed?: (id: string) => void;
  onDailyStarted?: (streak: number) => void;
  onNewTier?: (tier: number) => void;
} = {};

export interface GameOverInput {
  score: number;
  maxTier: number;
  merges: number;
  maxCombo: number;
  daily: boolean;
}

/** Theme granted for discovering all 11 fruits (500 coins if already owned). */
export const COLLECTION_THEME = 'mint';
export const COLLECTION_FALLBACK_COINS = 500;

interface ProgressActions {
  recordSessionStart: (now?: number) => void;
  /** Records a finished game; returns the record flag and coins earned. */
  recordGameOver: (r: GameOverInput) => { newRecord: boolean; coins: number };
  /**
   * A round left before game over (Restart from pause, New game on Home)
   * still counts as a game played. No score, best or coins are recorded.
   */
  recordAbandonedGame: (daily: boolean) => void;
  /** Marks a tier discovered; returns the coins granted, or null if known. */
  markDiscovered: (tier: number) => { coins: number; completed: boolean } | null;
  completeTutorial: () => void;
  addReward: (r: Reward) => void;
  spendCoins: (amount: number) => boolean;
  buyWithCoins: (price: number, reward: Reward) => boolean;
  payBooster: (b: Booster, usedThisGame: number) => PayResult;
  claimGift: (today: string, multiplier?: number) => Reward | null;
  claimVip: (today: string) => Reward | null;
  unlockTheme: (id: string) => UnlockCheck;
  setActiveTheme: (id: string) => boolean;
  startDailyAttempt: (today: string) => boolean;
  finishDaily: (
    today: string,
    score: number,
    tier: number,
    verified: boolean,
  ) => { reward: Reward; chest: boolean } | null;
  refreshMissions: (today: string) => void;
  missionEvents: (today: string, e: MissionEvents) => void;
  claimMission: (today: string, id: string) => number;
  claimChest: (today: string) => number;
  setEntitlements: (e: { noAds: boolean; vip: boolean }) => void;
  /** Applies a purchase grant once per transaction id. */
  applyGrant: (txId: string, grant: GrantInput) => boolean;
  updateAds: (fn: (a: ProgressState['ads']) => ProgressState['ads']) => void;
  setStarterPackExpiry: (at: number) => void;
  resetProgress: () => void;
}

const ACTION_KEYS = [
  'recordSessionStart',
  'recordGameOver',
  'recordAbandonedGame',
  'markDiscovered',
  'completeTutorial',
  'addReward',
  'spendCoins',
  'buyWithCoins',
  'payBooster',
  'claimGift',
  'claimVip',
  'unlockTheme',
  'setActiveTheme',
  'startDailyAttempt',
  'finishDaily',
  'refreshMissions',
  'missionEvents',
  'claimMission',
  'claimChest',
  'setEntitlements',
  'applyGrant',
  'updateAds',
  'setStarterPackExpiry',
  'resetProgress',
] as const;

export const useProgress = create<ProgressState & ProgressActions>()(
  persist(
    (set, get) => ({
      ...defaultProgress(),
      recordSessionStart: (now = Date.now()) =>
        set((s) => ({ sessionCount: s.sessionCount + 1, lastOpenAt: now, lastSeenAt: now })),
      recordGameOver: (r) => {
        const s = get();
        const { patch, newRecord } = applyGameResult(s, r);
        const coins = coinsForGame(r.score, newRecord, s.entitlements.vip);
        set({ ...patch, coins: s.coins + coins, lastGameAt: Date.now() });
        return { newRecord, coins };
      },
      recordAbandonedGame: (daily) =>
        set((s) => ({
          gamesPlayed: s.gamesPlayed + 1,
          lastGameAt: Date.now(),
          // Daily games never count toward interstitials (as at game over).
          ads: daily ? s.ads : { ...s.ads, gamesSinceInterstitial: s.ads.gamesSinceInterstitial + 1 },
        })),
      markDiscovered: (tier) => {
        const s = get();
        const next = discoverTier(s.discoveredTiers, tier);
        if (!next) return null;
        let coins = collectionReward(tier);
        const completed = next.every(Boolean);
        let ownedThemes = s.ownedThemes;
        if (completed) {
          if (ownedThemes.includes(COLLECTION_THEME)) coins += COLLECTION_FALLBACK_COINS;
          else ownedThemes = [...ownedThemes, COLLECTION_THEME];
        }
        set({
          discoveredTiers: next,
          bestTier: Math.max(s.bestTier, tier),
          coins: s.coins + coins,
          ownedThemes,
        });
        progressEvents.onNewTier?.(tier);
        return { coins, completed };
      },
      completeTutorial: () => set({ tutorialDone: true }),
      addReward: (r) => set((s) => applyReward(s, r)),
      spendCoins: (amount) => {
        const next = spendCoinsRule(get(), amount);
        if (!next) return false;
        set(next);
        return true;
      },
      buyWithCoins: (price, reward) => {
        const next = buyWithCoins(get(), price, reward);
        if (!next) return false;
        set(next);
        return true;
      },
      payBooster: (b, used) => {
        const res = payForBooster(get(), b, used);
        if (res.ok) set(res.patch);
        return res;
      },
      claimGift: (today, multiplier = 1) => {
        const res = claimGiftRule(get(), today, multiplier);
        if (!res) return null;
        set(res.patch);
        return res.reward;
      },
      claimVip: (today) => {
        const res = claimVipDaily(get(), today);
        if (!res) return null;
        set(res.patch);
        return res.reward;
      },
      unlockTheme: (id) => {
        const s = get();
        const check = checkThemeUnlock(s, id);
        if (check !== 'ok') return check;
        set({
          coins: s.coins - (themePrice(id) ?? 0),
          ownedThemes: [...s.ownedThemes, id],
          activeTheme: id,
        });
        progressEvents.onThemeUnlocked?.(id);
        return 'ok';
      },
      setActiveTheme: (id) => {
        if (!canUseTheme(get(), id)) return false;
        set({ activeTheme: id });
        return true;
      },
      startDailyAttempt: (today) => {
        const s = get();
        if (s.dailyAttemptDate === today) return false;
        const streak = recordDailyPlayed(s, today);
        set({ dailyAttemptDate: today, ...(streak ?? {}) });
        progressEvents.onDailyStarted?.(streak?.streak ?? s.streak);
        return true;
      },
      finishDaily: (today, score, tier, verified) => {
        const s = get();
        const prev = s.dailyHistory[today];
        const entry = {
          score: Math.max(prev?.score ?? 0, score),
          tier: Math.max(prev?.tier ?? 0, tier),
          verified: verified || (prev?.verified ?? false),
        };
        const history = { ...s.dailyHistory, [today]: entry };
        if (prev) {
          set({ dailyHistory: history });
          return null;
        }
        const res = dailyReward(s.streak);
        set({ dailyHistory: history, ...applyReward(s, res.reward) });
        return res;
      },
      refreshMissions: (today) => {
        const m = missionsFor(get().missions, today);
        if (m !== get().missions) set({ missions: m });
      },
      missionEvents: (today, e) => {
        const m = applyMissionEvents(missionsFor(get().missions, today), e);
        if (m !== get().missions) set({ missions: m });
      },
      claimMission: (today, id) => {
        const res = claimMissionRule(missionsFor(get().missions, today), id);
        if (!res) return 0;
        set((s) => ({ missions: res.missions, coins: s.coins + res.coins }));
        progressEvents.onMissionClaimed?.(id);
        return res.coins;
      },
      claimChest: (today) => {
        const res = claimChestRule(missionsFor(get().missions, today));
        if (!res) return 0;
        set((s) => ({ missions: res.missions, coins: s.coins + res.coins }));
        return res.coins;
      },
      setEntitlements: (e) =>
        set((s) => ({
          entitlements: e,
          activeTheme:
            s.activeTheme === 'gold' && !e.vip && !s.ownedThemes.includes('gold')
              ? 'classic'
              : s.activeTheme,
        })),
      applyGrant: (txId, grant) => {
        const patch = applyGrantRule(get(), txId, grant);
        if (!patch) return false;
        set(patch);
        return true;
      },
      updateAds: (fn) => set((s) => ({ ads: fn(s.ads) })),
      setStarterPackExpiry: (at) =>
        set((s) => (s.starterPackExpiresAt === null ? { starterPackExpiresAt: at } : s)),
      resetProgress: () => {
        const keep = get();
        set({
          ...defaultProgress(),
          // Purchases and the account link are not progress.
          entitlements: keep.entitlements,
          processedTransactions: keep.processedTransactions,
          pendingPurchases: keep.pendingPurchases,
          installId: keep.installId,
          starterPackPurchased: keep.starterPackPurchased,
          starterPackExpiresAt: keep.starterPackExpiresAt,
          ads: keep.ads,
          sync: keep.sync,
          tutorialDone: true,
        });
      },
    }),
    {
      name: 'mergely.progress',
      version: PROGRESS_VERSION,
      storage: jsonStorage,
      partialize: (s) => {
        const data: Record<string, unknown> = { ...s };
        for (const k of ACTION_KEYS) delete data[k];
        return data as unknown as ProgressState;
      },
      migrate: (persisted, version) => migrateProgress(persisted, version, defaultProgress()),
    },
  ),
);

/**
 * Writes the progress store to AsyncStorage now and waits for it. The persist
 * middleware writes on every change but does not await it; a server grant
 * that was claimed must reach storage before the app can die.
 */
export async function flushProgress(): Promise<void> {
  const { name, storage, version, partialize } = useProgress.persist.getOptions();
  if (name === undefined || storage === undefined || partialize === undefined) return;
  await storage.setItem(name, { state: partialize(useProgress.getState()), version });
}
