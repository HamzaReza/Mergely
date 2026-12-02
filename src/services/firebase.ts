// Firebase JS SDK (not React Native Firebase). Config comes from
// EXPO_PUBLIC_FIREBASE_* env vars; with any of them missing, Firebase is off
// ("disabled" mode): the game runs fully offline as a guest, nothing crashes.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';
import { getFunctions, type Functions } from 'firebase/functions';

import { logger } from '@/utils/logger';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

export const FIREBASE_ENABLED = Boolean(config.apiKey && config.projectId && config.appId);

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  functions: Functions;
}

let services: FirebaseServices | null = null;
let warned = false;

/** The Firebase services, created on first use; null in disabled mode. */
export function firebase(): FirebaseServices | null {
  if (!FIREBASE_ENABLED) {
    if (!warned) {
      warned = true;
      logger.debug('firebase: disabled (EXPO_PUBLIC_FIREBASE_* not set)');
    }
    return null;
  }
  if (services) return services;
  try {
    const app = getApps().length ? getApp() : initializeApp(config);
    let auth: Auth;
    try {
      auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
    } catch {
      auth = getAuth(app); // already initialised (fast refresh)
    }
    // The JS SDK's default WebChannel transport is unreliable on React Native
    // (listeners and transactions stall); long polling always works.
    let db: Firestore;
    try {
      db = initializeFirestore(app, { experimentalForceLongPolling: true });
    } catch {
      db = getFirestore(app); // already initialised (fast refresh)
    }
    services = { app, auth, db, functions: getFunctions(app) };
  } catch (e) {
    logger.warn('firebase: init failed', e);
    return null;
  }
  return services;
}
