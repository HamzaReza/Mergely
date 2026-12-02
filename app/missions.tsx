import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ECONOMY } from '@/config/economy';
import { isComplete, missionDef, missionsFor } from '@/game/missions';
import { play } from '@/services/audio';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Coin } from '@/ui/Coin';
import { FruitIcon } from '@/ui/FruitIcon';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi, type ThemeUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';
import { colors, radius, space, type, withAlpha } from '@/ui/tokens';
import { localDateKey } from '@/utils/date';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Each mission's art: a fruit for "create" missions, else an icon and hue. */
const ART: Record<string, { icon: IconName; hue: string } | { tier: number }> = {
  reach_tier_5: { tier: 5 },
  merges_15: { icon: 'git-merge', hue: '#7048E8' },
  score_1500: { icon: 'trophy', hue: '#E8590C' },
  combo_3: { icon: 'flash', hue: '#F08C00' },
  play_3: { icon: 'game-controller', hue: '#1C7ED6' },
  finish_daily: { icon: 'flame', hue: '#E03131' },
};

function MissionArt({ id, ui }: { id: string; ui: ThemeUi }) {
  const art = ART[id] ?? { icon: 'star', hue: ui.accent };
  return (
    <View
      style={[
        styles.art,
        { backgroundColor: 'tier' in art ? withAlpha('#2F9E44', 0.14) : withAlpha(art.hue, 0.15) },
      ]}
    >
      {'tier' in art ? (
        <FruitIcon tier={art.tier} size={48} />
      ) : (
        <Ionicons name={art.icon} size={24} color={art.hue} />
      )}
    </View>
  );
}

export default function MissionsScreen() {
  const { t, i18n } = useTranslation();
  const ui = useUi();
  const p = useProgress();
  const today = localDateKey();
  useEffect(() => p.refreshMissions(today), [p, today]);
  const m = missionsFor(p.missions, today);
  const ids = Object.keys(m.progress);
  const fmt = new Intl.NumberFormat(i18n.language);
  const claimedCount = m.claimed.length;
  const allClaimed = claimedCount === 3;

  return (
    <Screen title={t('missions.title')}>
      <View style={styles.intro}>
        <Ionicons name="calendar" size={16} color={ui.textMuted} />
        <Text style={[styles.body, { color: ui.textMuted }]}>{t('missions.body')}</Text>
      </View>
      {ids.map((id, slot) => {
        const def = missionDef(id)!;
        const value = m.progress[id] ?? 0;
        const complete = isComplete(m, id);
        const claimed = m.claimed.includes(id);
        const reward = ECONOMY.missionRewards.coins[slot];
        return (
          <Card
            key={id}
            tone={claimed ? 'sunken' : complete ? 'accent' : 'plain'}
            elevation={complete && !claimed ? 2 : 1}
            style={styles.mission}
          >
            <View style={styles.row}>
              <MissionArt id={id} ui={ui} />
              <View style={styles.flex}>
                <Text
                  font="display"
                  style={[styles.title, { color: claimed ? ui.textMuted : ui.text }]}
                >
                  {t(`missions.${id}`)}
                </Text>
                <Text style={[styles.sub, { color: ui.textMuted }]}>
                  {t('missions.progress', {
                    value: fmt.format(Math.min(value, def.target)),
                    target: fmt.format(def.target),
                  })}
                </Text>
              </View>
              {claimed ? (
                <View style={[styles.done, { backgroundColor: ui.success }]}>
                  <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                </View>
              ) : (
                <View
                  style={[styles.reward, { backgroundColor: withAlpha(colors.gold, 0.18) }]}
                  accessible
                  accessibilityLabel={t('rewards.coins', { count: reward })}
                >
                  <Coin size={18} />
                  <Text font="display" style={[styles.rewardText, { color: ui.text }]}>
                    {reward}
                  </Text>
                </View>
              )}
            </View>
            {!claimed ? (
              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: def.target, now: value }}
              >
                <ProgressBar value={value / def.target} color={complete ? ui.success : ui.accent} />
              </View>
            ) : null}
            {complete ? (
              <Button
                label={claimed ? t('common.claimed') : t('common.claim')}
                size="md"
                icon={claimed ? 'checkmark' : 'gift'}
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

      <Card
        tone={allClaimed && !m.chestClaimed ? 'gold' : 'plain'}
        elevation={2}
        style={styles.chest}
      >
        <View style={styles.chestHead}>
          <View
            style={[
              styles.chestArt,
              {
                backgroundColor: allClaimed ? colors.gold : withAlpha(colors.gold, 0.2),
                borderColor: allClaimed ? colors.goldDeep : withAlpha(colors.goldDeep, 0.35),
              },
            ]}
          >
            <MaterialCommunityIcons
              name={m.chestClaimed ? 'treasure-chest-outline' : 'treasure-chest'}
              size={46}
              color={allClaimed ? colors.ink : ui.goldText}
            />
          </View>
          <View style={styles.flex}>
            <Text font="display" style={[styles.chestTitle, { color: ui.text }]}>
              {t('missions.chest')}
            </Text>
            <View style={styles.chestReward}>
              <Coin size={18} />
              <Text font="display" style={[styles.rewardText, { color: ui.text }]}>
                {t('rewards.coins', { count: ECONOMY.missionRewards.chestCoins })}
              </Text>
            </View>
          </View>
        </View>
        <View
          style={styles.pips}
          accessible
          accessibilityLabel={t('missions.progress', { value: claimedCount, target: 3 })}
        >
          {[0, 1, 2].map((k) => (
            <View
              key={k}
              style={[
                styles.pip,
                {
                  backgroundColor: k < claimedCount ? ui.success : ui.sunken,
                  borderColor: k < claimedCount ? ui.success : withAlpha(ui.text, 0.12),
                },
              ]}
            >
              {k < claimedCount ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
            </View>
          ))}
          <Text style={[styles.pipText, { color: ui.textMuted }]}>
            {t('missions.progress', { value: claimedCount, target: 3 })}
          </Text>
        </View>
        <Button
          label={m.chestClaimed ? t('common.claimed') : t('missions.chestClaim')}
          variant={allClaimed && !m.chestClaimed ? 'gold' : 'primary'}
          icon={m.chestClaimed ? 'checkmark' : allClaimed ? 'lock-open' : 'lock-closed'}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.xs },
  body: { ...type.label },
  mission: { gap: space.m },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  art: {
    width: 52,
    height: 52,
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: 2 },
  title: { fontSize: 18, fontWeight: '700' },
  sub: { ...type.small, fontVariant: ['tabular-nums'] },
  reward: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: space.s + 2,
    paddingVertical: space.xs + 1,
    borderRadius: radius.pill,
  },
  rewardText: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  done: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  chest: { gap: space.l, marginTop: space.s, paddingVertical: space.xl },
  chestHead: { flexDirection: 'row', alignItems: 'center', gap: space.l },
  chestArt: {
    width: 80,
    height: 80,
    borderRadius: radius.l,
    borderWidth: 2,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-4deg' }],
  },
  chestTitle: { fontSize: 20, fontWeight: '700' },
  chestReward: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, marginTop: 4 },
  pips: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  pip: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipText: { ...type.label, marginStart: space.xs, fontVariant: ['tabular-nums'] },
});
