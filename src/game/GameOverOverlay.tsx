import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { OVER_CAP } from '@shared/sim';

import { Button } from '@/ui/Button';
import { Coin } from '@/ui/Coin';
import { Overlay } from '@/ui/Overlay';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/theme';
import { colors, radius, space, type, withAlpha } from '@/ui/tokens';

interface Props {
  score: number;
  best: number;
  newRecord: boolean;
  maxTier: number;
  reason: number;
  coins: number;
  /** Daily scored attempt: extra lines instead of revive. */
  dailyLines?: string[];
  reviveCoinsPrice?: number;
  onReviveCoins?: () => void;
  onReviveAd?: () => void;
  onDoubleCoins?: () => void;
  onRetry: () => void;
  onHome: () => void;
}

export function GameOverOverlay({
  score,
  best,
  newRecord,
  maxTier,
  reason,
  coins,
  dailyLines,
  reviveCoinsPrice,
  onReviveCoins,
  onReviveAd,
  onDoubleCoins,
  onRetry,
  onHome,
}: Props) {
  const { t, i18n } = useTranslation();
  const ui = useUi();
  const fmt = new Intl.NumberFormat(i18n.language);
  return (
    <Overlay
      title={t('gameOver.title')}
      message={t(reason === OVER_CAP ? 'gameOver.jarFull' : 'gameOver.overLine')}
      onBack={onHome}
    >
      {newRecord ? (
        <View style={[styles.badge, { backgroundColor: colors.gold }]} accessibilityRole="text">
          <Ionicons name="trophy" size={16} color={colors.ink} />
          <Text font="display" style={styles.badgeText}>
            {t('gameOver.newRecord')}
          </Text>
        </View>
      ) : null}
      <View style={[styles.stats, { backgroundColor: ui.sunken }]}>
        <View style={styles.stat}>
          <Text style={[styles.statLabel, { color: ui.textMuted }]}>{t('gameOver.score')}</Text>
          <Text font="display" style={[styles.statValue, { color: ui.text }]}>
            {fmt.format(score)}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: withAlpha(ui.text, 0.1) }]} />
        <View style={styles.stat}>
          <Text style={[styles.statLabel, { color: ui.textMuted }]}>{t('gameOver.best')}</Text>
          <Text font="display" style={[styles.statValue, { color: ui.text }]}>
            {fmt.format(best)}
          </Text>
        </View>
      </View>
      <View style={styles.tierRow}>
        <Ionicons name="nutrition" size={18} color={ui.success} />
        <Text style={[styles.tier, { color: ui.textMuted }]}>
          {t('gameOver.bestTier', { fruit: t(`fruits.${maxTier}`) })}
        </Text>
      </View>
      {coins > 0 ? (
        <View style={styles.coinsRow}>
          <Coin size={22} />
          <Text font="display" style={[styles.coins, { color: ui.accentText }]}>
            {t('gameOver.coinsEarned', { count: coins })}
          </Text>
        </View>
      ) : null}
      {dailyLines?.map((line) => (
        <Text key={line} style={[styles.tier, styles.center, { color: ui.textMuted }]}>
          {line}
        </Text>
      ))}
      <Button label={t('common.retry')} icon="refresh" onPress={onRetry} />
      {onReviveCoins && reviveCoinsPrice !== undefined ? (
        <Button
          label={t('gameOver.reviveCoins', { price: reviveCoinsPrice })}
          variant="secondary"
          size="md"
          leading={<Coin size={18} />}
          onPress={onReviveCoins}
        />
      ) : null}
      {onReviveAd ? (
        <Button
          label={t('gameOver.reviveAd')}
          variant="secondary"
          size="md"
          icon="play-circle"
          onPress={onReviveAd}
        />
      ) : null}
      {onDoubleCoins ? (
        <Button
          label={t('gameOver.doubleCoins')}
          variant="secondary"
          size="md"
          icon="play-circle"
          onPress={onDoubleCoins}
        />
      ) : null}
      <Button label={t('common.home')} variant="ghost" size="md" icon="home" onPress={onHome} />
    </Overlay>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    borderRadius: radius.pill,
    paddingHorizontal: space.l,
    paddingVertical: space.xs + 1,
  },
  badgeText: { fontSize: 16, fontWeight: '800', color: colors.ink },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.m,
    paddingVertical: space.m,
  },
  stat: { flex: 1, alignItems: 'center' },
  divider: { width: 1.5, alignSelf: 'stretch', marginVertical: space.xs },
  statLabel: { ...type.label },
  statValue: { fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tierRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  tier: { ...type.small },
  center: { textAlign: 'center' },
  coinsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  coins: { fontSize: 20, fontWeight: '700' },
});
