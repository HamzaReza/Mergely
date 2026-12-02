import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { useIap } from '@/services/iap';
import { useProgress } from '@/state/progressStore';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/theme';
import { colors, radius, space, type } from '@/ui/tokens';

export const STARTER_AFTER_GAMES = 5;
export const STARTER_WINDOW_MS = 72 * 3600 * 1000;

function remaining(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${h}:${String(m).padStart(2, '0')}`;
}

/** Starter Pack offer: 72 hours from the 5th game, unless bought or expired. */
export function StarterPackBanner() {
  const { t } = useTranslation();
  const router = useRouter();
  const ui = useUi();
  const mode = useIap((s) => s.mode);
  const { gamesPlayed, starterPackPurchased, starterPackExpiresAt, setStarterPackExpiry } =
    useProgress();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (gamesPlayed >= STARTER_AFTER_GAMES && starterPackExpiresAt === null)
      setStarterPackExpiry(Date.now() + STARTER_WINDOW_MS);
  }, [gamesPlayed, setStarterPackExpiry, starterPackExpiresAt]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (
    mode === 'unavailable' ||
    starterPackPurchased ||
    starterPackExpiresAt === null ||
    now >= starterPackExpiresAt
  )
    return null;
  return (
    <Card
      onPress={() => router.push('/shop')}
      accessibilityLabel={`${t('home.starterTitle')}. ${t('home.starterBody')}`}
      tone="gold"
      elevation={2}
      style={styles.card}
    >
      <View style={styles.art}>
        <Ionicons name="gift" size={30} color={colors.ink} />
      </View>
      <View style={styles.flex}>
        <Text font="display" style={[styles.title, { color: ui.text }]}>
          {t('home.starterTitle')}
        </Text>
        <Text style={[styles.body, { color: ui.textMuted }]}>{t('home.starterBody')}</Text>
        <View style={[styles.timer, { backgroundColor: ui.accent }]}>
          <Ionicons name="time" size={13} color={ui.onAccent} />
          <Text style={[styles.timerText, { color: ui.onAccent }]}>
            {t('home.starterEnds', { time: remaining(starterPackExpiresAt - now) })}
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  art: {
    width: 56,
    height: 56,
    borderRadius: radius.m,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  flex: { flex: 1, gap: 3, alignItems: 'flex-start' },
  title: { fontSize: 18, fontWeight: '700' },
  body: { ...type.small },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    paddingHorizontal: space.s,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  timerText: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
