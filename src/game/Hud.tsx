import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { HUD_HEIGHT, NEXT_SLOT, SIDE_MARGIN, type Layout } from '@/render/layout';
import { IconButton } from '@/ui/IconButton';
import { colors, radius, space, type } from '@/ui/tokens';

interface Props {
  layout: Layout;
  score: number;
  best: number;
  combo: number;
  nextTier: number;
  reducedMotion: boolean;
  /** Dark theme background: light HUD text. */
  dark?: boolean;
  onPause: () => void;
}

export function Hud({ layout, score, best, combo, nextTier, reducedMotion, dark, onPause }: Props) {
  const { t, i18n } = useTranslation();
  const fmt = new Intl.NumberFormat(i18n.language);
  const bump = useSharedValue(1);
  const comboScale = useSharedValue(0);

  useEffect(() => {
    if (score > 0 && !reducedMotion)
      bump.value = withSequence(withTiming(1.12, { duration: 90 }), withSpring(1));
  }, [bump, reducedMotion, score]);
  useEffect(() => {
    comboScale.value =
      combo >= 2
        ? reducedMotion
          ? 1
          : withSequence(withTiming(1.25, { duration: 100 }), withSpring(1))
        : withTiming(0, { duration: 150 });
  }, [combo, comboScale, reducedMotion]);

  const scoreStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  const comboStyle = useAnimatedStyle(() => ({
    transform: [{ scale: comboScale.value }],
    opacity: comboScale.value > 0 ? 1 : 0,
  }));

  return (
    <View style={[styles.hud, { top: layout.hudTop, height: HUD_HEIGHT }]} pointerEvents="box-none">
      <IconButton icon="pause" label={t('game.pause')} onPress={onPause} />
      <View style={styles.center} accessible accessibilityLabel={t('game.scoreLabel', { score })}>
        <Animated.Text style={[styles.score, dark && styles.light, scoreStyle]}>
          {fmt.format(score)}
        </Animated.Text>
        <Text style={[styles.best, dark && styles.lightSoft]}>
          {t('game.best')} {fmt.format(best)}
        </Text>
      </View>
      <View
        style={styles.next}
        accessible
        accessibilityLabel={t('game.nextLabel', { fruit: t(`fruits.${nextTier}`) })}
      >
        <Text style={[styles.nextLabel, dark && styles.lightSoft]}>{t('game.next')}</Text>
        {/* The fruit itself is drawn by the board canvas at layout.nextX/nextY. */}
        <View style={styles.nextSlot} />
      </View>
      <Animated.View style={[styles.combo, comboStyle]} pointerEvents="none">
        <Text style={styles.comboText}>{t('game.combo', { count: combo })}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  hud: {
    position: 'absolute',
    left: SIDE_MARGIN,
    right: SIDE_MARGIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  center: { alignItems: 'center', flex: 1 },
  light: { color: '#FFFFFF' },
  lightSoft: { color: 'rgba(255,255,255,0.8)' },
  score: { ...type.display, color: colors.ink, fontVariant: ['tabular-nums'] },
  best: { ...type.label, color: colors.inkSoft },
  next: {
    width: 64 + 44 + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.xs,
  },
  nextLabel: { ...type.label, color: colors.inkSoft },
  nextSlot: {
    width: NEXT_SLOT,
    height: NEXT_SLOT,
    borderRadius: radius.m,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  combo: {
    position: 'absolute',
    bottom: -18,
    alignSelf: 'center',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  comboText: {
    ...type.heading,
    color: colors.primaryInk,
    backgroundColor: colors.primary,
    paddingHorizontal: space.m,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
