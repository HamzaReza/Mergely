import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hapticTap } from '@/services/haptics';

import { TOUCH, colors, radius, space, type } from './tokens';

interface Props {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}

/** A labelled on/off row with a 44 dp target. */
export function Toggle({ label, value, onChange }: Props) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => {
        hapticTap();
        onChange(!value);
      }}
      style={styles.row}
    >
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={[styles.thumb, value && styles.thumbOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.s,
  },
  label: { ...type.body, color: colors.ink },
  track: {
    width: 52,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: '#D9C7B4',
    padding: 3,
  },
  trackOn: { backgroundColor: colors.success },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF' },
  thumbOn: { transform: [{ translateX: 22 }] },
});
