import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { play } from '@/services/audio';
import { hapticTap } from '@/services/haptics';

import { Raised } from './Raised';
import { Text } from './Text';
import { shadow, useUi, type ThemeUi } from './theme';
import { TOUCH, alphas, colors, controlHeights, radius, space, withAlpha } from './tokens';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * `primary`: brand-orange fill, the one main action of a surface.
 * `secondary`: raised white (dark: raised surface) with orange text, for alternatives.
 * `ghost`: text only, for dismissive actions (Cancel, Not now) and inline links.
 * `destructive`: red, for actions that lose progress or data; `soft` keeps the
 * face neutral with red text (a destructive option next to a primary one).
 * `gold`: premium (VIP).
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'gold';

/** `lg` (56 dp face) for main actions, `md` (44) for cards, `sm` (36) for compact pills. */
export type ButtonSize = 'lg' | 'md' | 'sm';

interface Props {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Destructive only: neutral face with red text instead of a red fill. */
  soft?: boolean;
  disabled?: boolean;
  /** Icon before the label. */
  icon?: IconName;
  /** Custom decoration before the label (for example a coin). */
  leading?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

interface Look {
  face: string;
  lip?: string;
  ink: string;
}

function lookFor(ui: ThemeUi, variant: ButtonVariant, soft: boolean, disabled: boolean): Look {
  if (disabled) {
    return variant === 'ghost'
      ? { face: 'transparent', ink: withAlpha(ui.textMuted, 0.7) }
      : { face: ui.sunken, lip: ui.surfaceLip, ink: ui.textMuted };
  }
  switch (variant) {
    case 'primary':
      return { face: ui.accent, lip: ui.accentLip, ink: ui.onAccent };
    case 'secondary':
      return { face: ui.surface, lip: ui.surfaceLip, ink: ui.accentText };
    case 'ghost':
      return { face: 'transparent', ink: ui.accentText };
    case 'destructive':
      return soft
        ? { face: ui.surface, lip: withAlpha(ui.danger, 0.35), ink: ui.danger }
        : { face: ui.danger, lip: ui.dangerLip, ink: '#FFFFFF' };
    case 'gold':
      return { face: ui.gold, lip: colors.goldDeep, ink: colors.ink };
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  soft = false,
  disabled = false,
  icon,
  leading,
  style,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: Props) {
  const ui = useUi();
  const look = lookFor(ui, variant, soft, disabled);
  const ghost = variant === 'ghost';
  const height = controlHeights[size];
  const r = size === 'sm' ? radius.s + 4 : radius.m;
  const iconSize = size === 'lg' ? 22 : size === 'md' ? 18 : 16;
  return (
    <Raised
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      testID={testID}
      hitSlop={size === 'sm' ? (TOUCH - controlHeights.sm) / 2 : undefined}
      onPress={() => {
        play('tap');
        hapticTap();
        onPress();
      }}
      face={look.face}
      lip={look.lip}
      pressedFace={ghost ? withAlpha(ui.accent, alphas.subtle) : undefined}
      radius={r}
      style={style}
      lipStyle={!disabled && variant === 'primary' && size === 'lg' ? shadow(ui, 2) : undefined}
      faceStyle={[
        styles.face,
        { minHeight: height, paddingHorizontal: size === 'lg' ? space.xl : space.l },
        size === 'sm' && styles.faceSm,
        variant === 'secondary' && !disabled && { borderWidth: 1.5, borderColor: ui.surfaceLip },
        variant === 'destructive' &&
          soft &&
          !disabled && { borderWidth: 1.5, borderColor: withAlpha(ui.danger, 0.35) },
      ]}
    >
      {leading}
      {icon !== undefined ? <Ionicons name={icon} size={iconSize} color={look.ink} /> : null}
      <Text
        font="display"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        style={[
          styles.label,
          size === 'md' && styles.labelMd,
          size === 'sm' && styles.labelSm,
          { color: look.ink },
        ]}
      >
        {label}
      </Text>
    </Raised>
  );
}

const styles = StyleSheet.create({
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    minWidth: TOUCH,
  },
  faceSm: { gap: space.xs },
  label: { fontSize: 19, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  labelMd: { fontSize: 16 },
  labelSm: { fontSize: 14 },
});
