import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hapticTap } from '@/services/haptics';

import { TOUCH, colors, radius, space, type } from './tokens';

interface Props<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}

export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.label}
              onPress={() => {
                hapticTap();
                onChange(o.value);
              }}
              style={[styles.opt, on && styles.on]}
            >
              <Text style={[styles.optText, on && styles.onText]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs, paddingHorizontal: space.s, paddingVertical: space.xs },
  label: { ...type.body, color: colors.ink },
  row: { flexDirection: 'row', backgroundColor: '#EFE3D3', borderRadius: radius.pill, padding: 3 },
  opt: {
    flex: 1,
    minHeight: TOUCH - 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: '#FFFFFF' },
  optText: { ...type.label, color: colors.inkSoft },
  onText: { color: colors.ink },
});
