// Cloud save sync: read-merge-write in one transaction, never a push after a
// failed pull (retried after 60 s), and a capped final push before sign-out.

import { toCloud, type CloudSave } from '@/game/cloudMerge';
import type { AuthListener } from '@/services/auth';
import { useAuth } from '@/state/authStore';
import { defaultProgress, useProgress } from '@/state/progressStore';

jest.mock('@/services/firebase', () => ({ firebase: () => ({ db: {} }), FIREBASE_ENABLED: true }));

const mockAuthListeners: AuthListener[] = [];
const mockBeforeSignOut: (() => Promise<void>)[] = [];
jest.mock('@/services/auth', () => ({
  onAuthChange: (l: AuthListener) => {
    mockAuthListeners.push(l);
    return () => undefined;
  },
  onBeforeSignOut: (h: () => Promise<void>) => {
    mockBeforeSignOut.push(h);
    return () => undefined;
  },
}));

/** The server document, and how the next transactions behave. */
const mockServer: { doc: object | null; fail: number; hang: boolean } = {
  doc: null,
  fail: 0,
  hang: false,
};
const mockSets: Record<string, unknown>[] = [];

jest.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  serverTimestamp: () => 'SERVER_TIME',
  runTransaction: async (
    _db: unknown,
    fn: (tx: {
      get: () => Promise<unknown>;
      set: (ref: unknown, data: Record<string, unknown>) => void;
    }) => Promise<unknown>,
  ) => {
    if (mockServer.hang) return new Promise(() => undefined);
    if (mockServer.fail > 0) {
      mockServer.fail -= 1;
      throw new Error('unavailable');
    }
    const writes: Record<string, unknown>[] = [];
    const result = await fn({
      get: async () => ({
        exists: () => mockServer.doc !== null,
        data: () => mockServer.doc,
      }),
      set: (_ref, data) => writes.push(data),
    });
    for (const w of writes) {
      mockServer.doc = w;
      mockSets.push(w);
    }
    return result;
  },
}));

const cloud = require('@/services/cloudSave') as typeof import('@/services/cloudSave');

const user = { uid: 'uid1', displayName: null, email: null, emailVerified: false };
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

function signIn(): void {
  useAuth.getState().set({ status: 'signedIn', user });
  for (const l of mockAuthListeners) l(user, null);
}

function signOut(): void {
  useAuth.getState().set({ status: 'guest', user: null });
  for (const l of mockAuthListeners) l(null, user);
}

function remote(over: Partial<CloudSave> = {}): CloudSave {
  return { ...toCloud(defaultProgress(0)), coins: 1000, bestScore: 5000, ...over };
}

beforeAll(() => cloud.initCloudSave());

beforeEach(() => {
  jest.useFakeTimers();
  useProgress.setState({ ...defaultProgress(0), coins: 200, bestScore: 100 });
  mockServer.doc = null;
  mockServer.fail = 0;
  mockServer.hang = false;
  mockSets.length = 0;
});

afterEach(() => {
  signOut();
  jest.useRealTimers();
});

describe('cloud sync', () => {
  it('reads, merges and writes in one transaction', async () => {
    mockServer.doc = remote();
    signIn();
    await flush();
    expect(mockSets).toHaveLength(1);
    // No baseline for this account yet: the higher balance; best of both scores.
    expect(mockSets[0]).toMatchObject({ coins: 1000, bestScore: 5000, updatedAt: 'SERVER_TIME' });
    expect(useProgress.getState()).toMatchObject({ coins: 1000, bestScore: 5000 });
    expect(useProgress.getState().sync.lastSyncedBalances?.coins).toBe(1000);
  });

  it('never pushes after a failed pull; retries the sync after 60 s', async () => {
    mockServer.doc = remote();
    mockServer.fail = 1;
    signIn();
    await flush();
    expect(mockSets).toHaveLength(0);
    // Progress changes and backgrounding do not push while the pull has failed.
    useProgress.setState({ coins: 250 });
    cloud.flushCloudSave();
    jest.advanceTimersByTime(30_000);
    await flush();
    expect(mockSets).toHaveLength(0);

    jest.advanceTimersByTime(cloud.SYNC_RETRY_MS);
    await flush();
    expect(mockSets).toHaveLength(1);
    expect(mockSets[0]).toMatchObject({ coins: 1000, bestScore: 5000 });
  });

  it('a save from a newer app version is never overwritten', async () => {
    mockServer.doc = remote({ v: 99 });
    signIn();
    await flush();
    expect(mockSets).toHaveLength(0);
    useProgress.setState({ coins: 5 });
    jest.advanceTimersByTime(120_000);
    await flush();
    expect(mockSets).toHaveLength(0);
  });

  it('later changes are synced with a delta against the server copy', async () => {
    mockServer.doc = remote();
    signIn();
    await flush();
    useProgress.setState({ coins: useProgress.getState().coins + 50 });
    // Another device spent 100 in the meantime.
    mockServer.doc = { ...mockServer.doc!, coins: 900 };
    jest.advanceTimersByTime(30_000);
    await flush();
    expect(mockSets).toHaveLength(2);
    expect(mockSets[1]).toMatchObject({ coins: 950 });
    expect(useProgress.getState().coins).toBe(950);
  });
});

describe('sign-out', () => {
  it('pushes pending changes first', async () => {
    mockServer.doc = remote();
    signIn();
    await flush();
    useProgress.setState({ coins: 1234 });
    await Promise.all(mockBeforeSignOut.map((h) => h()));
    expect(mockSets.at(-1)).toMatchObject({ coins: 1234 });
  });

  it('gives up after 6 s', async () => {
    mockServer.doc = remote();
    signIn();
    await flush();
    useProgress.setState({ coins: 1 });
    mockServer.hang = true;
    let done = false;
    const final = Promise.all(mockBeforeSignOut.map((h) => h())).then(() => {
      done = true;
    });
    jest.advanceTimersByTime(cloud.FINAL_PUSH_TIMEOUT_MS - 1);
    await flush();
    expect(done).toBe(false);
    jest.advanceTimersByTime(1);
    await final;
    expect(done).toBe(true);
  });

  it('nothing to push: returns at once without a write', async () => {
    mockServer.doc = remote();
    signIn();
    await flush();
    await Promise.all(mockBeforeSignOut.map((h) => h()));
    expect(mockSets).toHaveLength(1);
  });
});
