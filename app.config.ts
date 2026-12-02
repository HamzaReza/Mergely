import type { ConfigContext, ExpoConfig } from 'expo/config';

// Google's published sample AdMob app ID. Used whenever no real ID is set
// (development and preview builds); production must set its own.
const ADMOB_SAMPLE_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE || 'com.mergely.fruit.app';
// Defaults so eas-cli (which doesn't read .env) finds the project; not secrets.
const EXPO_OWNER = process.env.EXPO_OWNER || 'hamzareza';
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID || '04368ec3-24e0-4a3b-8a3e-ecb939bffd06';
const ADMOB_APP_ID = process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID || ADMOB_SAMPLE_APP_ID;

// R8 removes WorkManager's Room-generated WorkDatabase_Impl (loaded by
// reflection), which crashes release builds at launch. Required from day one.
const PROGUARD_RULES = [
  '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
  '-keep class androidx.work.impl.WorkDatabase_Impl { *; }',
  '-keep class androidx.work.impl.** { *; }',
].join('\n');

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Mergely',
  slug: 'mergely',
  scheme: 'mergely',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  platforms: ['android'],
  icon: './assets/images/icon.png',
  ...(EXPO_OWNER ? { owner: EXPO_OWNER } : {}),
  android: {
    package: ANDROID_PACKAGE,
    predictiveBackGestureEnabled: false,
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-foreground.png',
      monochromeImage: './assets/images/adaptive-monochrome.png',
      backgroundColor: '#FFE6C7',
    },
    // Added by default by some libraries; the game needs none of them.
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.RECORD_AUDIO',
    ],
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      { backgroundColor: '#FFF4E6', image: './assets/images/splash-icon.png', imageWidth: 200 },
    ],
    ['expo-notifications', { color: '#FF7A45', icon: './assets/images/notification-icon.png' }],
    'expo-localization',
    ['react-native-google-mobile-ads', { androidAppId: ADMOB_APP_ID }],
    [
      'react-native-audio-api',
      { iosBackgroundMode: false, androidForegroundService: false, androidPermissions: [] },
    ],
    '@react-native-google-signin/google-signin',
    'expo-dev-client',
    [
      'expo-build-properties',
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          extraProguardRules: PROGUARD_RULES,
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
  },
});
