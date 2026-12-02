// Phase 0 threading spike (development builds only).
// Option (a): the simulation steps on the UI runtime inside useFrameCallback,
// mutating the world's typed arrays in place; Skia draws from the same arrays
// via a picture recorded on the UI thread. Stats reach React once per second.

import { Canvas, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  CAPACITY,
  DANGER_Y,
  JAR_H,
  JAR_W,
  RADII,
  createRng,
  createWorld,
  nextInt,
  stepWorld,
  writeBody,
  type Rng,
  type World,
} from '@shared/sim';
import { nowMs } from '@/utils/perf';

const TARGET_BODIES = 80;
const STATS_EVERY_FRAMES = 60;
const TIER_COLORS = [
  '#5B6CFF',
  '#E0314B',
  '#FF5A6E',
  '#FFD23F',
  '#FF9F1C',
  '#8BC34A',
  '#FFB38A',
  '#F4C430',
  '#4CAF50',
  '#FF7A00',
  '#2E7D32',
];

interface SpikeState {
  world: World;
  rng: Rng;
}

interface Stats {
  frames: number;
  steps: number;
  stepMs: number;
  maxFrameSimMs: number;
  frameMs: number;
}

/** Keeps the jar at TARGET_BODIES by dropping small fruit in from the top. */
function topUp(world: World, rng: Rng): void {
  'worklet';
  while (world.liveCount < TARGET_BODIES) {
    let slot = -1;
    for (let i = 0; i < CAPACITY; i++) {
      if (world.alive[i] === 0 && world.freedThisStep[i] === 0) {
        slot = i;
        break;
      }
    }
    if (slot < 0) return;
    const tier = nextInt(rng, 4);
    const r = RADII[tier];
    writeBody(
      world,
      slot,
      tier,
      r + nextInt(rng, Math.floor(JAR_W - 2 * r)),
      -nextInt(rng, 300),
      0,
      0,
    );
    world.liveCount += 1;
  }
}

function SpikeScreen() {
  const { width, height } = useWindowDimensions();
  const scale = Math.min(width / JAR_W, (height - 200) / JAR_H);
  const offsetX = (width - JAR_W * scale) / 2;

  const state = useSharedValue<SpikeState | null>(null);
  const tick = useSharedValue(0);
  const stats = useSharedValue<Stats>({
    frames: 0,
    steps: 0,
    stepMs: 0,
    maxFrameSimMs: 0,
    frameMs: 0,
  });
  const [text, setText] = useState('measuring…');

  useFrameCallback((info) => {
    'worklet';
    let s = state.value;
    if (s === null) {
      const world = createWorld(7);
      world.graceSteps = 1 << 30; // measure physics only; never end the game
      s = { world, rng: createRng(7) };
      state.value = s;
    }
    topUp(s.world, s.rng);
    const frameDt = info.timeSincePreviousFrame ?? 16.667;
    const t0 = nowMs();
    const n = stepWorld(s.world, frameDt / 1000);
    const simMs = nowMs() - t0;
    tick.value = tick.value + 1;

    const st = stats.value;
    st.frames += 1;
    st.steps += n;
    st.stepMs += simMs;
    st.frameMs += frameDt;
    if (simMs > st.maxFrameSimMs) st.maxFrameSimMs = simMs;
    if (st.frames >= STATS_EVERY_FRAMES) {
      const fps = (1000 * st.frames) / st.frameMs;
      const perStep = st.steps > 0 ? st.stepMs / st.steps : 0;
      const line =
        `(a) UI runtime  bodies ${s.world.liveCount}\n` +
        `fps ${fps.toFixed(1)}  steps/frame ${(st.steps / st.frames).toFixed(2)}\n` +
        `sim ${perStep.toFixed(3)} ms/step  ${(st.stepMs / st.frames).toFixed(2)} ms/frame  ` +
        `max ${st.maxFrameSimMs.toFixed(2)} ms`;
      scheduleOnRN(setText, line);
      st.frames = 0;
      st.steps = 0;
      st.stepMs = 0;
      st.frameMs = 0;
      st.maxFrameSimMs = 0;
    }
  });

  const picture = useDerivedValue(() => {
    // Read tick so the picture is re-recorded every frame.
    const frame = tick.value;
    const s = state.value;
    return createPicture((canvas) => {
      const paint = Skia.Paint();
      paint.setColor(Skia.Color('#FFE8CC'));
      canvas.drawRect(Skia.XYWHRect(offsetX, 0, JAR_W * scale, JAR_H * scale), paint);
      paint.setColor(Skia.Color(frame % 60 < 30 ? '#E0314B' : '#B91C1C'));
      canvas.drawRect(Skia.XYWHRect(offsetX, DANGER_Y * scale, JAR_W * scale, 2), paint);
      if (s === null) return;
      const w = s.world;
      for (let i = 0; i < CAPACITY; i++) {
        if (w.alive[i] === 0) continue;
        paint.setColor(Skia.Color(TIER_COLORS[w.tier[i]]));
        canvas.drawCircle(offsetX + w.x[i] * scale, w.y[i] * scale, w.r[i] * scale, paint);
      }
    });
  });

  return (
    <SafeAreaView style={styles.root}>
      <Text style={styles.stats} accessibilityLiveRegion="polite">
        {text}
      </Text>
      <Canvas style={styles.canvas}>
        <Picture picture={picture} />
      </Canvas>
    </SafeAreaView>
  );
}

export default function Spike() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <View style={styles.root}>
      <SpikeScreen />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFF4E6' },
  stats: { fontFamily: 'monospace', fontSize: 13, color: '#3B2A1A', padding: 12, minHeight: 72 },
  canvas: { flex: 1 },
});
