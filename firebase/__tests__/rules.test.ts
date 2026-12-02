/// <reference types="node" />
// Firestore rules tests. Run on the emulator: `yarn rules:test` (needs JDK 21).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

const save = (over: Record<string, unknown> = {}) => ({
  v: 1,
  bestScore: 1200,
  bestTier: 6,
  gamesPlayed: 12,
  discoveredTiers: [true, true, true, true, true, true, true, false, false, false, false],
  coins: 340,
  hammers: 2,
  shakes: 1,
  rerolls: 0,
  streak: 3,
  bestStreak: 5,
  lastDailyDate: '2026-12-02',
  dailyHistory: { '2026-12-02': { score: 900, tier: 6, verified: true } },
  giftDayIndex: 4,
  lastGiftDate: '2026-12-02',
  ownedThemes: ['classic', 'candy'],
  processedTransactions: ['GPA.1'],
  tutorialDone: true,
  updatedAt: serverTimestamp(),
  ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-mergely',
    firestore: { rules: readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const alice = () =>
  env
    .authenticatedContext('alice', { email: 'alice@example.com', email_verified: true })
    .firestore();
const bob = () => env.authenticatedContext('bob').firestore();
const guest = () => env.unauthenticatedContext().firestore();

describe('users/{uid}', () => {
  it('owner can write a valid save and read it back', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice'), save()));
    await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
  });

  it('others and guests can neither read nor write it', async () => {
    await assertFails(setDoc(doc(bob(), 'users/alice'), save()));
    await assertFails(setDoc(doc(guest(), 'users/alice'), save()));
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'users/alice'), { x: 1 }),
    );
    await assertFails(getDoc(doc(bob(), 'users/alice')));
  });

  it('validates every field', async () => {
    const bad = [
      { coins: -1 },
      { coins: 1.5 },
      { bestTier: 11 },
      { discoveredTiers: [true] },
      { lastDailyDate: 'yesterday' },
      { ownedThemes: new Array(21).fill('x') },
      { tutorialDone: 'yes' },
      { cheat: true },
      { updatedAt: new Date(0) },
    ];
    for (const over of bad) await assertFails(setDoc(doc(alice(), 'users/alice'), save(over)));
  });

  it("accepts only the account's own verified email", async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice'), save({ email: 'alice@example.com' })));
    await assertFails(setDoc(doc(alice(), 'users/alice'), save({ email: 'someone@else.com' })));
    const unverified = env
      .authenticatedContext('carol', { email: 'carol@example.com', email_verified: false })
      .firestore();
    await assertFails(setDoc(doc(unverified, 'users/carol'), save({ email: 'carol@example.com' })));
  });
});

describe('grants', () => {
  beforeEach(() =>
    env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'users/alice/grants/GPA.1'), {
        productId: 'coins_500',
        coins: 500,
        applied: false,
      }),
    ),
  );

  const claim = (over: Record<string, unknown> = {}) => ({
    applied: true,
    appliedAt: serverTimestamp(),
    claimedBy: 'install-1',
    ...over,
  });

  it('owner can read and claim an unapplied grant once', async () => {
    const ref = doc(alice(), 'users/alice/grants/GPA.1');
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(updateDoc(ref, claim()));
    // Already applied: a second claim (another device) is refused.
    await assertFails(updateDoc(ref, claim({ claimedBy: 'install-2' })));
  });

  it('a claim sets exactly applied, appliedAt (server time) and claimedBy', async () => {
    const ref = doc(alice(), 'users/alice/grants/GPA.1');
    await assertFails(updateDoc(ref, { coins: 99999 }));
    await assertFails(updateDoc(ref, claim({ coins: 99999 })));
    await assertFails(updateDoc(ref, { applied: true }));
    await assertFails(updateDoc(ref, claim({ applied: false })));
    await assertFails(updateDoc(ref, claim({ appliedAt: new Date(0) })));
    await assertFails(updateDoc(ref, claim({ claimedBy: '' })));
    await assertFails(updateDoc(ref, claim({ claimedBy: 'x'.repeat(65) })));
    await assertFails(updateDoc(ref, claim({ claimedBy: 42 })));
    await assertFails(updateDoc(doc(bob(), 'users/alice/grants/GPA.1'), claim()));
  });

  it('clients can never create grants', async () => {
    await assertFails(
      setDoc(doc(alice(), 'users/alice/grants/fake'), { coins: 99999, applied: false }),
    );
    await assertFails(getDoc(doc(bob(), 'users/alice/grants/GPA.1')));
  });
});

describe('leaderboards', () => {
  it('public read, no client writes', async () => {
    await assertSucceeds(getDoc(doc(guest(), 'leaderboards/2026-12-02/entries/alice')));
    await assertFails(
      setDoc(doc(alice(), 'leaderboards/2026-12-02/entries/alice'), { score: 1e9 }),
    );
  });

  it('server-only collections stay closed', async () => {
    await assertFails(getDoc(doc(alice(), 'users/alice/dailySubmissions/2026-12-02')));
  });
});
