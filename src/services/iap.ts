// In-app purchases through RevenueCat (react-native-purchases).
//  - real: RevenueCat, configured lazily after the first frame;
//  - mock: development without a key ("TEST PURCHASE", fulfilled on device);
//  - unavailable: a release build without a key (the Shop says so; nothing crashes).
// Entitlements (no_ads, vip) always come from RevenueCat customer info.
// Signed-in players are fulfilled by the server (grants.ts); guests here.

import { AppState, Linking } from 'react-native';
import { create } from 'zustand';

import { OFFERING_ID, PRODUCTS, productFromStoreId } from '@shared/products';

import { PLAY_SUBSCRIPTIONS_URL, USE_SERVER_FUNCTIONS } from '@/config/constants';
import { grantForProduct } from '@/game/fulfillment';
import { useAuth } from '@/state/authStore';
import { useProgress } from '@/state/progressStore';
import { logger } from '@/utils/logger';

import { track } from './analytics';
import { onAuthChange } from './auth';

type PurchasesModule = typeof import('react-native-purchases').default;
type CustomerInfo = import('react-native-purchases').CustomerInfo;
type PurchasesPackage = import('react-native-purchases').PurchasesPackage;

export type IapMode = 'real' | 'mock' | 'unavailable';

export interface ShopProduct {
  id: string;
  priceString: string;
}

interface IapState {
  mode: IapMode;
  ready: boolean;
  products: Record<string, ShopProduct>;
  busy: boolean;
}

export const useIap = create<IapState>(() => ({
  mode: 'unavailable',
  ready: false,
  products: {},
  busy: false,
}));

const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '';
const RESYNC_THROTTLE_MS = 60_000;

/** Prices shown by the development mock. */
const MOCK_PRICES: Record<string, string> = {
  coins_500: '$0.99',
  coins_1500: '$2.49',
  coins_4000: '$5.99',
  remove_ads: '$2.99',
  starter_pack: '$1.99',
  vip_weekly: '$1.99',
  vip_monthly: '$5.99',
};

let Purchases: PurchasesModule | null = null;
const packages = new Map<string, PurchasesPackage>();
let lastSync = 0;
/** Mock entitlements (development only). */
const mockOwned = new Set<string>();

function applyCustomerInfo(info: CustomerInfo): void {
  const active = info.entitlements.active;
  useProgress
    .getState()
    .setEntitlements({ noAds: Boolean(active.no_ads), vip: Boolean(active.vip) });
  // Starter Pack is a one-time product: restoring it gives back its theme (coins are consumed).
  const starter = info.nonSubscriptionTransactions.some(
    (t) => productFromStoreId(t.productIdentifier)?.id === 'starter_pack',
  );
  if (starter) {
    const s = useProgress.getState();
    if (!s.ownedThemes.includes('aurora') || !s.starterPackPurchased) {
      useProgress.setState({
        ownedThemes: s.ownedThemes.includes('aurora')
          ? s.ownedThemes
          : [...s.ownedThemes, 'aurora'],
        starterPackPurchased: true,
      });
    }
  }
}

async function loadOfferings(): Promise<void> {
  if (!Purchases) return;
  const offerings = await Purchases.getOfferings();
  const offering = offerings.all[OFFERING_ID] ?? offerings.current;
  const products: Record<string, ShopProduct> = {};
  packages.clear();
  for (const pkg of offering?.availablePackages ?? []) {
    const p = productFromStoreId(pkg.product.identifier);
    if (!p) continue;
    packages.set(p.id, pkg);
    products[p.id] = { id: p.id, priceString: pkg.product.priceString };
  }
  useIap.setState({ products, ready: true });
}

async function resync(force = false): Promise<void> {
  if (!Purchases) return;
  const now = Date.now();
  if (!force && now - lastSync < RESYNC_THROTTLE_MS) return;
  lastSync = now;
  try {
    applyCustomerInfo(await Purchases.getCustomerInfo());
  } catch (e) {
    logger.warn('iap: resync failed', e);
  }
}

let started = false;

