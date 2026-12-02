import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { play } from '@/services/audio';
import { hapticTap } from '@/services/haptics';

import { Raised } from './Raised';
import { shadow, useUi, type ThemeUi } from './theme';
import { TOUCH, radius } from './tokens';

interface Props {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  size?: number;
  /** Glyph colour; the theme text colour by default. */
  color?: string;
  /** Palette override (the in-game HUD follows the board theme, not the system). */
  ui?: ThemeUi;
}

/** A round raised icon button (back, settings, pause). */
export function IconButton({ icon, label, onPress, size = 24, color, ui: override }: Props) {
  const system = useUi();
  const ui = override ?? system;
  return (
    <Raised
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        play('tap');
        hapticTap();
        onPress();
      }}
      face={ui.surface}
      lip={ui.surfaceLip}
      depth={3}
      radius={radius.pill}
      lipStyle={shadow(ui, 1)}
      faceStyle={[styles.face, { borderColor: ui.surfaceLip }]}
    >
      <Ionicons name={icon} size={size} color={color ?? ui.text} />
    </Raised>
  );
}

const styles = StyleSheet.create({
  face: {
    width: TOUCH + 2,
    height: TOUCH + 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
