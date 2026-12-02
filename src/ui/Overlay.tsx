import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { colors, radius, space, type } from './tokens';
import { useBackHandler } from './useBackHandler';

interface Props {
  title: string;
  /** Android Back while visible (the topmost popup only). */
  onBack: () => void;
  children: ReactNode;
}

/** A centred card over a dimmed scrim. Registers its own Back handler. */
export function Overlay({ title, onBack, children }: Props) {
  useBackHandler(true, onBack);
  const reduced = useReducedMotion();
  return (
    <Animated.View
      style={styles.scrim}
      entering={reduced ? undefined : FadeIn.duration(180)}
      exiting={reduced ? undefined : FadeOut.duration(140)}
      accessibilityViewIsModal
    >
      <Animated.View style={styles.card} entering={reduced ? undefined : ZoomIn.duration(220)}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <View style={styles.body}>{children}</View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.paper,
    borderRadius: radius.l,
    paddingVertical: space.xl,
    paddingHorizontal: space.xl,
    alignItems: 'stretch',
  },
  title: { ...type.title, color: colors.ink, textAlign: 'center' },
  body: { marginTop: space.l, gap: space.m },
});
