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
