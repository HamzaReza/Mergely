import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Raised } from './Raised';
import { shadow, surfaceColors, useUi } from './theme';
import { alphas, colors, radius, space, withAlpha } from './tokens';

/**
 * `plain`: raised surface with a soft shadow. `accent`: orange outline and a
 * faint orange wash (featured, ready to claim). `gold`: gold outline and wash
 * (premium, rewards). `sunken`: recessed, no shadow (locked, done).
 * `selected`: solid accent outline (the item in use).
 */
export type CardTone = 'plain' | 'accent' | 'gold' | 'sunken' | 'selected';

interface Props {
  children: ReactNode;
  tone?: CardTone;
  /** Shadow strength; feature cards use 2. */
  elevation?: 1 | 2;
  /** Makes the whole card a chunky pressable (with a lip). */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  /** Pressable cards: style of the outer box (width, flex) rather than the face. */
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/** The one card surface for every screen: rounded, softly elevated. */
export function Card({
  children,
  tone = 'plain',
  elevation = 1,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
  containerStyle,
  testID,
}: Props) {
  const ui = useUi();
  const surfaces = surfaceColors(ui);
  const border =
    tone === 'accent'
      ? surfaces.accentBorder
      : tone === 'gold'
        ? withAlpha(colors.gold, ui.dark ? 0.55 : 0.75)
        : tone === 'selected'
          ? ui.accent
          : tone === 'sunken'
            ? 'transparent'
            : surfaces.hairline;
  const wash =
    tone === 'accent'
      ? withAlpha(ui.accent, alphas.wash)
      : tone === 'gold'
        ? withAlpha(colors.gold, ui.dark ? 0.1 : 0.12)
        : null;
  const face = tone === 'sunken' ? ui.sunken : ui.surface;
  const outline = {
    borderColor: border,
    borderWidth: tone === 'plain' ? StyleSheet.hairlineWidth * 2 : tone === 'sunken' ? 0 : 2,
  };
  const inner = (
    <>
      {wash !== null ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: wash, borderRadius: radius.l }]}
        />
      ) : null}
      {children}
    </>
  );

  if (onPress) {
    return (
      <Raised
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        testID={testID}
        style={containerStyle}
        face={face}
        lip={lipFor(tone, ui.surfaceLip, ui.accentLip)}
        depth={3}
        radius={radius.l}
        lipStyle={shadow(ui, elevation)}
        faceStyle={[styles.card, outline, style]}
      >
        {inner}
      </Raised>
    );
  }
  return (
    <View
      testID={testID}
      style={[
        styles.card,
        { backgroundColor: face },
        outline,
        tone !== 'sunken' && shadow(ui, elevation),
        style,
      ]}
    >
      {inner}
    </View>
  );
}

function lipFor(tone: CardTone, surfaceLip: string, accentLip: string): string | undefined {
  if (tone === 'sunken') return undefined;
  if (tone === 'accent' || tone === 'selected') return accentLip;
  if (tone === 'gold') return colors.goldDeep;
  return surfaceLip;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.l,
    padding: space.l,
  },
});
