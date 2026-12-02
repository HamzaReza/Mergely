import { Canvas, ColorMatrix, Image, Group, rect } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { View } from 'react-native';

import { getFruitSheet } from '@/render/Atlas';
import { CELL, CELL_CX, spriteRow } from '@/render/fruitArt';
import { CLASSIC } from '@/render/themes';

interface Props {
  tier: number;
  size: number;
  /** Undiscovered fruit: dark silhouette. */
  silhouette?: boolean;
  symbol?: boolean;
}

const SILHOUETTE = [0, 0, 0, 0, 0.25, 0, 0, 0, 0, 0.18, 0, 0, 0, 0, 0.12, 0, 0, 0, 0.55, 0];

// The drawn sprite (stem and leaves above, outline and shadow below) spans
// about 172 of the 192-unit cell, centred near y = 104. Fit all of it in the
// box so nothing is cut off; the body itself is about 77% of `size`.
const ART_SPAN = 172;
const ART_CY = 104;

/** One whole fruit from the shared sprite sheet, fitted inside `size`. */
export function FruitIcon({ tier, size, silhouette, symbol }: Props) {
  const sheet = useMemo(() => getFruitSheet(CLASSIC), []);
  const s = size / ART_SPAN;
  const row = spriteRow(false, !!symbol);
  return (
    <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants">
      <Canvas style={{ width: size, height: size }}>
        {/* Clip in screen space: a clip on the transformed Group would apply
            in scaled sprite units and cut the fruit down to a corner. */}
        <Group clip={rect(0, 0, size, size)}>
          <Group
            transform={[
              { translateX: size / 2 - CELL_CX * s },
              { translateY: size / 2 - ART_CY * s },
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
        </Group>
      </Canvas>
    </View>
  );
}
