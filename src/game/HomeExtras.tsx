import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { useAuth } from '@/state/authStore';
import { useProgress } from '@/state/progressStore';
import { Card } from '@/ui/Card';
import { SignInButton } from '@/ui/SignInButton';
import { colors, space, type } from '@/ui/tokens';

import { StarterPackBanner } from './StarterPackBanner';

/** Sign-in card (after the 3rd game or any guest purchase) and the starter pack. */
export function HomeExtras() {
  const { t } = useTranslation();
  const status = useAuth((s) => s.status);
  const gamesPlayed = useProgress((s) => s.gamesPlayed);
  const purchased = useProgress((s) => s.processedTransactions.length > 0);
  const showSignIn = status === 'guest' && (gamesPlayed >= 3 || purchased);
  return (
    <>
      {showSignIn ? (
        <Card style={styles.card}>
          <Text style={styles.title}>{t('home.signInTitle')}</Text>
          <Text style={styles.body}>{t('home.signInBody')}</Text>
          <SignInButton />
        </Card>
      ) : null}
      <StarterPackBanner />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.s, borderColor: colors.primary, borderWidth: 2 },
  title: { ...type.heading, color: colors.ink },
  body: { ...type.body, color: colors.inkSoft },
});
