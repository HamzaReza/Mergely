import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoinBadge } from './CoinBadge';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { useUi } from './theme';
import { TOUCH, space, type } from './tokens';
import { useBackHandler } from './useBackHandler';

interface Props {
  /** Header title; omit for a header-less screen (Home). */
  title?: string;
  /** Shows the coin balance at the header's end (default true). */
  showCoins?: boolean;
  /** Scrolls the content (default true). */
  scroll?: boolean;
  /** Extra style for the content container (gap, alignment). */
  contentStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Drawn over the whole screen, outside the padding (dialogs and sheets). */
  overlay?: ReactNode;
}

/**
 * Themed screen frame: safe-area padding, a header with back button, centred
 * title and coin balance, and a scrolling content column. Android Back goes
 * back (or Home when there is nothing to pop).
 */
export function Screen({
  title,
  showCoins = true,
  scroll = true,
  contentStyle,
  children,
  overlay,
}: Props) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const ui = useUi();
  const hasHeader = title !== undefined;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  useBackHandler(hasHeader, goBack);
  const rtl = i18n.dir() === 'rtl';
  const horizontal = {
    paddingLeft: insets.left + space.l,
    paddingRight: insets.right + space.l,
  };
  const content = [
    styles.content,
    horizontal,
    { paddingBottom: insets.bottom + space.xl },
    contentStyle,
  ];
  return (
    <View
      style={[styles.root, { backgroundColor: ui.background, paddingTop: insets.top + space.s }]}
    >
      <StatusBar style={ui.dark ? 'light' : 'dark'} />
      {hasHeader ? (
        <View style={[styles.header, horizontal]}>
          {/* Equal start and end slots keep the title centred whatever the end holds. */}
          <View style={[styles.slot, styles.slotStart]}>
            <IconButton
              icon={rtl ? 'arrow-forward' : 'arrow-back'}
              label={t('common.back')}
              onPress={goBack}
            />
          </View>
          <Text
            font="display"
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[styles.title, { color: ui.text }]}
          >
            {title}
          </Text>
          <View style={[styles.slot, styles.slotEnd]}>{showCoins ? <CoinBadge /> : null}</View>
        </View>
      ) : null}
      {scroll ? (
        <ScrollView style={styles.flex} contentContainerStyle={[content, styles.grow]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, content]}>{children}</View>
      )}
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH + 8,
    gap: space.s,
    paddingBottom: space.xs,
  },
  slot: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: TOUCH },
  slotStart: { justifyContent: 'flex-start' },
  slotEnd: { justifyContent: 'flex-end' },
  title: { ...type.screenTitle, flexShrink: 1, maxWidth: '50%', textAlign: 'center' },
  content: { paddingTop: space.m, gap: space.m },
});
