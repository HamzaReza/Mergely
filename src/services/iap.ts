// In-app purchases through RevenueCat (react-native-purchases).
//  - real: RevenueCat, configured lazily after the first frame;
//  - mock: development without a key ("TEST PURCHASE", fulfilled on device);
//  - unavailable: a release build without a key (the Shop says so; nothing crashes).
// Entitlements (no_ads, vip) always come from RevenueCat customer info.
// Signed-in players are fulfilled by the server (grants.ts) once RevenueCat
// knows them by their uid; guests (and signed-in players whose logIn has not
// succeeded yet) here. A pending payment is remembered and granted from
// customer info when it completes.

import { AppState, Linking } from 'react-native';
import { create } from 'zustand';

import { OFFERING_ID, PRODUCTS, productFromStoreId } from '@shared/products';

import { PLAY_SUBSCRIPTIONS_URL, USE_SERVER_FUNCTIONS } from '@/config/constants';
import {
  grantForProduct,
  pendingToFulfil,
  prunePending,
  withoutPending,
  withPending,
  type StoreTransaction,
} from '@/game/fulfillment';
import i18n from '@/i18n';
import { useAuth } from '@/state/authStore';
import { useProgress } from '@/state/progressStore';
import { showToast } from '@/ui/toastStore';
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
  /**
   * The uid RevenueCat identifies the player by (logIn succeeded), or null.
   * The webhook skips anonymous RevenueCat ids, so the server can only fulfil
   * a purchase made while this matches the signed-in uid.
   */
  linkedUid: string | null;
}

export const useIap = create<IapState>(() => ({
  mode: 'unavailable',
  ready: false,
  products: {},
  busy: false,
  linkedUid: null,
}));

const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '';
const RESYNC_THROTTLE_MS = 60_000;
/** PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR (react-native-purchases v12). */
const PAYMENT_PENDING_CODE = '20';

/** Prices shown by the development mock. */
const MOCK_PRICES: Record<string, string> = {
  coins_500: '$0.99',
  coins_1500: '$2.99',
  coins_4000: '$6.99',
  remove_ads: '$9.99',
  starter_pack: '$2.49',
  vip_weekly: '$2.99',
  vip_monthly: '$7.99',
};

let Purchases: PurchasesModule | null = null;
const packages = new Map<string, PurchasesPackage>();
let lastSync = 0;
/** Mock entitlements (development only). */
const mockOwned = new Set<string>();

function parseDate(value: string, fallback: number): number {
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : fallback;
}

/** Grants pending purchases that customer info now lists as completed. */
function settlePending(info: CustomerInfo): void {
  const now = Date.now();
  const s = useProgress.getState();
  const pending = prunePending(s.pendingPurchases, now);
  if (pending !== s.pendingPurchases) useProgress.setState({ pendingPurchases: pending });
  if (pending.length === 0) return;
  const transactions: StoreTransaction[] = [];
  for (const t of info.nonSubscriptionTransactions) {
    const p = productFromStoreId(t.productIdentifier);
    if (!p || !t.transactionIdentifier) continue;
    transactions.push({
      transactionId: t.transactionIdentifier,
      productId: p.id,
      purchasedAt: parseDate(t.purchaseDate, now),
    });
  }
  for (const tx of pendingToFulfil(pending, s.processedTransactions, transactions)) {
    if (!serverFulfils()) fulfilLocally(tx.productId, tx.transactionId);
    useProgress.setState((x) => ({
      pendingPurchases: withoutPending(x.pendingPurchases, tx.productId),
    }));
    track('iap_success', { product: tx.productId });
    showToast(i18n.t('shop.pendingComplete'));
  }
}

function applyCustomerInfo(info: CustomerInfo): void {
  settlePending(info);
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

/**
 * RevenueCat logIn(uid). Guest purchases move to the account on sign-in. Only
 * a successful logIn lets the server fulfil purchases; a failure (usually
 * offline) is retried on the next foreground.
 */
async function linkPurchases(uid: string): Promise<void> {
  if (!Purchases) return;
  try {
    const r = await Purchases.logIn(uid);
    if (useAuth.getState().user?.uid !== uid) return;
    useIap.setState({ linkedUid: uid });
    applyCustomerInfo(r.customerInfo);
  } catch (e) {
    logger.warn('iap: logIn failed', e);
  }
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
    // The SDK's default handler writes to the console in release builds too.
    Purchases.setLogHandler((_level, message) => logger.debug('[RevenueCat]', message));
    Purchases.configure({ apiKey: API_KEY, appUserID: useAuth.getState().user?.uid ?? null });
    useIap.setState({ mode: 'real' });
    Purchases.addCustomerInfoUpdateListener(applyCustomerInfo);
    void resync(true);
    loadOfferings().catch((e) => logger.warn('iap: offerings failed', e));
    AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      void resync();
      const user = useAuth.getState().user;
      if (user && useIap.getState().linkedUid !== user.uid) void linkPurchases(user.uid);
    });
    onAuthChange((user) => {
      if (!Purchases) return;
      useIap.setState({ linkedUid: null });
      if (user) {
        void linkPurchases(user.uid);
        return;
      }
      // logOut rejects while RevenueCat is already anonymous.
      Purchases.isAnonymous()
        .then((anonymous) => (anonymous ? null : Purchases?.logOut()))
        .then((info) => {
          if (info) applyCustomerInfo(info);
        })
        .catch((e) => logger.warn('iap: logOut failed', e));
    });
  } catch (e) {
    logger.warn('iap: init failed', e);
    Purchases = null;
    useIap.setState({ mode: 'unavailable' });
  }
}

export type PurchaseOutcome = 'ok' | 'pending' | 'cancelled' | 'failed' | 'unavailable';

/** Fulfils on the device for guests, or for everyone when server functions are off. */
function fulfilLocally(productId: string, txId: string): void {
  const grant = grantForProduct(productId);
  if (grant) useProgress.getState().applyGrant(txId, grant);
}

/**
 * The server fulfils only a signed-in player whom RevenueCat knows by uid
 * (the webhook ignores anonymous ids). Until logIn succeeds, the device
 * grants as for a guest; the transaction id dedupes it against a later grant.
 */
export function serverFulfils(): boolean {
  const uid = useAuth.getState().user?.uid;
  return USE_SERVER_FUNCTIONS && uid !== undefined && useIap.getState().linkedUid === uid;
}

function isPaymentPending(e: unknown): boolean {
  return String((e as { code?: unknown } | null)?.code ?? '') === PAYMENT_PENDING_CODE;
}

export async function purchase(productId: string): Promise<PurchaseOutcome> {
  const { mode } = useIap.getState();
  if (mode === 'unavailable') return 'unavailable';
  useIap.setState({ busy: true });
  track('iap_started', { product: productId });
  const startedAt = Date.now();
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
    // Grant this transaction before customer info is applied, so it is not
    // taken for an earlier pending purchase of the same product.
    const txId = res.transaction?.transactionIdentifier;
    if (txId && !serverFulfils()) fulfilLocally(productId, txId);
    useProgress.setState((x) => ({
      pendingPurchases: withoutPending(x.pendingPurchases, productId),
    }));
    applyCustomerInfo(res.customerInfo);
    track('iap_success', { product: productId });
    return 'ok';
  } catch (e) {
    if (isPaymentPending(e)) {
      useProgress.setState((x) => ({
        pendingPurchases: withPending(x.pendingPurchases, productId, startedAt),
      }));
      track('iap_failed', { product: productId, reason: 'pending' });
      return 'pending';
    }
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
