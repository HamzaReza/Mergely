import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from './Text';
import { useUi } from './theme';

interface Props {
  count: number;
  /** Background; brand orange by default. */
  color?: string;
  ink?: string;
  style?: StyleProp<ViewStyle>;
}

/** A small round count on a tile or button corner. Decorative (the parent's label says it). */
export function CountBadge({ count, color, ink, style }: Props) {
  const ui = useUi();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.badge,
        { backgroundColor: color ?? ui.accent, borderColor: ui.surface },
        style,
      ]}
    >
      <Text style={[styles.text, { color: ink ?? ui.onAccent }]}>{count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  text: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
