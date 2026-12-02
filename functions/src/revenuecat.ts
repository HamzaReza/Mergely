// RevenueCat webhook logic. Signed-in players are fulfilled only by the server:
// each purchase becomes users/{uid}/grants/{transactionId}, written once
// (idempotent), which the app listens to and applies. Guests (anonymous
// RevenueCat ids) are fulfilled on the device. TRANSFER never re-grants;
// REFUND writes a negative grant.

import { timingSafeEqual } from 'node:crypto';

import { hasGrant, productFromStoreId, type Grant } from './products';

export interface RcEvent {
  id: string;
  type: string;
  app_user_id: string;
  product_id?: string;
  transaction_id?: string;
  original_transaction_id?: string;
}

export interface GrantDoc {
  productId: string;
  kind: 'purchase' | 'refund';
  coins: number;
  hammers: number;
  shakes: number;
  rerolls: number;
  theme: string | null;
  eventId: string;
  applied: boolean;
}

export interface GrantStore {
  /** Creates users/{uid}/grants/{id} inside a transaction; false if it exists. */
  createIfAbsent(uid: string, id: string, grant: GrantDoc): Promise<boolean>;
}

/** Constant-time check of the Authorization header ("Bearer <secret>" or the bare secret). */
export function authorized(header: string | undefined, secret: string): boolean {
  if (!header || !secret) return false;
  const value = header.startsWith('Bearer ') ? header.slice(7) : header;
  const a = Buffer.from(value);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const ANONYMOUS_PREFIX = '$RCAnonymousID:';
const GRANTING = new Set(['INITIAL_PURCHASE', 'NON_RENEWING_PURCHASE']);

function toDoc(productId: string, g: Grant, kind: GrantDoc['kind'], eventId: string): GrantDoc {
  const sign = kind === 'refund' ? -1 : 1;
  return {
    productId,
    kind,
    coins: sign * (g.coins ?? 0),
    hammers: sign * (g.hammers ?? 0),
    shakes: sign * (g.shakes ?? 0),
    rerolls: sign * (g.rerolls ?? 0),
    theme: kind === 'refund' ? null : (g.theme ?? null),
    eventId,
    applied: false,
  };
}

export type EventOutcome = 'granted' | 'refunded' | 'duplicate' | 'ignored';

export async function handleEvent(store: GrantStore, event: RcEvent): Promise<EventOutcome> {
  const uid = event.app_user_id;
  // Guests are fulfilled on the device; entitlement-only events need no grant.
  if (!uid || uid.startsWith(ANONYMOUS_PREFIX)) return 'ignored';
  if (event.type === 'TRANSFER') return 'ignored';
  const product = event.product_id ? productFromStoreId(event.product_id) : null;
  if (!product || !hasGrant(product)) return 'ignored';
  const tx = event.transaction_id ?? event.original_transaction_id ?? event.id;
  if (GRANTING.has(event.type)) {
    const ok = await store.createIfAbsent(
      uid,
      tx,
      toDoc(product.id, product.grant, 'purchase', event.id),
    );
    return ok ? 'granted' : 'duplicate';
  }
  if (event.type === 'REFUND') {
    const ok = await store.createIfAbsent(
      uid,
      `${tx}:refund`,
      toDoc(product.id, product.grant, 'refund', event.id),
    );
    return ok ? 'refunded' : 'duplicate';
  }
  return 'ignored';
}
