import Constants from 'expo-constants';

/**
 * Server features: daily leaderboard submission and server-side purchase
 * fulfilment. With false, everyone is fulfilled on the device and daily scores
 * stay local (both paths are implemented and tested).
 */
export const USE_SERVER_FUNCTIONS = true;

export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? '';
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? '';
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '';

export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
export const PLAY_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions';
