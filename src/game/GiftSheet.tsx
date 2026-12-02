import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ECONOMY, type Reward } from '@/config/economy';
import { useProgress } from '@/state/progressStore';
import { play } from '@/services/audio';
import { Button } from '@/ui/Button';
import { Coin } from '@/ui/Coin';
import { rewardText } from '@/ui/rewardText';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { shadow, useUi, type ThemeUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';
import { colors, radius, space, type, withAlpha } from '@/ui/tokens';

import { giftAvailable } from './economy';
import { gameHooks } from './gameHooks';

type DayState = 'done' | 'today' | 'later';

const GAP = space.s;

export function GiftSheet({ today, onClose }: { today: string; onClose: () => void }) {
  const { t } = useTranslation();
  const ui = useUi();
  const p = useProgress();
  const cycle = ECONOMY.dailyGiftCycle;
  const index = p.giftDayIndex % cycle.length;
  const available = giftAvailable(p, today);
  const claim = (multiplier: number) => {
    const reward = useProgress.getState().claimGift(today, multiplier);
    if (reward) {
      play('coin');
      showToast(`${t('gift.received')} ${rewardText(t, reward)}`);
    }
    onClose();
  };
  // Four columns; day 7 spans two plus the gap, so both rows line up.
  const [gridWidth, setGridWidth] = useState(0);
  const unit = gridWidth > 0 ? (gridWidth - GAP * 3) / 4 : 0;
  const adOk = available && gameHooks.rewardedAvailable('DAILY_GIFT_X2');
  const stateOf = (k: number): DayState => {
    const current = k === index;
    if (k < index || (current && !available)) return 'done';
    return current ? 'today' : 'later';
  };
  const day = (k: number) => (
    <GiftDay
      key={k}
      ui={ui}
      reward={cycle[k]}
      state={stateOf(k)}
      big={k === cycle.length - 1}
      width={unit > 0 ? (k === cycle.length - 1 ? unit * 2 + GAP : unit) : undefined}
      label={`${t('gift.day', { day: k + 1 })}: ${rewardText(t, cycle[k])}`}
      dayText={k === index && available ? t('gift.today') : t('gift.day', { day: k + 1 })}
      bigText={t('gift.bigReward')}
    />
  );
  const last = cycle.length - 1;
  return (
    <Sheet title={t('gift.title')} message={t('gift.body')} onClose={onClose}>
      <View style={styles.grid} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
        <View style={styles.row}>{[0, 1, 2, 3].filter((k) => k < last).map(day)}</View>
        <View style={styles.row}>
          {Array.from({ length: Math.max(0, last - 4) }, (_, j) => j + 4).map(day)}
          {day(last)}
        </View>
      </View>
      {available ? (
        <>
          <Text font="display" style={[styles.today, { color: ui.text }]}>
            {rewardText(t, cycle[index])}
          </Text>
          <Button label={t('gift.claim')} icon="gift" onPress={() => claim(1)} />
          {adOk ? (
            <Button
              label={t('gift.claimDouble')}
              variant="secondary"
              icon="play-circle"
              onPress={() => gameHooks.showRewarded('DAILY_GIFT_X2', () => claim(2))}
            />
          ) : null}
        </>
      ) : (
        <>
          <Text style={[styles.tomorrow, { color: ui.textMuted }]}>{t('gift.tomorrow')}</Text>
          <Button label={t('common.close')} variant="secondary" onPress={onClose} />
        </>
      )}
    </Sheet>
  );
}

const BOOSTER_ICONS = { hammers: 'hammer', shakes: 'pulse', rerolls: 'shuffle' } as const;

function RewardArt({ reward, ui, big }: { reward: Reward; ui: ThemeUi; big: boolean }) {
  if (big) {
    return (
      <View style={styles.bigArt}>
        <MaterialCommunityIcons name="treasure-chest" size={38} color={colors.ink} />
        <Text font="display" style={[styles.amount, { color: colors.ink }]}>
          {reward.coins ?? 0}+
        </Text>
      </View>
    );
  }
  if (reward.coins) {
    return (
      <>
        <Coin size={24} />
        <Text font="display" style={[styles.amount, { color: ui.text }]}>
          {reward.coins}
        </Text>
      </>
    );
  }
  const kind = (Object.keys(BOOSTER_ICONS) as (keyof typeof BOOSTER_ICONS)[]).find(
    (k) => reward[k],
  );
  return (
    <>
      <Ionicons name={kind ? BOOSTER_ICONS[kind] : 'star'} size={22} color={ui.accentText} />
      <Text font="display" style={[styles.amount, { color: ui.text }]}>
        ×{kind ? reward[kind] : 1}
      </Text>
    </>
  );
}

function GiftDay({
  ui,
  reward,
  state,
  big,
  width,
  label,
  dayText,
  bigText,
}: {
  ui: ThemeUi;
  reward: Reward;
  state: DayState;
  big: boolean;
  width?: number;
  label: string;
  dayText: string;
  bigText: string;
}) {
  const today = state === 'today';
  const done = state === 'done';
  const face = big
    ? colors.gold
    : done
      ? ui.sunken
      : today
        ? withAlpha(ui.accent, ui.dark ? 0.2 : 0.1)
        : ui.surface;
  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityState={{ selected: today, checked: done }}
      style={width !== undefined ? { width } : [styles.dayBox, big && styles.bigBox]}
    >
      <View
        style={[
          styles.day,
          {
            backgroundColor: face,
            borderColor: today ? ui.accent : big ? colors.goldDeep : withAlpha(ui.text, 0.1),
            borderWidth: today ? 2.5 : 1.5,
            borderBottomWidth: done ? 1.5 : 4,
            borderBottomColor: today
              ? ui.accentLip
              : big
                ? colors.goldDeep
                : done
                  ? withAlpha(ui.text, 0.1)
                  : ui.surfaceLip,
          },
          !done && shadow(ui, 1),
          done && styles.doneDay,
        ]}
      >
        {big ? (
          <View style={[styles.bigTag, { backgroundColor: ui.accent }]}>
            <Text style={[styles.bigTagText, { color: ui.onAccent }]} numberOfLines={1}>
              {bigText}
            </Text>
          </View>
        ) : null}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            styles.dayLabel,
            { color: big ? colors.ink : today ? ui.accentText : ui.textMuted },
          ]}
        >
          {dayText}
        </Text>
        <RewardArt reward={reward} ui={ui} big={big} />
        {done ? (
          <View style={[styles.check, { backgroundColor: ui.success, borderColor: ui.surface }]}>
            <Ionicons name="checkmark" size={14} color="#FFFFFF" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  dayBox: { flex: 1 },
  bigBox: { flex: 2 },
  day: {
    minHeight: 92,
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: space.s,
    paddingHorizontal: space.xs,
  },
  doneDay: { opacity: 0.75 },
  dayLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
  amount: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bigArt: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  bigTag: {
    position: 'absolute',
    top: -9,
    paddingHorizontal: space.s,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  bigTagText: { ...type.tag },
  check: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { fontSize: 20, fontWeight: '700', textAlign: 'center', marginTop: space.xs },
  tomorrow: { ...type.body, textAlign: 'center' },
});
