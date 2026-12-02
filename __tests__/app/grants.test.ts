// Server grants: claimed in a transaction before they are applied, flushed to
// storage, and recovered after a crash between the claim and the apply.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { FirebaseServices } from '@/services/firebase';
import { defaultProgress, useProgress } from '@/state/progressStore';

jest.mock('@/services/firebase', () => ({ firebase: () => null, FIREBASE_ENABLED: false }));
jest.mock('@/services/auth', () => ({ onAuthChange: () => () => undefined }));

type Doc = Record<string, unknown>;
/** users/uid1/grants/{id} on the fake server. */
const mockGrants = new Map<string, Doc>();
const mockUpdates: { id: string; data: Doc }[] = [];
let mockSnapshot: ((snap: { docs: unknown[] }) => void) | null = null;

const mockDocSnap = (id: string) => ({
  id,
  exists: () => mockGrants.has(id),
  get: (k: string) => mockGrants.get(id)?.[k],
  data: () => mockGrants.get(id),
});

jest.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => ({ id: path[path.length - 1] }),
  collection: () => ({}),
  query: (_c: unknown, ...constraints: unknown[]) => ({ constraints }),
  where: (field: string, op: string, value: unknown) => ({ field, op, value }),
  orderBy: () => ({}),
  limit: () => ({}),
  serverTimestamp: () => 'SERVER_TIME',
  runTransaction: async (
    _db: unknown,
    fn: (tx: {
      get: (ref: { id: string }) => unknown;
      update: (ref: { id: string }, data: Doc) => void;
    }) => Promise<unknown>,
  ) => {
    const pending: { id: string; data: Doc }[] = [];
    const result = await fn({
      get: (ref: { id: string }) => Promise.resolve(mockDocSnap(ref.id)),
      update: (ref, data) => {
        pending.push({ id: ref.id, data });
      },
    });
    for (const u of pending) {
      mockGrants.set(u.id, { ...mockGrants.get(u.id), ...u.data });
      mockUpdates.push(u);
    }
    return result;
  },
  getDocs: (q: { constraints: { field?: string; value?: unknown }[] }) => {
    const by = q.constraints.find((c) => c.field === 'claimedBy')?.value;
    // Newest first (the fake keeps insertion order as claim order).
    const ids = [...mockGrants.keys()].filter((id) => mockGrants.get(id)!.claimedBy === by);
    return Promise.resolve({ docs: ids.reverse().map(mockDocSnap) });
  },
  onSnapshot: (_q: unknown, next: (snap: { docs: unknown[] }) => void) => {
    mockSnapshot = next;
    return () => {
      mockSnapshot = null;
    };
  },
}));

const grants = require('@/services/grants') as typeof import('@/services/grants');

const fb = { db: {} } as unknown as FirebaseServices;
const flush = () => new Promise((r) => setTimeout(r, 0));
const grant = (over: Doc = {}): Doc => ({
  productId: 'coins_500',
  kind: 'purchase',
  coins: 500,
  hammers: 0,
  shakes: 0,
  rerolls: 0,
  theme: null,
  eventId: 'evt',
  applied: false,
  ...over,
});
const pushSnapshot = () =>
  mockSnapshot?.({
    docs: [...mockGrants.keys()]
      .filter((id) => mockGrants.get(id)!.applied === false)
      .map(mockDocSnap),
  });

beforeEach(() => {
  mockGrants.clear();
  mockUpdates.length = 0;
  useProgress.setState({ ...defaultProgress(0), coins: 0, installId: 'install-A' });
  jest.mocked(AsyncStorage.setItem).mockClear();
});

describe('claimGrant', () => {
  it('claims an unapplied grant with this install id and server time', async () => {
    mockGrants.set('GPA.1', grant());
    expect(await grants.claimGrant(fb, 'uid1', 'GPA.1', 'install-A')).toBe(true);
    expect(mockUpdates).toEqual([
      {
        id: 'GPA.1',
        data: { applied: true, appliedAt: 'SERVER_TIME', claimedBy: 'install-A' },
      },
    ]);
  });

  it('a grant another device claimed (or a missing one) is not claimed again', async () => {
    mockGrants.set('GPA.1', grant({ applied: true, claimedBy: 'install-B' }));
    expect(await grants.claimGrant(fb, 'uid1', 'GPA.1', 'install-A')).toBe(false);
    expect(await grants.claimGrant(fb, 'uid1', 'nope', 'install-A')).toBe(false);
    expect(mockUpdates).toHaveLength(0);
  });
});

describe('grants listener', () => {
  it('claims, applies once and flushes progress to storage', async () => {
    const stop = grants.startGrantsListener(fb, 'uid1');
    await flush();
    mockGrants.set('GPA.1', grant());
    pushSnapshot();
    pushSnapshot(); // delivered twice: still one claim
    await flush();
    expect(useProgress.getState().coins).toBe(500);
    expect(useProgress.getState().processedTransactions).toContain('GPA.1');
    expect(mockUpdates).toHaveLength(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('mergely.progress', expect.any(String));
    stop();
  });

  it('does not apply a grant it lost the claim for', async () => {
    const stop = grants.startGrantsListener(fb, 'uid1');
    await flush();
    mockGrants.set('GPA.2', grant());
    const docs = [mockDocSnap('GPA.2')];
    // Another device claims it between the snapshot and this device's claim.
    mockGrants.set('GPA.2', grant({ applied: true, claimedBy: 'install-B' }));
    mockSnapshot?.({ docs });
    await flush();
    expect(useProgress.getState().coins).toBe(0);
    stop();
  });

  it('refunds subtract (balances never below 0)', async () => {
    useProgress.setState({ coins: 300 });
    const stop = grants.startGrantsListener(fb, 'uid1');
    await flush();
    mockGrants.set('GPA.1:refund', grant({ kind: 'refund', coins: -500 }));
    pushSnapshot();
    await flush();
    expect(useProgress.getState().coins).toBe(0);
    stop();
  });
});

describe('recovery after a crash between claim and apply', () => {
  it('applies grants this install claimed but never applied, oldest first', async () => {
    mockGrants.set('GPA.old', grant({ applied: true, claimedBy: 'install-A', coins: 100 }));
    mockGrants.set('GPA.done', grant({ applied: true, claimedBy: 'install-A', coins: 999 }));
    mockGrants.set('GPA.lost', grant({ applied: true, claimedBy: 'install-A', coins: 500 }));
    mockGrants.set('GPA.other', grant({ applied: true, claimedBy: 'install-B', coins: 999 }));
    useProgress.setState({ processedTransactions: ['GPA.done'] });
    expect(await grants.recoverClaimedGrants(fb, 'uid1', 'install-A')).toBe(2);
    expect(useProgress.getState().coins).toBe(600);
    expect(useProgress.getState().processedTransactions.slice(-2)).toEqual(['GPA.old', 'GPA.lost']);
    expect(AsyncStorage.setItem).toHaveBeenCalled();
    // Idempotent: nothing left to recover.
    expect(await grants.recoverClaimedGrants(fb, 'uid1', 'install-A')).toBe(0);
    expect(useProgress.getState().coins).toBe(600);
  });
});
