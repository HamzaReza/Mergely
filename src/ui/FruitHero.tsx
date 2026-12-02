import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { FruitIcon } from './FruitIcon';
import { useReducedMotionPref, useUi } from './theme';
import { withAlpha } from './tokens';

/** Hero layout: tier, size (dp) and centre as a fraction of the hero box. */
const FRUITS = [
  { tier: 0, size: 42, x: 0.12, y: 0.62, ms: 1700, delay: 300 },
  { tier: 2, size: 56, x: 0.25, y: 0.3, ms: 2100, delay: 0 },
  { tier: 6, size: 76, x: 0.31, y: 0.7, ms: 2400, delay: 500 },
  { tier: 10, size: 128, x: 0.55, y: 0.52, ms: 2800, delay: 200 },
  { tier: 3, size: 62, x: 0.79, y: 0.28, ms: 1900, delay: 700 },
  { tier: 1, size: 52, x: 0.87, y: 0.68, ms: 2200, delay: 100 },
] as const;

const HEIGHT = 150;
const AMPLITUDE = 7;

function Bobbing({
  tier,
  size,
  ms,
  delay,
  still,
}: {
  tier: number;
  size: number;
  ms: number;
  delay: number;
  still: boolean;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) {
      cancelAnimation(t);
      t.value = 0;
      return undefined;
    }
    const ease = Easing.inOut(Easing.quad);
    t.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: ms, easing: ease }),
          withTiming(0, { duration: ms, easing: ease }),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(t);
  }, [delay, ms, still, t]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -AMPLITUDE * t.value }, { rotate: `${(t.value - 0.5) * 8}deg` }],
  }));
  return (
    <Animated.View style={style}>
      <FruitIcon tier={tier} size={size} />
    </Animated.View>
  );
}

/** Home's hero: a cluster of fruits gently floating over a warm glow. Decorative. */
export function FruitHero() {
  const ui = useUi();
  const reduced = useReducedMotionPref();
  return (
    <View
      style={styles.hero}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <View
        style={[styles.glow, { backgroundColor: withAlpha(ui.accent, ui.dark ? 0.16 : 0.12) }]}
      />
      <View
        style={[styles.glowSmall, { backgroundColor: withAlpha('#F2B705', ui.dark ? 0.14 : 0.16) }]}
      />
      {FRUITS.map((f) => (
        <View
          key={f.tier}
          style={[
            styles.slot,
            {
              left: `${f.x * 100}%`,
              top: f.y * HEIGHT - f.size / 2,
              marginLeft: -f.size / 2,
            },
          ]}
        >
          <Bobbing tier={f.tier} size={f.size} ms={f.ms} delay={f.delay} still={reduced} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: HEIGHT, width: '100%', maxWidth: 360, alignSelf: 'center' },
  glow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    left: '55%',
    marginLeft: -95,
    top: HEIGHT / 2 - 95 + 4,
  },
  glowSmall: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    left: '22%',
    marginLeft: -60,
    top: HEIGHT / 2 - 50,
  },
  slot: { position: 'absolute' },
});
