import { applyLanguage } from '@/i18n';

import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initAudio, setSoundEnabled } from '@/services/audio';
import { startServices } from '@/services/startup';
import { setVibrationEnabled } from '@/services/haptics';
import { useGameStore } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { useSettings } from '@/state/settingsStore';
import { MockAdHost } from '@/ui/MockAdHost';
import { ToastHost } from '@/ui/Toast';

/** Hide the native splash at the latest after this long, even if layout never fires. */
const SPLASH_SAFETY_TIMEOUT_MS = 1500;

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function hideSplash() {
  SplashScreen.hideAsync().catch(() => undefined);
}

function allHydrated(): boolean {
  return (
    useSettings.persist.hasHydrated() &&
    useProgress.persist.hasHydrated() &&
    useGameStore.persist.hasHydrated()
  );
}

/** Waits for the persisted stores (AsyncStorage) before the first screen. */
function useHydrated(): boolean {
  const [ready, setReady] = useState(allHydrated);
  useEffect(() => {
    if (ready) return undefined;
    const check = () => {
      if (allHydrated()) setReady(true);
    };
    const subs = [
      useSettings.persist.onFinishHydration(check),
      useProgress.persist.onFinishHydration(check),
      useGameStore.persist.onFinishHydration(check),
    ];
    check();
    return () => subs.forEach((u) => u());
  }, [ready]);
  return ready;
}

export default function RootLayout() {
  const hydrated = useHydrated();

  useEffect(() => {
    const timer = setTimeout(hideSplash, SPLASH_SAFETY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  // The language setting applies once the settings are loaded.
  useEffect(() => {
    if (hydrated) applyLanguage(useSettings.getState().language);
  }, [hydrated]);

  // Sound and vibration toggles drive the services directly.
  useEffect(() => {
    const apply = (s: { sound: boolean; vibration: boolean }) => {
      setSoundEnabled(s.sound);
      setVibrationEnabled(s.vibration);
    };
    apply(useSettings.getState());
    return useSettings.subscribe(apply);
  }, []);

  // Startup work runs after the first frame, never before it.
  useEffect(() => {
    if (!hydrated) return undefined;
    const id = requestIdleCallback(() => {
      useProgress.getState().recordSessionStart();
      void initAudio();
      startServices((url) => router.push(url.includes('daily') ? '/daily' : '/'));
    });
    return () => cancelIdleCallback(id);
  }, [hydrated]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <View
          style={{ flex: 1, backgroundColor: '#FFF4E3' }}
          onLayout={hydrated ? hideSplash : undefined}
        >
          {hydrated ? <Stack screenOptions={{ headerShown: false, animation: 'fade' }} /> : null}
          <ToastHost />
          <MockAdHost />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
