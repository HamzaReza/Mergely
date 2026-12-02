import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ECONOMY } from '@/config/economy';
import { BAR_HEIGHT, SIDE_MARGIN, type Layout } from '@/render/layout';
import { useProgress } from '@/state/progressStore';
import { Coin } from '@/ui/Coin';
import { Raised } from '@/ui/Raised';
import { Text } from '@/ui/Text';
import { DARK_UI, LIGHT_UI, shadow } from '@/ui/theme';
import { colors, radius, space, withAlpha } from '@/ui/tokens';

import { boosterCost, stockOf, type Booster } from './boosters';

const ICONS: Record<Booster, ComponentProps<typeof Ionicons>['name']> = {
  hammer: 'hammer',
  shake: 'pulse',
  reroll: 'shuffle',
};
const HUES: Record<Booster, string> = {
  hammer: '#E03131',
  shake: '#7048E8',
  reroll: '#1C7ED6',
};

interface Props {
  layout: Layout;
  used: Record<Booster, number>;
  hammerActive: boolean;
  disabled: boolean;
  /** Dark board theme: dark buttons. */
  dark?: boolean;
  onUse: (b: Booster) => void;
}

export function BoosterBar({ layout, used, hammerActive, disabled, dark, onUse }: Props) {
  const { t } = useTranslation();
  const progress = useProgress();
  const ui = dark ? DARK_UI : LIGHT_UI;
  return (
    <View style={[styles.bar, { top: layout.barTop, height: BAR_HEIGHT }]} pointerEvents="box-none">
      {(['hammer', 'shake', 'reroll'] as Booster[]).map((b) => {
        const stock = stockOf(progress, b);
        const left = ECONOMY.boosterUsesPerGame - used[b];
        const detail =
          stock > 0
            ? t('boosters.owned', { count: stock })
            : t('boosters.price', { price: boosterCost(b) });
        const active = b === 'hammer' && hammerActive;
        const off = disabled || left <= 0;
        const ink = active ? '#FFFFFF' : ui.text;
        return (
          <Raised
            key={b}
            onPress={() => onUse(b)}
            disabled={off}
            accessibilityRole="button"
            accessibilityLabel={t(`boosters.${b}Label`, { detail })}
            accessibilityState={{ disabled: off, selected: active }}
            face={active ? ui.danger : ui.surface}
            lip={active ? ui.dangerLip : ui.surfaceLip}
            radius={radius.m + 2}
            lipStyle={shadow(ui, 1)}
            style={[styles.btn, off && styles.off]}
            faceStyle={[styles.face, { borderColor: active ? ui.danger : ui.surfaceLip }]}
          >
            <View
              style={[
                styles.icon,
                { backgroundColor: active ? 'rgba(255,255,255,0.2)' : withAlpha(HUES[b], 0.14) },
              ]}
            >
              <Ionicons name={ICONS[b]} size={22} color={active ? '#FFFFFF' : HUES[b]} />
            </View>
            <Text
              font="display"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.label, { color: ink }]}
            >
              {t(`boosters.${b}`)}
            </Text>
            {stock > 0 ? (
              <View style={[styles.badge, { backgroundColor: ui.accent, borderColor: ui.surface }]}>
                <Text style={styles.badgeText}>{stock}</Text>
              </View>
            ) : (
              <View
                style={[
                  styles.badge,
                  styles.price,
                  { backgroundColor: colors.goldLight, borderColor: ui.surface },
                ]}
              >
                <Coin size={13} />
                <Text style={[styles.badgeText, { color: colors.ink }]}>{boosterCost(b)}</Text>
              </View>
            )}
          </Raised>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: SIDE_MARGIN,
    right: SIDE_MARGIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.m,
  },
  btn: { flex: 1, maxWidth: 104 },
  face: {
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: space.xs + 2,
    paddingHorizontal: space.xs,
    borderWidth: 1,
  },
  off: { opacity: 0.45 },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 14, fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: -9,
    right: -7,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  price: { flexDirection: 'row', gap: 3, paddingHorizontal: 5 },
  badgeText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
});
