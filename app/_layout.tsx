import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/** Hide the native splash at the latest after this long, even if layout never fires. */
const SPLASH_SAFETY_TIMEOUT_MS = 1500;

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function hideSplash() {
  SplashScreen.hideAsync().catch(() => undefined);
}

export default function RootLayout() {
  useEffect(() => {
    const timer = setTimeout(hideSplash, SPLASH_SAFETY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <View style={{ flex: 1 }} onLayout={hideSplash}>
          <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
