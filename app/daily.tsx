import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DailyLeaderboard } from '@/game/DailyLeaderboard';
import { currentStreak } from '@/game/economy';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { colors, radius, space, type } from '@/ui/tokens';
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
  const p = useProgress();
  const today = localDateKey();
  const done = p.dailyAttemptDate === today;
  const streak = currentStreak(p, today);
  const toChest = 7 - (streak % 7);
  const fmt = new Intl.NumberFormat(i18n.language);
  const todayEntry = p.dailyHistory[today];
  const days = lastSevenDays(today);
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow', timeZone: 'UTC' });

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('daily.title')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.center}>
          <Ionicons name="flame" size={48} color={streak > 0 ? colors.primary : colors.inkSoft} />
          <Text style={styles.big}>{t('daily.streak', { count: streak })}</Text>
          <Text style={styles.sub}>{t('daily.bestStreak', { count: p.bestStreak })}</Text>
          <Text style={styles.sub}>
            {toChest === 7 && streak > 0
              ? t('daily.chestToday')
              : t('daily.chestIn', { count: toChest })}
          </Text>
          <Text style={styles.body}>{t('daily.body')}</Text>
          {done ? (
            <Text style={styles.heading}>
              {t('daily.doneToday', { score: fmt.format(todayEntry?.score ?? 0) })}
            </Text>
          ) : (
            <Button
              label={t('daily.playScored')}
              onPress={() =>
                router.push({ pathname: '/game', params: { mode: 'daily', scored: '1' } })
              }
            />
          )}
          <Button
            label={t('daily.practice')}
            variant="secondary"
            onPress={() => router.push({ pathname: '/game', params: { mode: 'daily' } })}
          />
        </Card>

        <Card>
          <Text style={styles.heading}>{t('daily.calendar')}</Text>
          <View style={styles.week}>
            {days.map((d) => {
              const played = !!p.dailyHistory[d] || p.dailyAttemptDate === d;
              return (
                <View
                  key={d}
                  style={styles.dayCol}
                  accessible
                  accessibilityLabel={`${d}: ${played ? '✓' : '–'}`}
                >
                  <Text style={styles.sub}>{weekday.format(new Date(`${d}T00:00:00Z`))}</Text>
                  <View
                    style={[styles.dot, played && styles.dotOn, d === today && styles.dotToday]}
                  >
                    {played ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
                  </View>
                </View>
              );
            })}
          </View>
        </Card>

        <DailyLeaderboard />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  scroll: { padding: space.l, gap: space.l, paddingBottom: space.xxl },
  center: { alignItems: 'stretch', gap: space.s },
  big: { ...type.title, color: colors.ink, textAlign: 'center' },
  heading: { ...type.heading, color: colors.ink, textAlign: 'center' },
  sub: { ...type.small, color: colors.inkSoft, textAlign: 'center' },
  body: { ...type.body, color: colors.inkSoft, textAlign: 'center', marginVertical: space.s },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.m },
  dayCol: { alignItems: 'center', gap: space.xs },
  dot: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: '#EFE3D3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { backgroundColor: colors.success },
  dotToday: { borderWidth: 2, borderColor: colors.primary },
});