/** Called after the first frame. */
export function initIap(): void {
  if (started) return;
  started = true;
  if (!API_KEY) {
    if (__DEV__) {
      useIap.setState({
        mode: 'mock',
        ready: true,
        products: Object.fromEntries(
          Object.keys(PRODUCTS).map((id) => [id, { id, priceString: MOCK_PRICES[id] }]),
        ),
      });
    } else {
      logger.warn('iap: EXPO_PUBLIC_REVENUECAT_ANDROID_KEY is missing; purchases are disabled');
    }
    return;
  }
  try {
    // Required lazily so nothing purchase-related loads before the first frame.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Purchases = (require('react-native-purchases') as { default: PurchasesModule }).default;
    Purchases.configure({ apiKey: API_KEY, appUserID: useAuth.getState().user?.uid ?? null });
    useIap.setState({ mode: 'real' });
    Purchases.addCustomerInfoUpdateListener(applyCustomerInfo);
    void resync(true);
    loadOfferings().catch((e) => logger.warn('iap: offerings failed', e));
    AppState.addEventListener('change', (s) => {
      if (s === 'active') void resync();
    });
    onAuthChange((user) => {
      if (!Purchases) return;
      // Guest purchases move to the account on sign-in.
      const op = user
        ? Purchases.logIn(user.uid).then((r) => applyCustomerInfo(r.customerInfo))
        : Purchases.logOut().then(applyCustomerInfo);
      op.catch((e) => logger.warn('iap: identity change failed', e));
    });
  } catch (e) {
    logger.warn('iap: init failed', e);
    Purchases = null;
    useIap.setState({ mode: 'unavailable' });
  }
}

export type PurchaseOutcome = 'ok' | 'cancelled' | 'failed' | 'unavailable';

/** Fulfils on the device for guests, or for everyone when server functions are off. */
function fulfilLocally(productId: string, txId: string): void {
  const grant = grantForProduct(productId);
  if (grant) useProgress.getState().applyGrant(txId, grant);
}

function serverFulfils(): boolean {
  return USE_SERVER_FUNCTIONS && useAuth.getState().user !== null;
}

export async function purchase(productId: string): Promise<PurchaseOutcome> {
  const { mode } = useIap.getState();
  if (mode === 'unavailable') return 'unavailable';
  useIap.setState({ busy: true });
  track('iap_started', { product: productId });
  try {
    if (mode === 'mock') {
      fulfilLocally(productId, `mock-${productId}-${Date.now()}`);
      const p = PRODUCTS[productId];
      if (p?.entitlement) {
        mockOwned.add(p.entitlement);
        useProgress
          .getState()
          .setEntitlements({ noAds: mockOwned.has('no_ads'), vip: mockOwned.has('vip') });
      }
      track('iap_success', { product: productId });
      return 'ok';
    }
    const pkg = packages.get(productId);
    if (!Purchases || !pkg) return 'unavailable';
    const res = await Purchases.purchasePackage(pkg);
    applyCustomerInfo(res.customerInfo);
    const txId = res.transaction?.transactionIdentifier;
    if (txId && !serverFulfils()) fulfilLocally(productId, txId);
    track('iap_success', { product: productId });
    return 'ok';
  } catch (e) {
    const cancelled = Boolean((e as { userCancelled?: boolean }).userCancelled);
    track('iap_failed', { product: productId, reason: cancelled ? 'cancelled' : 'error' });
    if (cancelled) return 'cancelled';
    logger.warn('iap: purchase failed', e);
    return 'failed';
  } finally {
    useIap.setState({ busy: false });
  }
}

/** Restores Remove Ads, VIP and the Starter Pack theme (consumables can't be restored). */
export async function restorePurchases(): Promise<boolean> {
  const { mode } = useIap.getState();
  if (mode === 'mock') return true;
  if (!Purchases) return false;
  try {
    applyCustomerInfo(await Purchases.restorePurchases());
    return true;
  } catch (e) {
    logger.warn('iap: restore failed', e);
    return false;
  }
}

export async function manageSubscriptions(): Promise<void> {
  try {
    if (Purchases) await Purchases.showManageSubscriptions();
    else await Linking.openURL(PLAY_SUBSCRIPTIONS_URL);
  } catch {
    await Linking.openURL(PLAY_SUBSCRIPTIONS_URL);
  }
}
