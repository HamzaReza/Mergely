import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { TIER_COUNT } from '@shared/sim';
import { localDateKey } from '@/utils/date';

import { PROGRESS_VERSION, migrateProgress } from './migrations';
import { jsonStorage } from './storage';

export interface ProgressState {
  schemaVersion: number;
  installDate: string;
  lastOpenAt: number;
  lastSeenAt: number;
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

/** Economy starting values live in src/config/economy.ts from Phase 2. */
export function defaultProgress(now: number = Date.now()): ProgressState {
  return {
    schemaVersion: PROGRESS_VERSION,
    installDate: localDateKey(new Date(now)),
    lastOpenAt: now,
    lastSeenAt: now,
    sessionCount: 0,
    gamesPlayed: 0,
    bestScore: 0,
    bestTier: 0,
    discoveredTiers: new Array<boolean>(TIER_COUNT).fill(false),
    coins: 100,
    hammers: 2,
    shakes: 2,
    rerolls: 2,
    streak: 0,
    bestStreak: 0,
    lastDailyDate: null,
    dailyHistory: {},
    giftDayIndex: 0,
    lastGiftDate: null,
    lastVipClaimDate: null,
    missions: { date: null, progress: {}, claimed: [], chestClaimed: false },
    ownedThemes: ['classic'],
    activeTheme: 'classic',
    entitlements: { noAds: false, vip: false },
    processedTransactions: [],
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

interface ProgressActions {
  recordSessionStart: (now?: number) => void;
  recordGameOver: (r: GameResult) => { newRecord: boolean };
  markDiscovered: (tier: number) => boolean;
  completeTutorial: () => void;
}

export const useProgress = create<ProgressState & ProgressActions>()(
  persist(
    (set, get) => ({
      ...defaultProgress(),
      recordSessionStart: (now = Date.now()) =>
        set((s) => ({ sessionCount: s.sessionCount + 1, lastOpenAt: now, lastSeenAt: now })),
      recordGameOver: (r) => {
        const { patch, newRecord } = applyGameResult(get(), r);
        set(patch);
        return { newRecord };
      },
      markDiscovered: (tier) => {
        const next = discoverTier(get().discoveredTiers, tier);
        if (!next) return false;
        set({ discoveredTiers: next, bestTier: Math.max(get().bestTier, tier) });
        return true;
      },
      completeTutorial: () => set({ tutorialDone: true }),
    }),
    {
      name: 'mergely.progress',
      version: PROGRESS_VERSION,
      storage: jsonStorage,
      partialize: (s) => {
        const {
          recordSessionStart: _a,
          recordGameOver: _b,
          markDiscovered: _c,
          completeTutorial: _d,
          ...data
        } = s;
        return data;
      },
      migrate: (persisted, version) => migrateProgress(persisted, version, defaultProgress()),
    },
  ),
);
