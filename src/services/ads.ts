// Ads through AdMob with UMP consent (react-native-google-mobile-ads).
//  - Nothing ad-related loads before the player starts their 5th game.
//  - Then: UMP consent -> init only if canRequestAds -> preload one rewarded
//    and one interstitial, retrying with exponential backoff (cap 60 s).
//  - Debug builds use a mock ("TEST AD (mock)", 3 s); preview builds use
//    Google's test ids (EXPO_PUBLIC_ADS_USE_TEST_IDS=true); production uses
//    the real units. A release without unit ids gets no ads (warned).
// A full-screen ad is its own Activity: AppState reports background while it
// shows, so audio is held explicitly for the ad and resumed after it closes.

import { create } from 'zustand';

import { ECONOMY } from '@/config/economy';
import {
  canShowInterstitial,
  checkFreeCoins,
  recordFreeCoins,
  recordInterstitial,
  recordRewarded,
  type AdsState,
} from '@/game/adScheduler';
import { registerGameHooks, type RewardedPlacement } from '@/game/gameHooks';
import { useProgress } from '@/state/progressStore';
import { localDateKey } from '@/utils/date';
import { logger } from '@/utils/logger';

import { track } from './analytics';
import { holdAudio, releaseAudio } from './audio';

type AdsModule = typeof import('react-native-google-mobile-ads');
type RewardedAdT = import('react-native-google-mobile-ads').RewardedAd;
type InterstitialAdT = import('react-native-google-mobile-ads').InterstitialAd;

export type AdsMode = 'off' | 'mock' | 'test' | 'real';

const USE_TEST_IDS = process.env.EXPO_PUBLIC_ADS_USE_TEST_IDS === 'true';
const REWARDED_ID = process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID ?? '';
const INTERSTITIAL_ID = process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID ?? '';
const MAX_BACKOFF_MS = 60_000;
const MOCK_AD_SECONDS = 3;

function chooseMode(): AdsMode {
  if (__DEV__) return 'mock';
  if (USE_TEST_IDS) return 'test';
  if (REWARDED_ID && INTERSTITIAL_ID) return 'real';
  logger.warn('ads: production ad unit ids are missing; ads are disabled');
  return 'off';
}

interface AdsUiState {
  mode: AdsMode;
  started: boolean;
  /** Consent obtained and SDK ready (always true for the mock). */
  canRequest: boolean;
  privacyOptionsRequired: boolean;
  rewardedReady: boolean;
  interstitialReady: boolean;
  showing: boolean;
  /** Mock overlay: seconds left, or null when hidden. */
  mock: { kind: 'rewarded' | 'interstitial'; secondsLeft: number } | null;
}

export const useAds = create<AdsUiState>(() => ({
  mode: 'off',
  started: false,
  canRequest: false,
  privacyOptionsRequired: false,
  rewardedReady: false,
  interstitialReady: false,
  showing: false,
  mock: null,
}));

let Ads: AdsModule | null = null;
let rewarded: RewardedAdT | null = null;
let interstitial: InterstitialAdT | null = null;
const backoff = { rewarded: 1000, interstitial: 1000 };
const sessionStartedAt = Date.now();
/** Daily games never get interstitials. */
let lastGameDaily = false;

function updateAds(fn: (a: AdsState) => AdsState): void {
  useProgress.getState().updateAds(fn);
}

function setShowing(on: boolean): void {
  useAds.setState({ showing: on });
  if (on) holdAudio('ad');
  else releaseAudio('ad');
}

// ---- Real SDK ----

function loadRewarded(): void {
  if (!Ads || !useAds.getState().canRequest) return;
  const id = useAds.getState().mode === 'test' ? Ads.TestIds.REWARDED : REWARDED_ID;
  rewarded = Ads.RewardedAd.createForAdRequest(id);
  rewarded.addAdEventListener(Ads.RewardedAdEventType.LOADED, () => {
    backoff.rewarded = 1000;
    useAds.setState({ rewardedReady: true });
  });
  rewarded.addAdEventListener(Ads.AdEventType.ERROR, () => {
    track('ad_load_failed', { format: 'rewarded' });
    useAds.setState({ rewardedReady: false });
    setTimeout(loadRewarded, backoff.rewarded);
    backoff.rewarded = Math.min(backoff.rewarded * 2, MAX_BACKOFF_MS);
  });
  rewarded.load();
}

