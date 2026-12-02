import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { useIap } from '@/services/iap';
import { useProgress } from '@/state/progressStore';
import { Card } from '@/ui/Card';
import { colors, space, type } from '@/ui/tokens';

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
      style={styles.card}
    >
      <Text style={styles.title}>{t('home.starterTitle')}</Text>
      <Text style={styles.body}>{t('home.starterBody')}</Text>
      <Text style={styles.timer}>
        {t('home.starterEnds', { time: remaining(starterPackExpiresAt - now) })}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs, backgroundColor: '#FFF1D6', borderColor: colors.gold, borderWidth: 2 },
  title: { ...type.heading, color: colors.ink },
  body: { ...type.body, color: colors.inkSoft },
  timer: { ...type.label, color: colors.primary },
});
