import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isResumable } from '@/game/controller';
import { useGameStore } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { colors, space, type } from '@/ui/tokens';

// Phase 1 Home: play or continue. Phase 2 replaces it with the full Home
// (daily challenge, missions, collection, shop...).
export default function Home() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const tutorialDone = useProgress((s) => s.tutorialDone);
  const bestScore = useProgress((s) => s.bestScore);
  const saved = useGameStore((s) => s.saved);
  const canResume = isResumable(saved);

  // First launch goes straight into a game with the tutorial.
  if (!tutorialDone) return <Redirect href="/game" />;

  const fmt = new Intl.NumberFormat(i18n.language);
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.hero}>
        <Text style={styles.logo} accessibilityRole="header">
          Mergely
        </Text>
        <Text style={styles.tagline}>{t('home.tagline')}</Text>
        {bestScore > 0 ? (
          <Text style={styles.best}>{t('home.best', { score: fmt.format(bestScore) })}</Text>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Button
          label={canResume ? t('home.continue') : t('home.play')}
          onPress={() => router.push('/game')}
        />
        {canResume ? (
          <Button
            label={t('home.newGame')}
            variant="secondary"
            onPress={() => {
              useGameStore.getState().setSaved(null);
              router.push('/game');
            }}
          />
        ) : null}
      </View>
      {__DEV__ ? (
        <Button
          label="Physics spike (dev)"
          variant="ghost"
          onPress={() => router.push('/dev/spike')}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper, padding: space.xl, justifyContent: 'center' },
  hero: { alignItems: 'center', marginBottom: space.xxl },
  logo: { fontSize: 56, fontWeight: '900', color: colors.primary, letterSpacing: -1 },
  tagline: { ...type.body, color: colors.inkSoft, marginTop: space.s, textAlign: 'center' },
  best: { ...type.heading, color: colors.ink, marginTop: space.l },
  actions: { gap: space.m },
});
