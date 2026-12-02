import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { shadow, useUi } from './theme';
import { useToast } from './toastStore';
import { radius, space, type } from './tokens';

const TOAST_MS = 2200;

/** One toast at a time, top of the screen, announced to screen readers. */
export function ToastHost() {
  const { message, id, clear } = useToast();
  const insets = useSafeAreaInsets();
  const ui = useUi();
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => clear(id), TOAST_MS);
    return () => clearTimeout(t);
  }, [clear, id, message]);
  if (!message) return null;
  return (
    <View style={[styles.wrap, { top: insets.top + 8 }]} pointerEvents="none">
      <Animated.View
        key={id}
        entering={FadeInUp.duration(180)}
        exiting={FadeOutUp.duration(150)}
        style={[styles.toast, { backgroundColor: ui.dark ? '#FFF1E2' : '#3B2A1A' }, shadow(ui, 2)]}
      >
        <Text
          style={[styles.text, { color: ui.dark ? '#3B2A1A' : '#FFFFFF' }]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: {
    borderRadius: radius.pill,
    paddingHorizontal: space.l + 2,
    paddingVertical: space.s + 4,
    maxWidth: '90%',
  },
  text: { ...type.label, fontWeight: '700', textAlign: 'center' },
});
