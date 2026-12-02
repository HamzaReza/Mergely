import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ECONOMY } from '@/config/economy';
import { useProgress } from '@/state/progressStore';
import { play } from '@/services/audio';
import { Button } from '@/ui/Button';
import { Overlay } from '@/ui/Overlay';
import { rewardText } from '@/ui/rewardText';
import { showToast } from '@/ui/toast';
import { colors, radius, space, type } from '@/ui/tokens';

import { giftAvailable } from './economy';
import { gameHooks } from './gameHooks';

export function GiftSheet({ today, onClose }: { today: string; onClose: () => void }) {
  const { t } = useTranslation();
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
  const adOk = available && gameHooks.rewardedAvailable('DAILY_GIFT_X2');
  return (
    <Overlay title={t('gift.title')} onBack={onClose}>
      <Text style={styles.body}>{t('gift.body')}</Text>
      <View style={styles.row}>
        {cycle.map((r, k) => {
          const current = k === index;
          const done = k < index || (current && !available);
          return (
            <View
              key={k}
              style={[styles.day, current && styles.current, done && styles.done]}
              accessible
              accessibilityLabel={`${t('gift.day', { day: k + 1 })}: ${rewardText(t, r)}`}
            >
              <Text style={styles.dayLabel}>{k + 1}</Text>
              <Text style={styles.dayReward} numberOfLines={2}>
                {r.coins ? r.coins : '★'}
              </Text>
            </View>
          );
        })}
      </View>
      {available ? (
        <>
          <Text style={styles.today}>{rewardText(t, cycle[index])}</Text>
          <Button label={t('gift.claim')} onPress={() => claim(1)} />
          {adOk ? (
            <Button
              label={t('gift.claimDouble')}
              variant="secondary"
              onPress={() => gameHooks.showRewarded('DAILY_GIFT_X2', () => claim(2))}
            />
          ) : null}
        </>
      ) : (
        <>
          <Text style={styles.today}>{t('gift.tomorrow')}</Text>
          <Button label={t('common.close')} onPress={onClose} />
        </>
      )}
    </Overlay>
  );
}

const styles = StyleSheet.create({
  body: { ...type.body, color: colors.inkSoft, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 4, justifyContent: 'center' },
  day: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.s,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  current: { borderColor: colors.primary, borderWidth: 2.5 },
  done: { backgroundColor: '#E9F7EC', borderColor: colors.success },
  dayLabel: { ...type.small, color: colors.inkSoft },
  dayReward: { ...type.label, color: colors.ink },
  today: { ...type.heading, color: colors.ink, textAlign: 'center', marginTop: space.s },
});
