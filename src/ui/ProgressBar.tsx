import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useReducedMotionPref, useUi } from './theme';
import { radius, withAlpha } from './tokens';

interface Props {
  /** 0–1. */
  value: number;
  /** Fill colour; brand orange by default. */
  color?: string;
  height?: number;
}

/**
 * A progress track that stays visible at 0 % (recessed track with an inner
 * edge) and fills on the UI thread.
 */
export function ProgressBar({ value, color, height = 12 }: Props) {
  const ui = useUi();
  const reduced = useReducedMotionPref();
  const v = Math.max(0, Math.min(1, value));
  const progress = useSharedValue(v);
  useEffect(() => {
    progress.value = withTiming(v, { duration: reduced ? 0 : 450 });
  }, [progress, reduced, v]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View
      style={[
        styles.track,
        {
          height,
          backgroundColor: ui.dark ? withAlpha('#000000', 0.35) : '#F0DCC5',
          borderColor: ui.dark ? withAlpha('#FFFFFF', 0.08) : withAlpha('#8A4B14', 0.14),
        },
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: color ?? ui.accent, minWidth: v > 0 ? height : 0 },
          fillStyle,
        ]}
      >
        <View style={[styles.shine, { height: Math.max(2, height * 0.28) }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: radius.pill,
    overflow: 'hidden',
    borderWidth: 1,
  },
  fill: { height: '100%', borderRadius: radius.pill },
  shine: {
    marginTop: 2,
    marginHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
});