function loadInterstitial(): void {
  if (!Ads || !useAds.getState().canRequest) return;
  const id = useAds.getState().mode === 'test' ? Ads.TestIds.INTERSTITIAL : INTERSTITIAL_ID;
  interstitial = Ads.InterstitialAd.createForAdRequest(id);
  interstitial.addAdEventListener(Ads.AdEventType.LOADED, () => {
    backoff.interstitial = 1000;
    useAds.setState({ interstitialReady: true });
  });
  interstitial.addAdEventListener(Ads.AdEventType.ERROR, () => {
    track('ad_load_failed', { format: 'interstitial' });
    useAds.setState({ interstitialReady: false });
    setTimeout(loadInterstitial, backoff.interstitial);
    backoff.interstitial = Math.min(backoff.interstitial * 2, MAX_BACKOFF_MS);
  });
  interstitial.load();
}

async function startReal(): Promise<void> {
  // Required lazily: nothing ad-related loads before the 5th game.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Ads = require('react-native-google-mobile-ads') as AdsModule;
  const consent = await Ads.AdsConsent.gatherConsent();
  useAds.setState({
    privacyOptionsRequired:
      consent.privacyOptionsRequirementStatus ===
      Ads.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  });
  // Without consent, release builds show no ads at all.
  if (!consent.canRequestAds) return;
  const mobileAds = Ads.default();
  await mobileAds.setRequestConfiguration({
    maxAdContentRating: Ads.MaxAdContentRating.PG,
    tagForChildDirectedTreatment: false,
    tagForUnderAgeOfConsent: false,
  });
  await mobileAds.initialize();
  useAds.setState({ canRequest: true });
  loadRewarded();
  loadInterstitial();
}

/** Starts consent and the SDK. Called when the player starts their 5th game. */
export function startAds(): void {
  const s = useAds.getState();
  if (s.started) return;
  const mode = chooseMode();
  useAds.setState({ started: true, mode });
  if (mode === 'off') return;
  if (mode === 'mock') {
    useAds.setState({ canRequest: true, rewardedReady: true, interstitialReady: true });
    return;
  }
  startReal().catch((e) => logger.warn('ads: start failed', e));
}

/** Settings -> Ad privacy options (only offered when UMP requires it). */
export async function showPrivacyOptions(): Promise<void> {
  if (!Ads) return;
  try {
    const info = await Ads.AdsConsent.showPrivacyOptionsForm();
    if (info.canRequestAds && !useAds.getState().canRequest) await startReal();
  } catch (e) {
    logger.warn('ads: privacy options failed', e);
  }
}

// ---- Mock ----

function showMock(kind: 'rewarded' | 'interstitial'): Promise<boolean> {
  return new Promise((resolve) => {
    setShowing(true);
    let left = MOCK_AD_SECONDS;
    useAds.setState({ mock: { kind, secondsLeft: left } });
    const id = setInterval(() => {
      left -= 1;
      if (left > 0) {
        useAds.setState({ mock: { kind, secondsLeft: left } });
        return;
      }
      clearInterval(id);
      useAds.setState({ mock: null });
      setShowing(false);
      resolve(true);
    }, 1000);
  });
}

// ---- Showing ----

function noAdsOwned(): boolean {
  const e = useProgress.getState().entitlements;
  return e.noAds || e.vip;
}

