import { AppState } from 'react-native';

import type { AuthListener } from '@/services/auth';
import { useAuth } from '@/state/authStore';
import { useProgress } from '@/state/progressStore';

jest.mock('@/services/firebase', () => ({ firebase: () => null, FIREBASE_ENABLED: false }));

const mockAuthListeners: AuthListener[] = [];
jest.mock('@/services/auth', () => ({
  onAuthChange: (l: AuthListener) => {
    mockAuthListeners.push(l);
    return () => undefined;
  },
}));

const mockInfo = (
  transactions: { id: string; product: string; date: string }[] = [],
): Record<string, unknown> => ({
  entitlements: { active: {} },
  nonSubscriptionTransactions: transactions.map((t) => ({
    transactionIdentifier: t.id,
    productIdentifier: t.product,
    purchaseDate: t.date,
  })),
});

const mockPurchases = {
  setLogHandler: jest.fn(),
  configure: jest.fn(),
  addCustomerInfoUpdateListener: jest.fn(),
  getCustomerInfo: jest.fn(() => Promise.resolve(mockInfo())),
  getOfferings: jest.fn(() =>
    Promise.resolve({
      all: {
        default: {
          availablePackages: ['coins_500', 'coins_1500'].map((identifier) => ({
            product: { identifier, priceString: '$1' },
          })),
        },
      },
      current: null,
    }),
  ),
  logIn: jest.fn(),
  logOut: jest.fn(() => Promise.resolve(mockInfo())),
  isAnonymous: jest.fn(() => Promise.resolve(false)),
  purchasePackage: jest.fn(),
  restorePurchases: jest.fn(),
};
jest.mock('react-native-purchases', () => ({ __esModule: true, default: mockPurchases }));

// The key is read when the module loads, so it is set before requiring it.
process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY = 'test_key';
type Iap = typeof import('@/services/iap');
let iap: Iap;
const appStateHandlers: ((s: string) => void)[] = [];

const flush = () => new Promise((r) => setTimeout(r, 0));
const user = { uid: 'uid1', displayName: null, email: null, emailVerified: false };

function signIn(): void {
  useAuth.getState().set({ status: 'signedIn', user });
  for (const l of mockAuthListeners) l(user, null);
}

function signOut(): void {
  useAuth.getState().set({ status: 'guest', user: null });
  for (const l of mockAuthListeners) l(null, user);
}

function foreground(): void {
  for (const h of appStateHandlers) h('active');
}

const buyOk = (id: string) =>
  mockPurchases.purchasePackage.mockResolvedValueOnce({
    customerInfo: mockInfo(),
    transaction: { transactionIdentifier: id, productIdentifier: 'coins_500', purchaseDate: '' },
  });

beforeAll(async () => {
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandlers.push(handler as (s: string) => void);
    return { remove: () => undefined };
  });
  iap = require('@/services/iap') as Iap;
  iap.initIap();
  await flush();
  expect(iap.useIap.getState().mode).toBe('real');
  expect(mockPurchases.setLogHandler).toHaveBeenCalled();
});

afterEach(() => {
  signOut();
  useProgress.setState({ pendingPurchases: [] });
});

describe('server fulfilment waits for RevenueCat logIn', () => {
  it('fulfils on the device while logIn has not succeeded, then retries logIn on foreground', async () => {
    mockPurchases.logIn.mockRejectedValueOnce(new Error('offline'));
    signIn();
    await flush();
    expect(iap.useIap.getState().linkedUid).toBeNull();
    expect(iap.serverFulfils()).toBe(false);

    const before = useProgress.getState().coins;
    buyOk('GPA.offline');
    expect(await iap.purchase('coins_500')).toBe('ok');
    expect(useProgress.getState().coins).toBe(before + 500);

    mockPurchases.logIn.mockResolvedValueOnce({ customerInfo: mockInfo(), created: false });
    foreground();
    await flush();
    expect(mockPurchases.logIn).toHaveBeenLastCalledWith('uid1');
    expect(iap.useIap.getState().linkedUid).toBe('uid1');
    expect(iap.serverFulfils()).toBe(true);
  });

  it('once linked, the server grants: nothing is added on the device', async () => {
    mockPurchases.logIn.mockResolvedValueOnce({ customerInfo: mockInfo(), created: false });
    signIn();
    await flush();
    const before = useProgress.getState().coins;
    buyOk('GPA.linked');
    expect(await iap.purchase('coins_500')).toBe('ok');
    expect(useProgress.getState().coins).toBe(before);
  });

  it('sign-out unlinks', async () => {
    mockPurchases.logIn.mockResolvedValueOnce({ customerInfo: mockInfo(), created: false });
    signIn();
    await flush();
    signOut();
    await flush();
    expect(iap.useIap.getState().linkedUid).toBeNull();
    expect(iap.serverFulfils()).toBe(false);
  });
});

describe('pending payments (guest)', () => {
  const now = () => new Date().toISOString();

  it('a PAYMENT_PENDING rejection is pending, not failed, and grants nothing yet', async () => {
    const before = useProgress.getState().coins;
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '20', userCancelled: false });
    expect(await iap.purchase('coins_1500')).toBe('pending');
    expect(useProgress.getState().coins).toBe(before);
    expect(useProgress.getState().pendingPurchases.map((p) => p.productId)).toEqual([
      'coins_1500',
    ]);
  });

  it('grants once when customer info later lists the completed transaction', async () => {
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '20', userCancelled: false });
    await iap.purchase('coins_1500');
    const before = useProgress.getState().coins;
    const listener = mockPurchases.addCustomerInfoUpdateListener.mock.calls[0][0] as (
      info: unknown,
    ) => void;
    const info = mockInfo([{ id: 'GPA.pending', product: 'coins_1500', date: now() }]);
    listener(info);
    expect(useProgress.getState().coins).toBe(before + 1500);
    expect(useProgress.getState().pendingPurchases).toEqual([]);
    listener(info);
    expect(useProgress.getState().coins).toBe(before + 1500);
  });

  it('never grants store history that is not a pending purchase', async () => {
    const before = useProgress.getState().coins;
    const listener = mockPurchases.addCustomerInfoUpdateListener.mock.calls[0][0] as (
      info: unknown,
    ) => void;
    listener(mockInfo([{ id: 'GPA.old', product: 'coins_500', date: now() }]));
    expect(useProgress.getState().coins).toBe(before);

    // Pending for coins_1500, but the transaction is from days before it started.
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '20', userCancelled: false });
    await iap.purchase('coins_1500');
    const old = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    listener(mockInfo([{ id: 'GPA.older', product: 'coins_1500', date: old }]));
    expect(useProgress.getState().coins).toBe(before);
  });

  it('other errors still fail', async () => {
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '2', userCancelled: false });
    expect(await iap.purchase('coins_500')).toBe('failed');
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: '1', userCancelled: true });
    expect(await iap.purchase('coins_500')).toBe('cancelled');
  });
});
