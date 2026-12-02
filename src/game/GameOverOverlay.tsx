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
  onRetry: () => void;
  onHome: () => void;
}

export function GameOverOverlay({
  score,
  best,
  newRecord,
  maxTier,
  reason,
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
      <Button label={t('common.retry')} onPress={onRetry} />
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
});
