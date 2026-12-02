import type { AccountStore } from '../src/account';
import type { DailyStore, LeaderboardEntry } from '../src/daily';
import type { GrantDoc, GrantStore } from '../src/revenuecat';

export function grantStore() {
  const docs = new Map<string, GrantDoc>();
  const store: GrantStore = {
    createIfAbsent: async (uid, id, grant) => {
      const key = `${uid}/${id}`;
      if (docs.has(key)) return false;
      docs.set(key, grant);
      return true;
    },
  };
  return { store, docs };
}

export function dailyStore() {
  const entries = new Map<string, LeaderboardEntry>();
  const counts = new Map<string, number>();
  const store: DailyStore = {
    countSubmission: async (uid, dateKey) => {
      const k = `${uid}/${dateKey}`;
      const n = (counts.get(k) ?? 0) + 1;
      counts.set(k, n);
      return n;
    },
    getEntry: async (dateKey, uid) => entries.get(`${dateKey}/${uid}`) ?? null,
    setEntry: async (dateKey, uid, e) => {
      entries.set(`${dateKey}/${uid}`, e);
    },
  };
  return { store, entries };
}

export function accountStore() {
  const calls: string[] = [];
  const store: AccountStore = {
    deleteUserData: async (uid) => {
      calls.push(`data:${uid}`);
    },
    deleteLeaderboardEntries: async (uid) => {
      calls.push(`entries:${uid}`);
      return 1;
    },
    deleteAuthUser: async (uid) => {
      calls.push(`auth:${uid}`);
    },
  };
  return { store, calls };
}
