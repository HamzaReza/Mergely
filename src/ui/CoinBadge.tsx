import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useProgress } from '@/state/progressStore';

import { TOUCH, colors, radius, space, type } from './tokens';

interface Props {
  onPress?: () => void;
}

export function CoinBadge({ onPress }: Props) {
  const { t, i18n } = useTranslation();
  const coins = useProgress((s) => s.coins);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={t('common.coinBalance', { count: coins })}
      style={styles.badge}
    >
      <Ionicons name="ellipse" size={18} color={colors.gold} />
      <Text style={styles.text}>{new Intl.NumberFormat(i18n.language).format(coins)}</Text>
      {onPress ? <Ionicons name="add-circle" size={18} color={colors.primary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.m,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  text: { ...type.label, color: colors.ink, fontVariant: ['tabular-nums'] },
});
