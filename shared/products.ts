// Product -> grant table, shared by the app and Cloud Functions (copied into
// functions/src by scripts/sync-shared.mjs). Consumable vs non-consumable is
// configured in RevenueCat; Play products use purchase option id "buy".

export interface Grant {
  coins?: number;
  hammers?: number;
  shakes?: number;
  rerolls?: number;
  /** Theme added to the owned list. */
  theme?: string;
}

export type ProductKind = 'consumable' | 'non_consumable' | 'subscription';

export interface Product {
  id: string;
  kind: ProductKind;
  grant: Grant;
  /** RevenueCat entitlement unlocked by the product, if any. */
  entitlement?: 'no_ads' | 'vip';
}

export const PRODUCTS: Record<string, Product> = {
  coins_500: { id: 'coins_500', kind: 'consumable', grant: { coins: 500 } },
  coins_1500: { id: 'coins_1500', kind: 'consumable', grant: { coins: 1500 } },
  coins_4000: { id: 'coins_4000', kind: 'consumable', grant: { coins: 4000 } },
  remove_ads: { id: 'remove_ads', kind: 'non_consumable', grant: {}, entitlement: 'no_ads' },
  starter_pack: {
    id: 'starter_pack',
    kind: 'non_consumable',
    grant: { coins: 1500, hammers: 5, shakes: 5, rerolls: 5, theme: 'aurora' },
  },
  vip_weekly: { id: 'vip_weekly', kind: 'subscription', grant: {}, entitlement: 'vip' },
  vip_monthly: { id: 'vip_monthly', kind: 'subscription', grant: {}, entitlement: 'vip' },
};

export const OFFERING_ID = 'default';
export const PLAY_PURCHASE_OPTION = 'buy';

/** Store product id -> our product (RevenueCat's base id drops everything after ':'). */
export function productFromStoreId(storeId: string): Product | null {
  const base = storeId.split(':')[0];
  return PRODUCTS[base] ?? null;
}

/** Whether a product grants anything that has to be fulfilled (coins, boosters, theme). */
export function hasGrant(p: Product): boolean {
  const g = p.grant;
  return Boolean(g.coins || g.hammers || g.shakes || g.rerolls || g.theme);
}
