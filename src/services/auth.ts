// Google sign-in -> Firebase Auth (signInWithCredential). Guests are never
// blocked; sign-in links purchases (RevenueCat logIn) and the cloud save.

import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut as fbSignOut,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';

import { useAuth, type AuthUser } from '@/state/authStore';
import { logger } from '@/utils/logger';

import { track } from './analytics';
import { FIREBASE_ENABLED, firebase } from './firebase';

export type AuthListener = (user: AuthUser | null, previous: AuthUser | null) => void;
const listeners = new Set<AuthListener>();

/** Services (cloud save, purchases) subscribe to sign-in / sign-out. */
export function onAuthChange(l: AuthListener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

type BeforeSignOut = () => Promise<void>;
const beforeSignOut = new Set<BeforeSignOut>();

/**
 * Work that needs the account still signed in (the cloud save's final push).
 * Each hook caps its own wait; sign-out continues whatever they do.
 */
export function onBeforeSignOut(hook: BeforeSignOut): () => void {
  beforeSignOut.add(hook);
  return () => beforeSignOut.delete(hook);
}

let started = false;

export function initAuth(): void {
  if (started) return;
  started = true;
  const fb = firebase();
  if (!fb) {
    useAuth.getState().set({ status: 'disabled', user: null });
    return;
  }
  GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });
  onAuthStateChanged(fb.auth, (u) => {
    const previous = useAuth.getState().user;
    const user: AuthUser | null = u
      ? { uid: u.uid, displayName: u.displayName, email: u.email, emailVerified: u.emailVerified }
      : null;
    useAuth.getState().set({ status: user ? 'signedIn' : 'guest', user });
    if (previous?.uid !== user?.uid) {
      for (const l of listeners) {
        try {
          l(user, previous);
        } catch (e) {
          logger.warn('auth listener failed', e);
        }
      }
    }
  });
}

export type SignInResult =
  'ok' | 'cancelled' | 'noPlayServices' | 'network' | 'failed' | 'disabled';

export async function signInWithGoogle(): Promise<SignInResult> {
  const fb = firebase();
  if (!fb || !FIREBASE_ENABLED) return 'disabled';
  useAuth.getState().set({ busy: true });
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const res = await GoogleSignin.signIn();
    if (res.type !== 'success') return 'cancelled';
    const idToken = res.data.idToken;
    if (!idToken) return 'failed';
    await signInWithCredential(fb.auth, GoogleAuthProvider.credential(idToken));
    return 'ok';
  } catch (e) {
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED) return 'cancelled';
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return 'noPlayServices';
    }
    const msg = String((e as { code?: string })?.code ?? e);
    logger.warn('sign-in failed', msg);
    return msg.includes('network') ? 'network' : 'failed';
  } finally {
    useAuth.getState().set({ busy: false });
  }
}

export async function signOut(): Promise<void> {
  if (!firebase()) return;
  track('sign_out', {});
  await Promise.all(
    [...beforeSignOut].map((hook) =>
      hook().catch((e) => logger.warn('before sign-out hook failed', e)),
    ),
  );
  await endSession();
}

/** Google and Firebase sign-out, without the before-sign-out hooks. */
async function endSession(): Promise<void> {
  const fb = firebase();
  if (!fb) return;
  try {
    await GoogleSignin.signOut();
  } catch (e) {
    logger.warn('google sign-out failed', e);
  }
  await fbSignOut(fb.auth);
}

/** Deletes the account through the authenticated callable (uses only auth.uid). */
export async function deleteMyAccount(): Promise<boolean> {
  const fb = firebase();
  if (!fb || !fb.auth.currentUser) return false;
  try {
    await httpsCallable(fb.functions, 'deleteMyAccount')({});
    // No final push: it would write the deleted save back.
    track('sign_out', {});
    await endSession();
    return true;
  } catch (e) {
    logger.warn('delete account failed', e);
    return false;
  }
}
