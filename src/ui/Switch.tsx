import { useEffect } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { surfaceColors, useReducedMotionPref, type ThemeUi } from './theme';
import { radius } from './tokens';

interface Props {
  ui: ThemeUi;
  value: boolean;
}

const TRACK_W = 50;
const TRACK_H = 30;
const THUMB = 24;
const PAD = (TRACK_H - THUMB) / 2;
const TRAVEL = TRACK_W - THUMB - PAD * 2;

/**
 * A brand-orange switch drawn with views. It is visual only: the row around
 * it owns the press and the `switch` accessibility role, so the whole row is
 * the touch target. The thumb slides on the UI thread and follows RTL.
 */
export function Switch({ ui, value }: Props) {
  const reduced = useReducedMotionPref();
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(value ? 1 : 0, { duration: reduced ? 0 : 160 });
  }, [on, reduced, value]);
  const dir = I18nManager.isRTL ? -1 : 1;
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: on.value * TRAVEL * dir }],
  }));
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, { backgroundColor: value ? ui.accent : surfaceColors(ui).track }]}
    >
      <Animated.View style={[styles.thumb, thumbStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: radius.pill,
    padding: PAD,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 1px 3px rgba(0,0,0,0.25)',
  },
});
