import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useBackHandler } from './useBackHandler';
import { CoinBadge } from './CoinBadge';
import { IconButton } from './IconButton';
import { colors, space, type } from './tokens';

interface Props {
  title: string;
  showCoins?: boolean;
}

/** Back arrow, title and optional coin balance. Android Back goes back too. */
export function ScreenHeader({ title, showCoins = true }: Props) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  useBackHandler(true, goBack);
  const rtl = i18n.dir() === 'rtl';
  return (
    <View style={styles.row}>
      <IconButton
        icon={rtl ? 'arrow-forward' : 'arrow-back'}
        label={t('common.back')}
        onPress={goBack}
      />
      <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      {showCoins ? <CoinBadge /> : <View style={styles.spacer} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
  },
  title: { ...type.title, color: colors.ink, flex: 1 },
  spacer: { width: 48 },
});
