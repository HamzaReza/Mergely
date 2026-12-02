import { ANONYMOUS_PREFIX, authorized, handleEvent, type RcEvent } from '../src/revenuecat';
import { grantStore } from './fakes';

const ev = (over: Partial<RcEvent>): RcEvent => ({
  id: 'evt1',
  type: 'NON_RENEWING_PURCHASE',
  app_user_id: 'uid1',
  product_id: 'coins_1500:buy',
  transaction_id: 'GPA.1',
  ...over,
});

describe('webhook auth', () => {
  it('accepts only the exact secret (bare or Bearer)', () => {
    expect(authorized('s3cret', 's3cret')).toBe(true);
    expect(authorized('Bearer s3cret', 's3cret')).toBe(true);
    expect(authorized('Bearer wrong!', 's3cret')).toBe(false);
    expect(authorized(undefined, 's3cret')).toBe(false);
    expect(authorized('s3cret', '')).toBe(false);
  });
});

describe('handleEvent', () => {
  it('grants a consumable once (idempotent by transaction id)', async () => {
    const { store, docs } = grantStore();
    expect(await handleEvent(store, ev({}))).toBe('granted');
    expect(await handleEvent(store, ev({ id: 'evt2' }))).toBe('duplicate');
    expect(docs.get('uid1/GPA.1')).toMatchObject({
      productId: 'coins_1500',
      coins: 1500,
      kind: 'purchase',
      applied: false,
    });
  });

  it('grants the starter pack with its theme', async () => {
    const { store, docs } = grantStore();
    await handleEvent(
      store,
      ev({ type: 'INITIAL_PURCHASE', product_id: 'starter_pack', transaction_id: 'GPA.2' }),
    );
    expect(docs.get('uid1/GPA.2')).toMatchObject({
      coins: 1500,
      hammers: 5,
      shakes: 5,
      rerolls: 5,
      theme: 'aurora',
    });
  });

  it('refunds write a negative grant', async () => {
    const { store, docs } = grantStore();
    await handleEvent(store, ev({}));
    expect(await handleEvent(store, ev({ type: 'REFUND', id: 'evt3' }))).toBe('refunded');
    expect(docs.get('uid1/GPA.1:refund')).toMatchObject({
      coins: -1500,
      kind: 'refund',
      theme: null,
    });
  });

  it('TRANSFER never re-grants; guests and entitlement-only products are ignored', async () => {
    const { store, docs } = grantStore();
    expect(await handleEvent(store, ev({ type: 'TRANSFER' }))).toBe('ignored');
    expect(await handleEvent(store, ev({ app_user_id: `${ANONYMOUS_PREFIX}abc` }))).toBe('ignored');
    expect(await handleEvent(store, ev({ product_id: 'vip_monthly', type: 'RENEWAL' }))).toBe(
      'ignored',
    );
    expect(await handleEvent(store, ev({ product_id: 'remove_ads' }))).toBe('ignored');
    expect(await handleEvent(store, ev({ product_id: 'unknown' }))).toBe('ignored');
    expect(docs.size).toBe(0);
  });
});
