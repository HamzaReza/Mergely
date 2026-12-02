import {
  Canvas,
  ColorMatrix,
  Group,
  Image,
  LinearGradient,
  RoundedRect,
  rect,
  vec,
} from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { getFruitSheet } from '@/render/Atlas';
import { CELL, CELL_CX, CELL_CY, FRUIT_R } from '@/render/fruitArt';
import { CLASSIC, hueMatrix, type Theme } from '@/render/themes';

import { radius } from './tokens';

export const PREVIEW_HEIGHT = 120;

/** Fruits in the preview jar: tier, radius and centre in jar-interior fractions. */
const PILE = [
  { tier: 6, r: 19, x: 0.26, up: 0 },
  { tier: 1, r: 11, x: 0.5, up: 0 },
  { tier: 4, r: 16, x: 0.7, up: 0 },
  { tier: 2, r: 12, x: 0.4, up: 2.0 },
  { tier: 0, r: 9, x: 0.77, up: 1.95 },
] as const;

/**
 * A theme's look in miniature, drawn in one Skia canvas: its background
 * gradient, its jar and a small pile of fruit tinted by the theme's hue
 * shift. The rounded corners are drawn by Skia itself, so they never depend
 * on view clipping. Decorative.
 */
export function ThemePreview({ theme }: { theme: Theme }) {
  const [width, setWidth] = useState(0);
  // The Classic sheet is shared with every FruitIcon; the theme's hue is a
  // cheap colour filter on top instead of building another sheet.
  const sheet = useMemo(() => getFruitSheet(CLASSIC), []);
  const hue = theme.hueShift !== 0 ? hueMatrix(theme.hueShift) : null;
  const h = PREVIEW_HEIGHT;
  const jw = Math.min(150, width * 0.42);
  const jh = h * 0.62;
  const jx = (width - jw) / 2;
  const jy = h - jh - 12;
  const rim = 5;
  return (
    <View
      style={{ height: h }}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 ? (
        <Canvas style={{ width, height: h }}>
          <RoundedRect x={0} y={0} width={width} height={h} r={radius.m}>
            <LinearGradient start={vec(0, 0)} end={vec(0, h)} colors={theme.background} />
          </RoundedRect>
          {/* Shadow, glass, rim and lid of the jar. */}
          <RoundedRect
            x={jx - rim + 3}
            y={jy + 4}
            width={jw + rim * 2}
            height={jh + rim}
            r={14}
            color={theme.jarShadow}
          />
          <RoundedRect
            x={jx - rim}
            y={jy}
            width={jw + rim * 2}
            height={jh + rim}
            r={14}
            color={theme.jarRim}
          />
          <RoundedRect x={jx} y={jy} width={jw} height={jh} r={10} color={theme.background[0]} />
          <RoundedRect x={jx} y={jy} width={jw} height={jh} r={10} color={theme.jarGlass} />
          <RoundedRect
            x={jx - rim - 3}
            y={jy - rim}
            width={jw + rim * 2 + 6}
            height={rim + 2}
            r={3}
            color={theme.jarRim}
          />
          {PILE.map((f) => {
            const s = f.r / FRUIT_R;
            const cx = jx + jw * f.x;
            const cy = jy + jh - f.r - 2 - f.up * 16;
            return (
              <Group
                key={f.tier}
                transform={[
                  { translateX: cx - CELL_CX * s },
                  { translateY: cy - CELL_CY * s },
                  { scale: s },
                ]}
              >
                <Group clip={rect(0, 0, CELL, CELL)}>
                  <Image
                    image={sheet}
                    x={-f.tier * CELL}
                    y={0}
                    width={CELL * 11}
                    height={CELL * 4}
                    fit="none"
                  >
                    {hue ? <ColorMatrix matrix={hue} /> : null}
                  </Image>
                </Group>
              </Group>
            );
          })}
        </Canvas>
      ) : null}
    </View>
  );
}
