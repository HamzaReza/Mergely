import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TIER_COUNT } from '@shared/sim';

import { collectionReward } from '@/game/economy';
import { useProgress } from '@/state/progressStore';
import { useSettings } from '@/state/settingsStore';
import { Card } from '@/ui/Card';
import { FruitIcon } from '@/ui/FruitIcon';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { colors, space, type } from '@/ui/tokens';

export default function CollectionScreen() {
  const { t } = useTranslation();
  const discovered = useProgress((s) => s.discoveredTiers);
  const bestTier = useProgress((s) => s.bestTier);
  const colorBlind = useSettings((s) => s.colorBlind);
  const count = discovered.filter(Boolean).length;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('collection.title')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.body}>{t('collection.body')}</Text>
        <Text style={styles.progress}>
          {t('collection.progress', { count, total: TIER_COUNT })}
        </Text>
        {count > 0 ? (
          <Text style={styles.body}>
            {t('collection.bestTier', { fruit: t(`fruits.${bestTier}`) })}
          </Text>
        ) : null}
        <View style={styles.grid}>
          {Array.from({ length: TIER_COUNT }, (_, tier) => {
            const known = discovered[tier];
            return (
              <Card key={tier} style={styles.cell}>
                <View
                  accessible
                  accessibilityLabel={known ? t(`fruits.${tier}`) : t('collection.unknown')}
                  style={styles.cellInner}
                >
                  <FruitIcon
                    tier={tier}
                    size={64}
                    silhouette={!known}
                    symbol={colorBlind && known}
                  />
                  <Text style={styles.name} numberOfLines={1}>
                    {known ? t(`fruits.${tier}`) : '?'}
                  </Text>
                  <Text style={styles.sub}>
                    {known ? '✓' : t('rewards.coins', { count: collectionReward(tier) })}
                  </Text>
                </View>
              </Card>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  scroll: { padding: space.l, gap: space.m, paddingBottom: space.xxl },
  body: { ...type.body, color: colors.inkSoft },
  progress: { ...type.heading, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m, justifyContent: 'center' },
  cell: { width: 104, padding: space.s },
  cellInner: { alignItems: 'center', gap: 2 },
  name: { ...type.label, color: colors.ink },
  sub: { ...type.small, color: colors.inkSoft },
});
