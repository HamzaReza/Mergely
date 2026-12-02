// AdMob show failures: an ERROR event while an ad is up must settle the show
// (the ad never sends CLOSED), release the audio hold and load the next ad.

import { useProgress } from '@/state/progressStore';

jest.mock('@/services/audio', () => ({ holdAudio: jest.fn(), releaseAudio: jest.fn() }));

type Handler = (payload?: unknown) => void;
interface FakeAd {
  kind: string;
  handlers: Map<string, Handler[]>;
  load: jest.Mock;
  show: jest.Mock;
  emit: (type: string, payload?: unknown) => void;
}
const mockCreated: FakeAd[] = [];

function mockFakeAd(kind: string): FakeAd {
  const handlers = new Map<string, Handler[]>();
  const ad: FakeAd = {
    kind,
    handlers,
    load: jest.fn(),
    show: jest.fn(() => Promise.resolve()),
    emit: (type, payload) => (handlers.get(type) ?? []).forEach((h) => h(payload)),
  };
  Object.assign(ad, {
    addAdEventListener: (type: string, h: Handler) => {
      handlers.set(type, [...(handlers.get(type) ?? []), h]);
      return () => undefined;
    },
  });
  mockCreated.push(ad);
  return ad;
}

const mockConsent = {
  requestInfoUpdate: jest.fn(() => Promise.reject(new Error('offline'))),
  loadAndShowConsentFormIfRequired: jest.fn(() => Promise.reject(new Error('offline'))),
  getConsentInfo: jest.fn(() =>
    Promise.resolve({ canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' }),
  ),
  showPrivacyOptionsForm: jest.fn(),
};

jest.mock('react-native-google-mobile-ads', () => ({
  __esModule: true,
  default: () => ({
    setRequestConfiguration: jest.fn(() => Promise.resolve()),
    initialize: jest.fn(() => Promise.resolve()),
  }),
  AdsConsent: mockConsent,
  AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED' },
  MaxAdContentRating: { PG: 'PG' },
  TestIds: { REWARDED: 'test-rewarded', INTERSTITIAL: 'test-interstitial' },
  AdEventType: { LOADED: 'loaded', ERROR: 'error', CLOSED: 'closed' },
  RewardedAdEventType: { LOADED: 'rewarded_loaded', EARNED_REWARD: 'rewarded_earned' },
  RewardedAd: { createForAdRequest: () => mockFakeAd('rewarded') },
  InterstitialAd: { createForAdRequest: () => mockFakeAd('interstitial') },
}));

// Test ad units (a preview build): read when the module loads.
process.env.EXPO_PUBLIC_ADS_USE_TEST_IDS = 'true';
type Ads = typeof import('@/services/ads');
let ads: Ads;
let audio: { holdAudio: jest.Mock; releaseAudio: jest.Mock };

const flush = () => new Promise((r) => setTimeout(r, 0));
const latest = (kind: string) => mockCreated.filter((a) => a.kind === kind).at(-1)!;
const g = globalThis as { __DEV__?: boolean };
const dev = g.__DEV__;

beforeAll(async () => {
  g.__DEV__ = false; // not the debug mock
  ads = require('@/services/ads') as Ads;
  audio = require('@/services/audio');
  useProgress.setState({ entitlements: { noAds: false, vip: false } });
  ads.startAds();
  for (let i = 0; i < 5; i++) await flush();
});

afterAll(() => {
  g.__DEV__ = dev;
});

describe('consent offline', () => {
  it('falls back to the stored consent when the info update and form fail', () => {
    expect(mockConsent.getConsentInfo).toHaveBeenCalled();
    expect(ads.useAds.getState().canRequest).toBe(true);
    expect(ads.useAds.getState().privacyOptionsRequired).toBe(true);
  });
});

describe('a show that fails with an ERROR event', () => {
  it('rewarded: resolves false, clears showing, releases audio, loads the next ad', async () => {
    const ad = latest('rewarded');
    ad.emit('rewarded_loaded');
    expect(ads.useAds.getState().rewardedReady).toBe(true);
    const shown = ads.showRewarded();
    expect(ads.useAds.getState().showing).toBe(true);
    expect(audio.holdAudio).toHaveBeenCalledWith('ad');
    ad.emit('error', { code: 'show-failed' });
    await expect(shown).resolves.toBe(false);
    expect(ads.useAds.getState().showing).toBe(false);
    expect(audio.releaseAudio).toHaveBeenCalledWith('ad');
    expect(latest('rewarded')).not.toBe(ad);
    expect(latest('rewarded').load).toHaveBeenCalled();
  });

  it('interstitial: resolves false so the caller continues', async () => {
    const ad = latest('interstitial');
    ad.emit('loaded');
    const shown = ads.showInterstitial();
    ad.emit('error', { code: 'show-failed' });
    await expect(shown).resolves.toBe(false);
    expect(ads.useAds.getState().showing).toBe(false);
    // A late CLOSED from the failed ad changes nothing.
    ad.emit('closed');
    expect(ads.useAds.getState().showing).toBe(false);
  });

  it('a rejected show() settles too; a normal close still reports shown', async () => {
    const ad = latest('interstitial');
    ad.emit('loaded');
    ad.show.mockReturnValueOnce(Promise.reject(new Error('no activity')));
    await expect(ads.showInterstitial()).resolves.toBe(false);

    const next = latest('interstitial');
    next.emit('loaded');
    const shown = ads.showInterstitial();
    next.emit('closed');
    await expect(shown).resolves.toBe(true);
  });

  it('a load ERROR (no show running) only retries the load', () => {
    const ad = latest('rewarded');
    ad.emit('error', { code: 'no-fill' });
    expect(ads.useAds.getState().rewardedReady).toBe(false);
    expect(ads.useAds.getState().showing).toBe(false);
  });
});

describe('privacy options', () => {
  it('a withdrawal stops ads and refreshes privacyOptionsRequired', async () => {
    mockConsent.showPrivacyOptionsForm.mockResolvedValueOnce({
      canRequestAds: false,
      privacyOptionsRequirementStatus: 'NOT_REQUIRED',
    });
    await ads.showPrivacyOptions();
    const s = ads.useAds.getState();
    expect(s.canRequest).toBe(false);
    expect(s.rewardedReady).toBe(false);
    expect(s.interstitialReady).toBe(false);
    expect(s.privacyOptionsRequired).toBe(false);
    await expect(ads.showRewarded()).resolves.toBe(false);
  });
});