/** Shows a rewarded ad; resolves true only if the reward was earned. */
export function showRewarded(): Promise<boolean> {
  const s = useAds.getState();
  if (!s.rewardedReady || s.showing) return Promise.resolve(false);
  if (s.mode === 'mock') return showMock('rewarded');
  const ad = rewarded;
  if (!Ads || !ad) return Promise.resolve(false);
  const A = Ads;
  return new Promise((resolve) => {
    let earned = false;
    useAds.setState({ rewardedReady: false });
    ad.addAdEventListener(A.RewardedAdEventType.EARNED_REWARD, () => {
      earned = true;
    });
    ad.addAdEventListener(A.AdEventType.CLOSED, () => {
      setShowing(false);
      loadRewarded();
      resolve(earned);
    });
    setShowing(true);
    ad.show().catch(() => {
      setShowing(false);
      loadRewarded();
      resolve(false);
    });
  });
}

export function showInterstitial(): Promise<boolean> {
  const s = useAds.getState();
  if (!s.interstitialReady || s.showing) return Promise.resolve(false);
  if (s.mode === 'mock') return showMock('interstitial');
  const ad = interstitial;
  if (!Ads || !ad) return Promise.resolve(false);
  const A = Ads;
  return new Promise((resolve) => {
    useAds.setState({ interstitialReady: false });
    ad.addAdEventListener(A.AdEventType.CLOSED, () => {
      setShowing(false);
      loadInterstitial();
      resolve(true);
    });
    setShowing(true);
    ad.show().catch(() => {
      setShowing(false);
      loadInterstitial();
      resolve(false);
    });
  });
}

/** Whether a rewarded placement can be offered right now. */
export function rewardedAvailable(p: RewardedPlacement): boolean {
  const s = useAds.getState();
  if (!s.canRequest || !s.rewardedReady || s.showing) return false;
  if (p === 'FREE_COINS')
    return checkFreeCoins(useProgress.getState().ads, Date.now(), localDateKey()).ok;
  return true;
}

export async function showRewardedFor(
  p: RewardedPlacement,
  onEarned: () => void,
): Promise<boolean> {
  if (!rewardedAvailable(p)) return false;
  track('ad_rewarded_requested', { placement: p });
  const earned = await showRewarded();
  updateAds((a) => recordRewarded(a, Date.now()));
  if (!earned) return false;
  track('ad_rewarded_earned', { placement: p });
  if (p === 'FREE_COINS') {
    updateAds((a) => recordFreeCoins(a, Date.now(), localDateKey()));
    useProgress.getState().addReward({ coins: ECONOMY.freeCoinsAdReward });
  }
  onEarned();
  return true;
}

let registered = false;

/** Connects ads to the game screen. Called after the first frame. */
export function initAds(): void {
  if (registered) return;
  registered = true;
  registerGameHooks({
    adShowing: () => useAds.getState().showing,
    rewardedAvailable,
    showRewarded: (p, onEarned) => void showRewardedFor(p, onEarned),
    onGameStart: (daily) => {
      lastGameDaily = daily;
      // gamesPlayed counts finished games: this one is number gamesPlayed + 1.
      if (useProgress.getState().gamesPlayed + 1 >= 5) startAds();
    },
    onGameOver: (info) => {
      if (!info.daily)
        updateAds((a) => ({ ...a, gamesSinceInterstitial: a.gamesSinceInterstitial + 1 }));
    },
    beforeRetryOrHome: (next) => {
      const p = useProgress.getState();
      const ok =
        useAds.getState().interstitialReady &&
        canShowInterstitial({
          now: Date.now(),
          gamesPlayed: p.gamesPlayed,
          sessionCount: p.sessionCount,
          sessionStartedAt,
          daily: lastGameDaily,
          noAds: noAdsOwned(),
          vip: p.entitlements.vip,
          ads: p.ads,
        });
      if (!ok) {
        next();
        return;
      }
      // Never block the player: continue whatever the ad does.
      void showInterstitial().then((shown) => {
        if (shown) {
          updateAds((a) => recordInterstitial(a, Date.now()));
          track('ad_interstitial_shown', {});
        }
        next();
      });
    },
  });
}
