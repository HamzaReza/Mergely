import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/state/authStore';
import { useProgress } from '@/state/progressStore';
import { Card } from '@/ui/Card';
import { SignInButton } from '@/ui/SignInButton';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/theme';
import { space, type, withAlpha } from '@/ui/tokens';

import { StarterPackBanner } from './StarterPackBanner';

/** Sign-in card (after the 3rd game or any guest purchase) and the starter pack. */
export function HomeExtras() {
  const { t } = useTranslation();
  const ui = useUi();
  const status = useAuth((s) => s.status);
  const gamesPlayed = useProgress((s) => s.gamesPlayed);
  const purchased = useProgress((s) => s.processedTransactions.length > 0);
  const showSignIn = status === 'guest' && (gamesPlayed >= 3 || purchased);
  return (
    <>
      {showSignIn ? (
        <Card tone="accent" style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: withAlpha(ui.accent, 0.16) }]}>
              <Ionicons name="cloud-upload" size={22} color={ui.accentText} />
            </View>
            <View style={styles.flex}>
              <Text font="display" style={[styles.title, { color: ui.text }]}>
                {t('home.signInTitle')}
              </Text>
              <Text style={[styles.body, { color: ui.textMuted }]}>{t('home.signInBody')}</Text>
            </View>
          </View>
          <SignInButton size="md" />
        </Card>
      ) : null}
      <StarterPackBanner />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.m },
  row: { flexDirection: 'row', gap: space.m, alignItems: 'center' },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  title: { fontSize: 18, fontWeight: '700' },
  body: { ...type.small },
});
