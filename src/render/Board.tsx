// The full-screen Skia canvas: one picture per frame recorded on the UI thread
// from the game state, plus the touch gesture that aims and drops. HUD and
// overlays are React Native views layered above it.

import { Canvas, Picture, createPicture } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';

import type { GameEngine } from '@/game/useGameEngine';

import { buildSceneAssets } from './Atlas';
import { screenToWorldX, screenToWorldY, type Layout } from './layout';
import { createSceneBuffers, drawScene, type SceneBuffers } from './scene';
import type { Theme } from './themes';

interface Props {
  layout: Layout;
  theme: Theme;
  engine: GameEngine;
  colorBlind: boolean;
  lowQuality: boolean;
  reducedMotion: boolean;
  accessibilityLabel: string;
}

export function Board({
  layout,
  theme,
  engine,
  colorBlind,
  lowQuality,
  reducedMotion,
  accessibilityLabel,
}: Props) {
  const assets = useMemo(() => buildSceneAssets(layout, theme), [layout, theme]);
  const buffers = useSharedValue<SceneBuffers | null>(null);
  const { game, fx, tickCount, time, desaturate, hammerMode, aim, drop, hammerAt } = engine;
  /** Hammer hit slop: 12 dp, in world units. */
  const slop = 12 / layout.scale;

  const picture = useDerivedValue(() => {
    // Reading tickCount re-records the picture every frame.
    void tickCount.value;
    let b = buffers.value;
    if (b === null) {
      b = createSceneBuffers();
      buffers.value = b;
    }
    const buf = b;
    return createPicture(
      (c) => {
        drawScene(c, layout, game.value, fx.value, assets, buf, {
          colorBlind,
          lowQuality,
          reducedMotion,
          desaturate: desaturate.value,
          time: time.value,
          hammerMode: hammerMode.value,
        });
      },
      { width: layout.width, height: layout.height },
    );
  });

  // Press anywhere to aim (the fruit follows the finger, clamped inside the
  // walls); release to drop. A quick tap drops at the tapped x.
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      aim(screenToWorldX(layout, e.x), true);
    },
    onUpdate: (e) => {
      'worklet';
      aim(screenToWorldX(layout, e.x), false);
    },
    onFinalize: (e) => {
      'worklet';
      if (e.canceled) return;
      if (hammerMode.value)
        hammerAt(screenToWorldX(layout, e.x), screenToWorldY(layout, e.y), slop);
      else drop(screenToWorldX(layout, e.x));
    },
  });

  return (
    <GestureDetector gesture={pan}>
      <View
        style={[StyleSheet.absoluteFill, styles.ltr]}
        accessible
        accessibilityLabel={accessibilityLabel}
      >
        <Canvas style={StyleSheet.absoluteFill}>
          <Picture picture={picture} />
        </Canvas>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // The board is never mirrored, even in right-to-left languages.
  ltr: { direction: 'ltr' },
});
