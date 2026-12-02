// Cloud save in users/{uid}: pulled and merged on sign-in, then pushed at most
// every 30 s while progress changes, and right away when the app goes to the
// background. Failures never block play; the local store stays the source of
// truth offline.

import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AppState } from 'react-native';

import { mergeSaves, pickBalances, toCloud, type CloudSave } from '@/game/cloudMerge';
import { useAuth } from '@/state/authStore';
import { useProgress } from '@/state/progressStore';
import { logger } from '@/utils/logger';

import { onAuthChange } from './auth';
import { firebase } from './firebase';

const PUSH_DEBOUNCE_MS = 30_000;

let timer: ReturnType<typeof setTimeout> | null = null;
/** Set when the server holds a save from a newer app version: never overwrite it. */
let blocked = false;
let ready = false;
/** The last pushed content, so a push's own bookkeeping never triggers another. */
let lastPushed = '';

async function push(): Promise<void> {
  timer = null;
  const fb = firebase();
  const user = useAuth.getState().user;
  if (!fb || !user || blocked || !ready) return;
  const state = useProgress.getState();
  const save = toCloud(state);
  const json = JSON.stringify(save);
  if (json === lastPushed) return;
  try {
    await setDoc(doc(fb.db, 'users', user.uid), {
      ...save,
      // Only the account's own verified email, so documents are identifiable in the console.
      ...(user.email && user.emailVerified ? { email: user.email } : {}),
      updatedAt: serverTimestamp(),
    });
    useProgress.setState({
      sync: {
        accountUid: user.uid,
        lastSyncedBalances: pickBalances(save),
        lastSyncAt: Date.now(),
      },
    });
    lastPushed = json;
  } catch (e) {
    logger.warn('cloud save: push failed', e);
  }
}

function schedule(): void {
  if (!useAuth.getState().user || blocked || !ready) return;
  if (JSON.stringify(toCloud(useProgress.getState())) === lastPushed) return;
  if (timer === null) timer = setTimeout(() => void push(), PUSH_DEBOUNCE_MS);
}

export function flushCloudSave(): void {
  if (timer !== null) clearTimeout(timer);
  void push();
}

async function pullAndMerge(uid: string): Promise<void> {
  const fb = firebase();
  if (!fb) return;
  ready = false;
  blocked = false;
  lastPushed = '';
  try {
    const snap = await getDoc(doc(fb.db, 'users', uid));
    const remote = snap.exists() ? (snap.data() as CloudSave) : null;
    const res = mergeSaves(useProgress.getState(), remote, uid, Date.now());
    if (res.kind === 'newer-schema') {
      blocked = true;
      logger.warn('cloud save: the server save is from a newer app version; not overwriting it');
      return;
    }
    useProgress.setState(res.patch);
    ready = true;
    await push();
  } catch (e) {
    logger.warn('cloud save: pull failed', e);
    ready = true;
  }
}

let started = false;

export function initCloudSave(): void {
  if (started) return;
  started = true;
  onAuthChange((user) => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (user) void pullAndMerge(user.uid);
    else {
      ready = false;
      blocked = false;
    }
  });
  useProgress.subscribe((s, prev) => {
    if (s !== prev) schedule();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'background') flushCloudSave();
  });
}
