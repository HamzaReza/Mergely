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

  it('a refund (CANCELLATION with cancel_reason CUSTOMER_SUPPORT) writes a negative grant once', async () => {
    const { store, docs } = grantStore();
    await handleEvent(store, ev({}));
    const refund = ev({ type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT', id: 'evt3' });
    expect(await handleEvent(store, refund)).toBe('refunded');
    expect(await handleEvent(store, { ...refund, id: 'evt4' })).toBe('duplicate');
    expect(docs.get('uid1/GPA.1:refund')).toMatchObject({
      coins: -1500,
      kind: 'refund',
      theme: null,
    });
  });

  it('other cancellations grant nothing; a literal REFUND type still refunds', async () => {
    const { store, docs } = grantStore();
    for (const reason of ['UNSUBSCRIBE', 'BILLING_ERROR', 'DEVELOPER_INITIATED', undefined]) {
      expect(await handleEvent(store, ev({ type: 'CANCELLATION', cancel_reason: reason }))).toBe(
        'ignored',
      );
    }
    expect(docs.size).toBe(0);
    expect(await handleEvent(store, ev({ type: 'REFUND' }))).toBe('refunded');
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
