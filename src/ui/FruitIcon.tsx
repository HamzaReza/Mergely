import { Canvas, ColorMatrix, Image, Group, rect } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { View } from 'react-native';

import { getFruitSheet } from '@/render/Atlas';
import { CELL, CELL_CX, CELL_CY, FRUIT_R, spriteRow } from '@/render/fruitArt';
import { CLASSIC } from '@/render/themes';

interface Props {
  tier: number;
  size: number;
  /** Undiscovered fruit: dark silhouette. */
  silhouette?: boolean;
  symbol?: boolean;
}

const SILHOUETTE = [0, 0, 0, 0, 0.25, 0, 0, 0, 0, 0.18, 0, 0, 0, 0, 0.12, 0, 0, 0, 0.55, 0];

/** One fruit from the shared sprite sheet, sized so its body fills `size`. */
export function FruitIcon({ tier, size, silhouette, symbol }: Props) {
  const sheet = useMemo(() => getFruitSheet(CLASSIC), []);
  const s = size / 2 / FRUIT_R;
  const row = spriteRow(false, !!symbol);
  return (
    <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants">
      <Canvas style={{ width: size, height: size }}>
        <Group
          clip={rect(0, 0, size, size)}
          transform={[
            { translateX: size / 2 - CELL_CX * s },
            { translateY: size / 2 - CELL_CY * s + size * 0.04 },
            { scale: s },
          ]}
        >
          <Group clip={rect(0, 0, CELL, CELL)}>
            <Image
              image={sheet}
              x={-tier * CELL}
              y={-row * CELL}
              width={CELL * 11}
              height={CELL * 4}
              fit="none"
            >
              {silhouette ? <ColorMatrix matrix={SILHOUETTE} /> : null}
            </Image>
          </Group>
        </Group>
      </Canvas>
    </View>
  );
}
