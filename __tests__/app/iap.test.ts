import { initIap, purchase, restorePurchases, useIap } from '@/services/iap';
import { useProgress } from '@/state/progressStore';

jest.mock('@/services/firebase', () => ({ firebase: () => null, FIREBASE_ENABLED: false }));

describe('purchases in development without a RevenueCat key (mock)', () => {
  beforeAll(() => initIap());

  it('uses the TEST PURCHASE mock with prices', () => {
    expect(useIap.getState().mode).toBe('mock');
    expect(useIap.getState().products.coins_500.priceString).toBe('$0.99');
  });

  it('guest purchases are fulfilled on the device', async () => {
    const before = useProgress.getState().coins;
    expect(await purchase('coins_500')).toBe('ok');
    expect(useProgress.getState().coins).toBe(before + 500);
  });

  it('Remove Ads and VIP set entitlements', async () => {
    await purchase('remove_ads');
    await purchase('vip_monthly');
    expect(useProgress.getState().entitlements).toEqual({ noAds: true, vip: true });
    expect(await restorePurchases()).toBe(true);
  });
});
