import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from './toast';
import { colors, radius, space, type } from './tokens';

const TOAST_MS = 2200;

/** One toast at a time, top of the screen, announced to screen readers. */
export function ToastHost() {
  const { message, id, clear } = useToast();
  const insets = useSafeAreaInsets();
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
        style={styles.toast}
      >
        <Text style={styles.text} accessibilityLiveRegion="polite" accessibilityRole="alert">
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: {
    backgroundColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: space.l,
    paddingVertical: space.s + 2,
    maxWidth: '90%',
  },
  text: { ...type.label, color: '#FFFFFF', textAlign: 'center' },
});
