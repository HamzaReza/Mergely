import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ECONOMY } from '@/config/economy';
import { BAR_HEIGHT, SIDE_MARGIN, type Layout } from '@/render/layout';
import { useProgress } from '@/state/progressStore';
import { TOUCH, colors, radius, space, type } from '@/ui/tokens';

import { boosterCost, stockOf, type Booster } from './boosters';

const ICONS: Record<Booster, ComponentProps<typeof Ionicons>['name']> = {
  hammer: 'hammer',
  shake: 'pulse',
  reroll: 'shuffle',
};

interface Props {
  layout: Layout;
  used: Record<Booster, number>;
  hammerActive: boolean;
  disabled: boolean;
  onUse: (b: Booster) => void;
}

export function BoosterBar({ layout, used, hammerActive, disabled, onUse }: Props) {
  const { t } = useTranslation();
  const progress = useProgress();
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
        return (
          <Pressable
            key={b}
            onPress={() => onUse(b)}
            disabled={off}
            accessibilityRole="button"
            accessibilityLabel={t(`boosters.${b}Label`, { detail })}
            accessibilityState={{ disabled: off, selected: active }}
            style={({ pressed }) => [
              styles.btn,
              active && styles.active,
              off && styles.off,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={ICONS[b]} size={26} color={active ? '#FFFFFF' : colors.ink} />
            <Text style={[styles.label, active && styles.activeText]}>{t(`boosters.${b}`)}</Text>
            <View style={[styles.badge, stock === 0 && styles.priceBadge]}>
              <Text style={styles.badgeText}>{stock > 0 ? stock : boosterCost(b)}</Text>
            </View>
          </Pressable>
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
    gap: space.l,
  },
  btn: {
    width: 84,
    minHeight: TOUCH + 20,
    borderRadius: radius.m,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space.xs,
  },
  active: { backgroundColor: colors.danger, borderColor: colors.danger },
  activeText: { color: '#FFFFFF' },
  off: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.95 }] },
  label: { ...type.small, color: colors.ink, fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: -8,
    right: -8,
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 6,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceBadge: { backgroundColor: colors.gold },
  badgeText: { ...type.small, color: '#FFFFFF', fontWeight: '800' },
});
