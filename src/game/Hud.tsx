import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { HUD_HEIGHT, SIDE_MARGIN, type Layout } from '@/render/layout';
import { IconButton } from '@/ui/IconButton';
import { Text } from '@/ui/Text';
import { DARK_UI, LIGHT_UI } from '@/ui/theme';
import { colors, radius, space, withAlpha } from '@/ui/tokens';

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

/** Width of each side of the HUD row; equal sides keep the score centred. */
const SIDE = 108;
/**
 * The next-fruit ring. The fruit itself is drawn by the board canvas at
 * layout.nextX/nextY (stem included), so the ring is centred there, sized to
 * hold the whole sprite, and has no fill (it sits on top of the canvas).
 */
const RING = 70;

export function Hud({ layout, score, best, combo, nextTier, reducedMotion, dark, onPause }: Props) {
  const { t, i18n } = useTranslation();
  const fmt = new Intl.NumberFormat(i18n.language);
  const ui = dark ? DARK_UI : LIGHT_UI;
  const ink = dark ? '#FFFFFF' : colors.ink;
  const soft = dark ? 'rgba(255,255,255,0.78)' : colors.inkSoft;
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

  // The ring's centre in HUD coordinates (the HUD starts at SIDE_MARGIN, hudTop).
  const ringLeft = layout.nextX - SIDE_MARGIN - RING / 2;
  const ringTop = layout.nextY - layout.hudTop - RING / 2;

  return (
    <View style={[styles.hud, { top: layout.hudTop, height: HUD_HEIGHT }]} pointerEvents="box-none">
      <View style={styles.side}>
        <IconButton icon="pause" label={t('game.pause')} onPress={onPause} ui={ui} />
      </View>
      <View style={styles.center} accessible accessibilityLabel={t('game.scoreLabel', { score })}>
        <Animated.View style={scoreStyle}>
          <Text
            font="display"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              styles.score,
              {
                color: ink,
                textShadowColor: dark ? 'rgba(0,0,0,0.35)' : withAlpha('#B8430A', 0.22),
              },
            ]}
          >
            {fmt.format(score)}
          </Text>
        </Animated.View>
        <View style={styles.bestRow}>
          <Ionicons name="trophy" size={13} color={dark ? colors.goldLight : '#B07D00'} />
          <Text style={[styles.best, { color: soft }]}>
            {t('game.best')} {fmt.format(best)}
          </Text>
        </View>
      </View>
      <View style={styles.side} pointerEvents="none" />
      <View
        style={[
          styles.ring,
          {
            left: ringLeft,
            top: ringTop,
            borderColor: dark ? 'rgba(255,255,255,0.35)' : withAlpha('#8A4B14', 0.22),
          },
        ]}
        accessible
        accessibilityLabel={t('game.nextLabel', { fruit: t(`fruits.${nextTier}`) })}
        pointerEvents="none"
      >
        <View style={[styles.nextTag, { backgroundColor: dark ? '#FFFFFF' : colors.ink }]}>
          <Text
            numberOfLines={1}
            style={[styles.nextText, { color: dark ? colors.ink : '#FFFFFF' }]}
          >
            {t('game.next')}
          </Text>
        </View>
      </View>
      <Animated.View style={[styles.combo, comboStyle]} pointerEvents="none">
        <View style={styles.comboPill}>
          <Ionicons name="flash" size={18} color={colors.primaryInk} />
          <Text font="display" style={styles.comboText}>
            {t('game.combo', { count: combo })}
          </Text>
        </View>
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
  },
  side: { width: SIDE, alignItems: 'flex-start', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center' },
  score: {
    fontSize: 44,
    lineHeight: 52,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 1,
  },
  bestRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: -2 },
  best: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  ring: {
    position: 'absolute',
    width: RING,
    height: RING,
    borderRadius: radius.l,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  nextTag: {
    position: 'absolute',
    bottom: -9,
    paddingHorizontal: space.s,
    paddingVertical: 1,
    borderRadius: radius.pill,
    maxWidth: RING + 24,
  },
  nextText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' },
  combo: {
    position: 'absolute',
    bottom: -20,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  comboPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    borderBottomWidth: 3,
    borderBottomColor: colors.primaryLip,
    paddingHorizontal: space.m,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  comboText: { fontSize: 18, fontWeight: '800', color: colors.primaryInk },
});
