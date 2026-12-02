import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors } from './tokens';

interface CoinProps {
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/** A drawn gold coin: rim, inner ring, star stamp and a highlight. Decorative. */
export function Coin({ size = 18, style }: CoinProps) {
  const ring = Math.max(1, Math.round(size * 0.09));
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.coin,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring,
          borderBottomWidth: ring + Math.max(1, size * 0.06),
        },
        style,
      ]}
    >
      <View
        style={[
          styles.inner,
          {
            width: size * 0.62,
            height: size * 0.62,
            borderRadius: size,
            borderWidth: Math.max(1, ring * 0.6),
          },
        ]}
      >
        {size >= 16 ? <Ionicons name="star" size={size * 0.34} color={colors.goldDeep} /> : null}
      </View>
      <View
        style={[
          styles.shine,
          { width: size * 0.22, height: size * 0.12, top: size * 0.1, left: size * 0.2 },
        ]}
      />
    </View>
  );
}

interface StackProps {
  /** 1–5 coins. */
  count: number;
  size?: number;
}

const STACK_OFFSETS = [
  { x: 0, y: 0 },
  { x: -0.42, y: 0.2 },
  { x: 0.42, y: 0.2 },
  { x: -0.2, y: -0.32 },
  { x: 0.24, y: -0.36 },
];

/** A little pile of coins for coin-pack art: more coins, bigger pile. */
export function CoinStack({ count, size = 30 }: StackProps) {
  const n = Math.max(1, Math.min(5, count));
  const box = size * 2;
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: box, height: box * 0.8 }}
    >
      {STACK_OFFSETS.slice(0, n)
        .map((o, k) => ({ ...o, k }))
        .reverse()
        .map(({ x, y, k }) => (
          <Coin
            key={k}
            size={size}
            style={{
              position: 'absolute',
              left: box / 2 - size / 2 + x * size,
              top: box * 0.4 - size / 2 + y * size,
            }}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  coin: {
    backgroundColor: '#FFC928',
    borderColor: colors.goldDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    borderColor: 'rgba(201, 143, 0, 0.55)',
    backgroundColor: '#FFD84D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shine: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.85)',
    transform: [{ rotate: '-30deg' }],
  },
});
