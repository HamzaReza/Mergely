import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { DailyLeaderboard } from '@/game/DailyLeaderboard';
import { currentStreak } from '@/game/economy';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { shadow, useUi } from '@/ui/theme';
import { colors, radius, space, type, withAlpha } from '@/ui/tokens';
import { localDateKey } from '@/utils/date';

function lastSevenDays(today: string): string[] {
  const [y, m, d] = today.split('-').map(Number);
  return Array.from({ length: 7 }, (_, k) => {
    const date = new Date(Date.UTC(y, m - 1, d - (6 - k)));
    return date.toISOString().slice(0, 10);
  });
}

export default function DailyScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const ui = useUi();
  const p = useProgress();
  const today = localDateKey();
  const done = p.dailyAttemptDate === today;
  const streak = currentStreak(p, today);
  const toChest = 7 - (streak % 7);
  const fmt = new Intl.NumberFormat(i18n.language);
  const todayEntry = p.dailyHistory[today];
  const days = lastSevenDays(today);
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow', timeZone: 'UTC' });
  const hot = streak > 0;

  return (
    <Screen title={t('daily.title')}>
      <Card elevation={2} style={styles.hero}>
        <View
          style={[
            styles.flame,
            hot
              ? { backgroundColor: ui.accent, borderColor: ui.accentLip }
              : {
                  backgroundColor: withAlpha(ui.accent, 0.14),
                  borderColor: withAlpha(ui.accent, 0.25),
                },
          ]}
        >
          <Ionicons name="flame" size={44} color={hot ? ui.onAccent : ui.accentText} />
        </View>
        <Text
          font="display"
          style={[hot ? styles.big : styles.start, { color: ui.text }]}
          accessibilityRole="header"
        >
          {hot ? t('home.streak', { count: streak }) : t('daily.streakStart')}
        </Text>
        <View style={styles.chips}>
          <View style={[styles.chip, { backgroundColor: ui.sunken }]}>
            <Ionicons name="ribbon" size={14} color={ui.textMuted} />
            <Text style={[styles.chipText, { color: ui.textMuted }]}>
              {t('daily.bestStreak', { count: p.bestStreak })}
            </Text>
          </View>
          <View style={[styles.chip, { backgroundColor: withAlpha(colors.gold, 0.2) }]}>
            <MaterialCommunityIcons name="treasure-chest" size={15} color={ui.goldText} />
            <Text style={[styles.chipText, { color: ui.goldText }]}>
              {toChest === 7 && streak > 0
                ? t('daily.chestToday')
                : t('daily.chestIn', { count: toChest })}
            </Text>
          </View>
        </View>
        <Text style={[styles.body, { color: ui.textMuted }]}>{t('daily.body')}</Text>
        {done ? (
          <View style={[styles.score, { backgroundColor: withAlpha(ui.success, 0.14) }]}>
            <Ionicons name="checkmark-circle" size={20} color={ui.success} />
            <Text font="display" style={[styles.scoreText, { color: ui.text }]}>
              {t('daily.doneToday', { score: fmt.format(todayEntry?.score ?? 0) })}
            </Text>
          </View>
        ) : (
          <Button
            label={t('daily.playScored')}
            icon="play"
            onPress={() =>
              router.push({ pathname: '/game', params: { mode: 'daily', scored: '1' } })
            }
          />
        )}
        <Button
          label={t('daily.practice')}
          variant="secondary"
          size="md"
          icon="barbell"
          onPress={() => router.push({ pathname: '/game', params: { mode: 'daily' } })}
        />
      </Card>

      <Card style={styles.weekCard}>
        <Text font="display" style={[styles.heading, { color: ui.text }]}>
          {t('daily.calendar')}
        </Text>
        <View style={styles.week}>
          {days.map((d) => {
            const played = !!p.dailyHistory[d] || p.dailyAttemptDate === d;
            const isToday = d === today;
            return (
              <View
                key={d}
                style={styles.dayCol}
                accessible
                accessibilityLabel={`${d}: ${played ? '✓' : '–'}`}
              >
                <Text
                  style={[
                    styles.weekday,
                    { color: isToday ? ui.accentText : ui.textMuted },
                    isToday && styles.weekdayToday,
                  ]}
                >
                  {weekday.format(new Date(`${d}T00:00:00Z`))}
                </Text>
                <View
                  style={[
                    styles.dot,
                    played
                      ? [{ backgroundColor: ui.accent, borderColor: ui.accentLip }, shadow(ui, 1)]
                      : {
                          backgroundColor: ui.sunken,
                          borderColor: withAlpha(ui.text, 0.08),
                          borderBottomWidth: 1.5,
                        },
                    isToday &&
                      !played && { borderColor: ui.accent, borderWidth: 2, borderBottomWidth: 2 },
                  ]}
                >
                  {played ? <Ionicons name="flame" size={18} color={ui.onAccent} /> : null}
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      <DailyLeaderboard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'stretch', gap: space.m, paddingVertical: space.xl },
  flame: {
    alignSelf: 'center',
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderBottomWidth: 5,
  },
  big: { fontSize: 30, fontWeight: '800', textAlign: 'center' },
  start: { fontSize: 21, fontWeight: '700', textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.s },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: space.m,
    paddingVertical: space.xs + 1,
    borderRadius: radius.pill,
  },
  chipText: { fontSize: 13, fontWeight: '700' },
  body: { ...type.body, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    minHeight: 52,
    borderRadius: radius.m,
  },
  scoreText: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  weekCard: { gap: space.m },
  heading: { fontSize: 18, fontWeight: '700' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCol: { alignItems: 'center', gap: space.s },
  weekday: { fontSize: 13, fontWeight: '600' },
  weekdayToday: { fontWeight: '800' },
  dot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderBottomWidth: 3,
  },
});
