import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';

import { deleteMyAccount as deleteAccountLogic, type AccountStore } from './account';
import { submitDailyScore as submitLogic, type DailyStore } from './daily';
import { FnError } from './errors';
import { authorized, handleEvent, type GrantStore, type RcEvent } from './revenuecat';

initializeApp();
setGlobalOptions({ maxInstances: 10 });
const db = getFirestore();

/** RevenueCat's webhook Authorization value, kept in Secret Manager. */
const RC_SECRET = defineSecret('REVENUECAT_WEBHOOK_SECRET');

const grantStore: GrantStore = {
  createIfAbsent: (uid, id, grant) =>
    db.runTransaction(async (t) => {
      const ref = db.doc(`users/${uid}/grants/${id}`);
      if ((await t.get(ref)).exists) return false;
      t.create(ref, { ...grant, createdAt: FieldValue.serverTimestamp() });
      return true;
    }),
};

const dailyStore: DailyStore = {
  countSubmission: (uid, dateKey) =>
    db.runTransaction(async (t) => {
      const ref = db.doc(`users/${uid}/dailySubmissions/${dateKey}`);
      const snap = await t.get(ref);
      const count = ((snap.data()?.count as number | undefined) ?? 0) + 1;
      t.set(ref, { count, updatedAt: FieldValue.serverTimestamp() });
      return count;
    }),
  getEntry: async (dateKey, uid) => {
    const snap = await db.doc(`leaderboards/${dateKey}/entries/${uid}`).get();
    return snap.exists ? { score: snap.data()!.score as number } : null;
  },
  setEntry: async (dateKey, uid, entry) => {
    await db
      .doc(`leaderboards/${dateKey}/entries/${uid}`)
      .set({ ...entry, createdAt: FieldValue.serverTimestamp() });
  },
};

const accountStore: AccountStore = {
  deleteUserData: (uid) => db.recursiveDelete(db.doc(`users/${uid}`)),
  deleteLeaderboardEntries: async (uid) => {
    const snap = await db.collectionGroup('entries').where('uid', '==', uid).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
    return snap.size;
  },
  deleteAuthUser: async (uid) => {
    try {
      await getAuth().deleteUser(uid);
    } catch (e) {
      if ((e as { code?: string }).code !== 'auth/user-not-found') throw e;
    }
  },
};

async function wrap<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof FnError) throw new HttpsError(e.code, e.message);
    throw e;
  }
}

export const revenuecatWebhook = onRequest({ secrets: [RC_SECRET] }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('method not allowed');
    return;
  }
  if (!authorized(req.get('authorization'), RC_SECRET.value())) {
    res.status(401).send('unauthorized');
    return;
  }
  const event = (req.body as { event?: RcEvent } | undefined)?.event;
  if (!event || typeof event.type !== 'string') {
    res.status(400).send('bad request');
    return;
  }
  const outcome = await handleEvent(grantStore, event);
  res.status(200).json({ outcome });
});

export const submitDailyScore = onCall({ memory: '512MiB', timeoutSeconds: 60 }, (request) =>
  wrap(() =>
    submitLogic(
      dailyStore,
      request.auth
        ? { uid: request.auth.uid, name: (request.auth.token.name as string | undefined) ?? null }
        : null,
      request.data,
      Date.now(),
    ),
  ),
);

export const deleteMyAccount = onCall((request) =>
  wrap(() => deleteAccountLogic(accountStore, request.auth?.uid)),
);
