import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { OVER_CAP } from '@shared/sim';

import { Button } from '@/ui/Button';
import { Overlay } from '@/ui/Overlay';
import { colors, radius, space, type } from '@/ui/tokens';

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
  const fmt = new Intl.NumberFormat(i18n.language);
  return (
    <Overlay title={t('gameOver.title')} onBack={onHome}>
      <Text style={styles.reason}>
        {t(reason === OVER_CAP ? 'gameOver.jarFull' : 'gameOver.overLine')}
      </Text>
      {newRecord ? (
        <View style={styles.badge} accessibilityRole="text">
          <Text style={styles.badgeText}>{t('gameOver.newRecord')}</Text>
        </View>
      ) : null}
      <View style={styles.row}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>{t('gameOver.score')}</Text>
          <Text style={styles.statValue}>{fmt.format(score)}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>{t('gameOver.best')}</Text>
          <Text style={styles.statValue}>{fmt.format(best)}</Text>
        </View>
      </View>
      <Text style={styles.tier}>{t('gameOver.bestTier', { fruit: t(`fruits.${maxTier}`) })}</Text>
      {coins > 0 ? (
        <Text style={styles.coins}>{t('gameOver.coinsEarned', { count: coins })}</Text>
      ) : null}
      {dailyLines?.map((line) => (
        <Text key={line} style={styles.tier}>
          {line}
        </Text>
      ))}
      <Button label={t('common.retry')} onPress={onRetry} />
      {onReviveCoins && reviveCoinsPrice !== undefined ? (
        <Button
          label={t('gameOver.reviveCoins', { price: reviveCoinsPrice })}
          variant="secondary"
          onPress={onReviveCoins}
        />
      ) : null}
      {onReviveAd ? (
        <Button label={t('gameOver.reviveAd')} variant="secondary" onPress={onReviveAd} />
      ) : null}
      {onDoubleCoins ? (
        <Button label={t('gameOver.doubleCoins')} variant="secondary" onPress={onDoubleCoins} />
      ) : null}
      <Button label={t('common.home')} variant="secondary" onPress={onHome} />
    </Overlay>
  );
}

const styles = StyleSheet.create({
  reason: { ...type.body, color: colors.inkSoft, textAlign: 'center' },
  badge: {
    alignSelf: 'center',
    backgroundColor: colors.gold,
    borderRadius: radius.pill,
    paddingHorizontal: space.l,
    paddingVertical: space.xs,
  },
  badgeText: { ...type.label, color: colors.ink, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: space.s },
  stat: { alignItems: 'center' },
  statLabel: { ...type.label, color: colors.inkSoft },
  statValue: { ...type.display, color: colors.ink, fontVariant: ['tabular-nums'] },
  tier: { ...type.small, color: colors.inkSoft, textAlign: 'center', marginBottom: space.s },
  coins: { ...type.heading, color: colors.primary, textAlign: 'center' },
});
