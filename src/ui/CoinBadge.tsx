import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useProgress } from '@/state/progressStore';

import { Coin } from './Coin';
import { Raised } from './Raised';
import { Text } from './Text';
import { shadow, useUi } from './theme';
import { TOUCH, radius, space } from './tokens';

interface Props {
  onPress?: () => void;
}

/** The coin balance pill; with `onPress` it opens the Shop (a "+" shows that). */
export function CoinBadge({ onPress }: Props) {
  const { t, i18n } = useTranslation();
  const ui = useUi();
  const coins = useProgress((s) => s.coins);
  return (
    <Raised
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={t('common.coinBalance', { count: coins })}
      face={ui.surface}
      lip={ui.surfaceLip}
      depth={3}
      radius={radius.pill}
      lipStyle={shadow(ui, 1)}
      faceStyle={[styles.badge, { borderColor: ui.surfaceLip }]}
    >
      <Coin size={22} />
      <Text font="display" style={[styles.text, { color: ui.text }]}>
        {new Intl.NumberFormat(i18n.language).format(coins)}
      </Text>
      {onPress ? (
        <View style={[styles.plus, { backgroundColor: ui.accent }]}>
          <Ionicons name="add" size={16} color={ui.onAccent} />
        </View>
      ) : null}
    </Raised>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingStart: space.s + 2,
    paddingEnd: space.s,
    borderWidth: 1,
  },
  text: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 24 },
  plus: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
