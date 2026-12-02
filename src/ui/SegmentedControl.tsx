import { Pressable, StyleSheet, View } from 'react-native';

import { hapticTap } from '@/services/haptics';

import { Text } from './Text';
import { shadow, surfaceColors, type ThemeUi } from './theme';
import { radius } from './tokens';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  ui: ThemeUi;
  /** Accessible name of the group. */
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * A compact radio group: one rounded track with the selected segment raised
 * in brand orange. Segments are 36 dp tall; `hitSlop` keeps 44 dp targets.
 */
export function SegmentedControl<T extends string>({
  ui,
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.track, { backgroundColor: surfaceColors(ui).track }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, checked: selected }}
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => {
              hapticTap();
              onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.segment,
              selected && [{ backgroundColor: ui.accent }, shadow(ui, 1)],
              pressed && !selected && styles.pressed,
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[styles.text, { color: selected ? ui.onAccent : ui.text }]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  pressed: { opacity: 0.7 },
  text: { fontSize: 14, fontWeight: '700' },
});
