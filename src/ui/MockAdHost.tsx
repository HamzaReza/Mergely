import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useAds } from '@/services/ads';

import { Text } from './Text';
import { colors, type } from './tokens';

/** Full-screen stand-in for an ad in development builds. */
export function MockAdHost() {
  const { t } = useTranslation();
  const mock = useAds((s) => s.mock);
  if (!mock) return null;
  return (
    <View
      style={styles.root}
      accessibilityViewIsModal
      accessible
      accessibilityLabel={t('ads.testAd')}
    >
      <Text style={styles.title}>{t('ads.testAd')}</Text>
      <Text style={styles.kind}>{mock.kind}</Text>
      <Text style={styles.count}>{t('ads.closesIn', { count: mock.secondsLeft })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  title: { ...type.title, color: '#FFFFFF' },
  kind: { ...type.body, color: colors.gold },
  count: { ...type.heading, color: '#FFFFFF' },
});
