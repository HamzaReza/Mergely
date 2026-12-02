import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { TIER_COUNT } from '@shared/sim';

import { collectionReward } from '@/game/economy';
import { useProgress } from '@/state/progressStore';
import { useSettings } from '@/state/settingsStore';
import { Card } from '@/ui/Card';
import { Coin } from '@/ui/Coin';
import { FruitIcon } from '@/ui/FruitIcon';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { shadow, useUi } from '@/ui/theme';
import { radius, space, type, withAlpha } from '@/ui/tokens';

const COLUMNS = 3;
const GAP = space.m;

export default function CollectionScreen() {
  const { t } = useTranslation();
  const ui = useUi();
  const discovered = useProgress((s) => s.discoveredTiers);
  const bestTier = useProgress((s) => s.bestTier);
  const colorBlind = useSettings((s) => s.colorBlind);
  const count = discovered.filter(Boolean).length;
  // Cells are sized from the measured grid width so every row, the last one
  // included, lines up with the columns above.
  const [gridWidth, setGridWidth] = useState(0);
  const cell = gridWidth > 0 ? Math.floor((gridWidth - GAP * (COLUMNS - 1)) / COLUMNS) : 0;
  const fruit = Math.min(88, Math.max(56, cell - 28));

  return (
    <Screen title={t('collection.title')}>
      <Card elevation={2} style={styles.summary}>
        <View style={styles.summaryRow}>
          <View style={styles.flex}>
            <Text font="display" style={[styles.progress, { color: ui.text }]}>
              {t('collection.progress', { count, total: TIER_COUNT })}
            </Text>
            <Text style={[styles.body, { color: ui.textMuted }]}>{t('collection.body')}</Text>
          </View>
          {count > 0 ? <FruitIcon tier={bestTier} size={68} symbol={colorBlind} /> : null}
        </View>
        <ProgressBar value={count / TIER_COUNT} />
        {count > 0 ? (
          <View style={styles.bestRow}>
            <Ionicons name="trophy" size={14} color={ui.goldText} />
            <Text style={[styles.best, { color: ui.text }]}>
              {t('collection.bestTier', { fruit: t(`fruits.${bestTier}`) })}
            </Text>
          </View>
        ) : null}
      </Card>

      <View
        style={styles.grid}
        onLayout={(e) => setGridWidth(Math.floor(e.nativeEvent.layout.width))}
      >
        {cell > 0
          ? Array.from({ length: TIER_COUNT }, (_, tier) => {
              const known = discovered[tier];
              return (
                <View
                  key={tier}
                  accessible
                  accessibilityLabel={known ? t(`fruits.${tier}`) : t('collection.unknown')}
                  style={[
                    styles.cell,
                    { width: cell },
                    known
                      ? [{ backgroundColor: ui.surface, borderColor: ui.surfaceLip }, shadow(ui, 1)]
                      : {
                          backgroundColor: ui.sunken,
                          borderColor: withAlpha(ui.text, 0.06),
                          borderBottomWidth: 1.5,
                        },
                  ]}
                >
                  <View style={[styles.slot, { height: fruit + 4 }]}>
                    <FruitIcon
                      tier={tier}
                      size={fruit}
                      silhouette={!known}
                      symbol={colorBlind && known}
                    />
                  </View>
                  {known ? (
                    <View style={styles.nameRow}>
                      <Text style={[styles.name, { color: ui.text }]} numberOfLines={1}>
                        {t(`fruits.${tier}`)}
                      </Text>
                      <Ionicons name="checkmark-circle" size={14} color={ui.success} />
                    </View>
                  ) : (
                    <View style={[styles.reward, { backgroundColor: withAlpha('#F2B705', 0.18) }]}>
                      <Coin size={14} />
                      <Text style={[styles.rewardText, { color: ui.text }]}>
                        +{collectionReward(tier)}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })
          : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: space.m },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  flex: { flex: 1, gap: 2 },
  progress: { fontSize: 24, fontWeight: '800' },
  body: { ...type.small },
  bestRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  best: { ...type.label },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, marginTop: space.xs },
  cell: {
    alignItems: 'center',
    gap: space.xs,
    paddingTop: space.m,
    paddingBottom: space.s + 2,
    paddingHorizontal: space.xs,
    borderRadius: radius.m + 2,
    borderWidth: 1,
    borderBottomWidth: 4,
  },
  slot: { alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '100%' },
  name: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  reward: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.s,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  rewardText: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
