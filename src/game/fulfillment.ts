// Applying purchase grants to progress (pure). Both paths (server grants for
// signed-in players, device fulfilment for guests) dedupe by the store
// transaction id, keeping the last 200. Refunds are negative grants; balances
// never go below 0.

import { PRODUCTS, type Grant } from '@shared/products';

import type { ProgressState } from '@/state/progressStore';

import { applyReward } from './economy';

export const MAX_PROCESSED = 200;

type Fulfilment = Pick<
  ProgressState,
  | 'coins'
  | 'hammers'
  | 'shakes'
  | 'rerolls'
  | 'ownedThemes'
  | 'processedTransactions'
  | 'starterPackPurchased'
>;

export interface GrantInput extends Grant {
  productId: string;
  kind: 'purchase' | 'refund';
}

/** Returns the patch for a grant, or null when this transaction was already applied. */
export function applyGrant(
  s: Fulfilment,
  txId: string,
  g: GrantInput,
): Partial<ProgressState> | null {
  if (s.processedTransactions.includes(txId)) return null;
  // Refunds subtract whether the amounts arrive negative (server) or positive.
  const amount = (v?: number) => (g.kind === 'refund' ? -Math.abs(v ?? 0) : (v ?? 0));
  const balances = applyReward(s, {
    coins: amount(g.coins),
    hammers: amount(g.hammers),
    shakes: amount(g.shakes),
    rerolls: amount(g.rerolls),
  });
  const ownedThemes =
    g.kind === 'purchase' && g.theme && !s.ownedThemes.includes(g.theme)
      ? [...s.ownedThemes, g.theme]
      : s.ownedThemes;
  return {
    ...balances,
    ownedThemes,
    processedTransactions: [...s.processedTransactions, txId].slice(-MAX_PROCESSED),
    starterPackPurchased:
      s.starterPackPurchased || (g.kind === 'purchase' && g.productId === 'starter_pack'),
  };
}

/** Device fulfilment for a store purchase by product id (guests, or no server). */
export function grantForProduct(productId: string): GrantInput | null {
  const p = PRODUCTS[productId];
  if (!p) return null;
  return { productId, kind: 'purchase', ...p.grant };
}

// ---- Pending payments (guests) ----
// Google Play can hold a purchase as pending (slow card, cash at a store):
// RevenueCat then rejects purchasePackage with PAYMENT_PENDING. The product is
// remembered here; when customer info later lists a matching transaction that
// was never processed, it is granted once. Other store history is never
// granted (consumables were granted when bought; a reinstall must not re-grant).

export interface PendingPurchase {
  productId: string;
  /** When the purchase was started (epoch ms). */
  since: number;
}

export interface StoreTransaction {
  transactionId: string;
  productId: string;
  purchasedAt: number;
}

export const MAX_PENDING = 20;
/** Transactions this long before the purchase started still match it (clock skew). */
export const PENDING_MATCH_TOLERANCE_MS = 24 * 60 * 60 * 1000;
/** Pending purchases older than this are forgotten (Play cancels them well before). */
export const PENDING_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export function withPending(
  list: PendingPurchase[],
  productId: string,
  since: number,
): PendingPurchase[] {
  return [...list.filter((p) => p.productId !== productId), { productId, since }].slice(
    -MAX_PENDING,
  );
}

export function withoutPending(list: PendingPurchase[], productId: string): PendingPurchase[] {
  return list.some((p) => p.productId === productId)
    ? list.filter((p) => p.productId !== productId)
    : list;
}

export function prunePending(list: PendingPurchase[], now: number): PendingPurchase[] {
  const kept = list.filter((p) => now - p.since <= PENDING_MAX_AGE_MS);
  return kept.length === list.length ? list : kept;
}

/** Transactions that complete a pending purchase: at most one per product, never processed. */
export function pendingToFulfil(
  pending: PendingPurchase[],
  processed: string[],
  transactions: StoreTransaction[],
): StoreTransaction[] {
  const out: StoreTransaction[] = [];
  for (const tx of transactions) {
    const p = pending.find((x) => x.productId === tx.productId);
    if (!p || processed.includes(tx.transactionId)) continue;
    if (tx.purchasedAt < p.since - PENDING_MATCH_TOLERANCE_MS) continue;
    if (out.some((x) => x.productId === tx.productId)) continue;
    out.push(tx);
  }
  return out;
}
