import { Ionicons } from '@expo/vector-icons';
import { useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
  ZoomIn,
} from 'react-native-reanimated';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import type { IconName } from './Button';
import { Text } from './Text';
import { shadow, useReducedMotionPref, useUi } from './theme';
import { alphas, colors, radius, space, withAlpha, zIndex } from './tokens';
import { useBackHandler } from './useBackHandler';

export type OverlayIconTone = 'accent' | 'gold' | 'danger';

interface Props {
  title: string;
  /** Android Back while visible (the topmost popup only). */
  onBack: () => void;
  /** Optional line under the title. */
  message?: ReactNode;
  /** Backdrop tap; omit to make the backdrop inert. */
  onBackdropPress?: () => void;
  /** `bottom` anchors the card to the bottom edge as a sheet. */
  placement?: 'center' | 'bottom';
  /** Optional glyph in a tinted circle above the title. */
  icon?: IconName;
  iconTone?: OverlayIconTone;
  children: ReactNode;
}

const ENTER_MS = 200;
const EXIT_MS = 140;

/**
 * Dimmed backdrop plus a themed card, rendered inside the current screen.
 * Registers its own Back handler; animates in and out on the UI thread
 * (plain fades under reduced motion).
 */
export function Overlay({
  title,
  onBack,
  message,
  onBackdropPress,
  placement = 'center',
  icon,
  iconTone = 'accent',
  children,
}: Props) {
  useBackHandler(true, onBack);
  const ui = useUi();
  // Read softly: centred dialogs need no insets, and tests render without a provider.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const reduced = useReducedMotionPref();
  const bottom = placement === 'bottom';
  const iconColor =
    iconTone === 'gold' ? colors.gold : iconTone === 'danger' ? ui.danger : ui.accent;
  const cardEntering = reduced
    ? FadeIn.duration(ENTER_MS)
    : bottom
      ? SlideInDown.duration(ENTER_MS + 60)
      : ZoomIn.duration(ENTER_MS);
  const cardExiting =
    reduced || !bottom ? FadeOut.duration(EXIT_MS) : SlideOutDown.duration(EXIT_MS);
  return (
    <Animated.View
      style={[styles.root, bottom ? styles.bottom : styles.center]}
      entering={FadeIn.duration(ENTER_MS)}
      exiting={FadeOut.duration(EXIT_MS)}
      accessibilityViewIsModal
    >
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: ui.backdrop }]}
        onPress={onBackdropPress}
        disabled={onBackdropPress === undefined}
        accessible={false}
        importantForAccessibility="no"
      />
      <Animated.View
        entering={cardEntering}
        exiting={cardExiting}
        style={[
          styles.card,
          bottom ? styles.sheetCard : styles.centerCard,
          bottom && { paddingBottom: bottomInset + space.xl },
          { backgroundColor: ui.surface },
          shadow(ui, 3),
        ]}
      >
        {bottom ? (
          <View style={[styles.handle, { backgroundColor: withAlpha(ui.textMuted, 0.35) }]} />
        ) : null}
        {icon !== undefined ? (
          <View
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={[styles.icon, { backgroundColor: withAlpha(iconColor, alphas.tint + 0.04) }]}
          >
            <Ionicons name={icon} size={30} color={iconColor} />
          </View>
        ) : null}
        <Text font="display" style={[styles.title, { color: ui.text }]} accessibilityRole="header">
          {title}
        </Text>
        {message !== undefined ? (
          <Text style={[styles.message, { color: ui.textMuted }]}>{message}</Text>
        ) : null}
        <View style={styles.body}>{children}</View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: zIndex.overlay,
  },
  center: { alignItems: 'center', justifyContent: 'center', padding: space.xl },
  bottom: { justifyContent: 'flex-end' },
  card: { paddingHorizontal: space.xl, paddingVertical: space.xl },
  centerCard: { width: '100%', maxWidth: 380, borderRadius: radius.xl },
  sheetCard: {
    width: '100%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: space.m,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: radius.pill,
    marginBottom: space.m,
  },
  icon: {
    alignSelf: 'center',
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.m,
  },
  title: { fontSize: 26, fontWeight: '800', textAlign: 'center' },
  message: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 21,
    textAlign: 'center',
    marginTop: space.s,
  },
  body: { marginTop: space.l, gap: space.m },
});
