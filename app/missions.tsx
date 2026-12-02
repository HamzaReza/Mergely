import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ECONOMY } from '@/config/economy';
import { isComplete, missionDef, missionsFor } from '@/game/missions';
import { play } from '@/services/audio';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { showToast } from '@/ui/toast';
import { colors, radius, space, type } from '@/ui/tokens';
import { localDateKey } from '@/utils/date';

export default function MissionsScreen() {
  const { t, i18n } = useTranslation();
  const p = useProgress();
  const today = localDateKey();
  useEffect(() => p.refreshMissions(today), [p, today]);
  const m = missionsFor(p.missions, today);
  const ids = Object.keys(m.progress);
  const fmt = new Intl.NumberFormat(i18n.language);
  const allClaimed = m.claimed.length === 3;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('missions.title')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.body}>{t('missions.body')}</Text>
        {ids.map((id, slot) => {
          const def = missionDef(id)!;
          const value = m.progress[id] ?? 0;
          const complete = isComplete(m, id);
          const claimed = m.claimed.includes(id);
          const reward = ECONOMY.missionRewards.coins[slot];
          return (
            <Card key={id} style={styles.mission}>
              <View style={styles.row}>
                <Ionicons
                  name={claimed ? 'checkmark-circle' : complete ? 'star' : 'ellipse-outline'}
                  size={26}
                  color={complete ? colors.success : colors.inkSoft}
                />
                <View style={styles.flex}>
                  <Text style={styles.title}>{t(`missions.${id}`)}</Text>
                  <Text style={styles.sub}>
                    {t('missions.progress', {
                      value: fmt.format(value),
                      target: fmt.format(def.target),
                    })}{' '}
                    · {t('rewards.coins', { count: reward })}
                  </Text>
                </View>
              </View>
              <View
                style={styles.track}
                accessible
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: def.target, now: value }}
              >
                <View
                  style={[styles.fill, { width: `${Math.round((100 * value) / def.target)}%` }]}
                />
              </View>
              {complete ? (
                <Button
                  label={claimed ? t('common.claimed') : t('common.claim')}
                  disabled={claimed}
                  onPress={() => {
                    const coins = useProgress.getState().claimMission(today, id);
                    if (coins) {
                      play('coin');
                      showToast(`+${t('rewards.coins', { count: coins })}`);
                    }
                  }}
                />
              ) : null}
            </Card>
          );
        })}
        <Card style={styles.mission}>
          <View style={styles.row}>
            <Ionicons name="cube" size={26} color={allClaimed ? colors.gold : colors.inkSoft} />
            <View style={styles.flex}>
              <Text style={styles.title}>{t('missions.chest')}</Text>
              <Text style={styles.sub}>
                {t('rewards.coins', { count: ECONOMY.missionRewards.chestCoins })}
              </Text>
            </View>
          </View>
          <Button
            label={m.chestClaimed ? t('common.claimed') : t('missions.chestClaim')}
            disabled={!allClaimed || m.chestClaimed}
            onPress={() => {
              const coins = useProgress.getState().claimChest(today);
              if (coins) {
                play('record');
                showToast(`+${t('rewards.coins', { count: coins })}`);
              }
            }}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  scroll: { padding: space.l, gap: space.m, paddingBottom: space.xxl },
  body: { ...type.body, color: colors.inkSoft },
  mission: { gap: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  flex: { flex: 1 },
  title: { ...type.heading, color: colors.ink },
  sub: { ...type.small, color: colors.inkSoft },
  track: { height: 10, borderRadius: radius.pill, backgroundColor: '#EFE3D3', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.success },
});
