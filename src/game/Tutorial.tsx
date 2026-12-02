// Text-free first-game tutorial: (1) a finger slides across the jar until the
// player touches, (2) the finger lifts until the first drop, (3) a highlight on
// the first merge. Screen readers get one spoken explanation.

import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { Layout } from '@/render/layout';
import { colors } from '@/ui/tokens';

export type TutorialStep = 'drag' | 'release' | 'merge' | 'done';

interface Props {
  step: TutorialStep;
  layout: Layout;
  reducedMotion: boolean;
}

export function Tutorial({ step, layout, reducedMotion }: Props) {
  const { t } = useTranslation();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const opacity = useSharedValue(0);
  const span = layout.boardW * 0.32;

  useEffect(() => {
    cancelAnimation(x);
    cancelAnimation(y);
    if (step === 'done') {
      opacity.value = withTiming(0, { duration: 200 });
      return;
    }
    opacity.value = withTiming(step === 'merge' ? 0 : 1, { duration: 250 });
    if (step === 'drag') {
      y.value = 0;
      x.value = reducedMotion
        ? 0
        : withRepeat(
            withSequence(
              withTiming(-span, { duration: 900 }),
              withTiming(span, { duration: 1400 }),
              withTiming(0, { duration: 700 }),
            ),
            -1,
          );
    } else if (step === 'release') {
      x.value = 0;
      y.value = reducedMotion
        ? 0
        : withRepeat(
            withSequence(withTiming(-28, { duration: 450 }), withTiming(0, { duration: 450 })),
            -1,
          );
    }
  }, [opacity, reducedMotion, span, step, x, y]);

  const handStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  if (step === 'done') return null;
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessible
      accessibilityLabel={t('tutorial.label')}
      accessibilityLiveRegion="polite"
    >
      <Animated.View
        style={[
          styles.hand,
          {
            left: layout.boardX + layout.boardW / 2 - 28,
            top: layout.boardY + layout.boardH * 0.3,
          },
          handStyle,
        ]}
      >
        <View style={styles.halo} />
        <Ionicons name="hand-left" size={56} color={colors.ink} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  hand: {
    position: 'absolute',
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    top: -6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(232, 89, 12, 0.35)',
  },
});
