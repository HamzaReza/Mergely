import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { play } from '@/services/audio';
import { hapticTap } from '@/services/haptics';

import { TOUCH, colors, radius } from './tokens';

interface Props {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  size?: number;
}

export function IconButton({ icon, label, onPress, size = 26 }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        play('tap');
        hapticTap();
        onPress();
      }}
      style={({ pressed }) => [styles.base, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={size} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: TOUCH + 4,
    height: TOUCH + 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  pressed: { transform: [{ scale: 0.94 }] },
});
