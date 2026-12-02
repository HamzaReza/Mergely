import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runOnUISync } from 'react-native-worklets';

import { MAX_TIER, OVER_NONE } from '@shared/sim';

import { isResumable } from '@/game/controller';
import { GameOverOverlay } from '@/game/GameOverOverlay';
import { Hud } from '@/game/Hud';
import { PauseOverlay } from '@/game/PauseOverlay';
import { Tutorial, type TutorialStep } from '@/game/Tutorial';
import { useGameEngine, type GameBatch } from '@/game/useGameEngine';
import { Board } from '@/render/Board';
import { computeLayout } from '@/render/layout';
import { BIG_MERGE_TIER } from '@/render/effects';
import { getTheme } from '@/render/themes';
import { holdAudio, mergeSoundFor, play, releaseAudio } from '@/services/audio';
import { hapticDrop, hapticGameOver, hapticMerge, hapticWarning } from '@/services/haptics';
import { useGameStore } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { isLowQuality, useSettings } from '@/state/settingsStore';
import { useBackHandler } from '@/ui/useBackHandler';
import { localDateKey } from '@/utils/date';
import { useReducedMotionSetting } from '@/utils/motion';

/** Delay between the board desaturating and the game-over card. */
const GAME_OVER_DELAY_MS = 650;
/** Saves are debounced after drops. */
const SAVE_DEBOUNCE_MS = 400;

interface OverState {
  score: number;
  best: number;
  newRecord: boolean;
  maxTier: number;
  reason: number;
}

function newSeed(): number {
  // Classic games need no verification, so any seed will do.
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export default function GameScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const layout = useMemo(() => computeLayout(width, height, insets), [width, height, insets]);

  const colorBlind = useSettings((s) => s.colorBlind);
  const quality = useSettings((s) => s.quality);
  const autoQualityLow = useSettings((s) => s.autoQualityLow);
  const setSetting = useSettings((s) => s.set);
  const lowQuality = isLowQuality({ quality, autoQualityLow });
  const reducedMotion = useReducedMotionSetting();

  const bestScore = useProgress((s) => s.bestScore);
  const activeTheme = useProgress((s) => s.activeTheme);
  const tutorialDone = useProgress((s) => s.tutorialDone);
  const theme = useMemo(() => getTheme(activeTheme), [activeTheme]);

  // The save to resume (if any) is read once, before the first render.
  const [initialSave] = useState(() => {
    const saved = useGameStore.getState().saved;
    return isResumable(saved) ? saved : null;
  });
  const [score, setScore] = useState(initialSave?.world.score ?? 0);
  const [combo, setCombo] = useState(0);
  const [nextTier, setNextTier] = useState(initialSave?.next ?? 0);
  const [paused, setPausedState] = useState(false);
  const [over, setOver] = useState<OverState | null>(null);
  const [tutorial, setTutorial] = useState<TutorialStep>(tutorialDone ? 'done' : 'drag');
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const engineOptions = useMemo(() => ({ reducedMotion, lowQuality }), [reducedMotion, lowQuality]);

  const readNextRef = useRef<() => void>(() => undefined);

  const onBatch = useCallback(
    (b: GameBatch) => {
      if (b.merges.length > 0) {
        let top = 0;
        let bestCombo = 0;
        let annihilated = false;
        const { markDiscovered } = useProgress.getState();
        for (const m of b.merges) {
          if (m.annihilate) annihilated = true;
          else {
            top = Math.max(top, m.tier);
            markDiscovered(m.tier);
          }
          bestCombo = Math.max(bestCombo, m.combo);
        }
        if (annihilated || top >= BIG_MERGE_TIER) play('bigMerge');
        else play(mergeSoundFor(top));
        if (bestCombo >= 2) play('combo', 0.8);
        hapticMerge(annihilated ? MAX_TIER : top);
        setTutorial((s) => {
          if (s !== 'merge') return s;
          useProgress.getState().completeTutorial();
          return 'done';
        });
      }
      setScore(b.score);
      setCombo(b.combo);
      if (b.warning) {
        play('warning');
        hapticWarning();
      }
      if (b.over !== OVER_NONE) {
        play('gameover');
        hapticGameOver();
        const progress = useProgress.getState();
        const prevBest = progress.bestScore;
        const { newRecord } = progress.recordGameOver({ score: b.score, maxTier: b.maxTier });
        useGameStore.getState().setSaved(null);
        if (saveTimer.current) clearTimeout(saveTimer.current);
        if (newRecord) setTimeout(() => play('record'), GAME_OVER_DELAY_MS);
        overTimer.current = setTimeout(
          () =>
            setOver({
              score: b.score,
              best: Math.max(prevBest, b.score),
              newRecord,
              maxTier: b.maxTier,
              reason: b.over,
            }),
          reducedMotion ? 0 : GAME_OVER_DELAY_MS,
        );
      }
    },
    [reducedMotion],
  );

  const engine = useGameEngine(engineOptions, {
    onBatch,
    onDrop: () => {
      play('drop');
      hapticDrop();
      readNextRef.current();
      setTutorial((s) => (s === 'drag' || s === 'release' ? 'merge' : s));
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => save(), SAVE_DEBOUNCE_MS);
    },
    onAim: () => setTutorial((s) => (s === 'drag' ? 'release' : s)),
    onSlowDevice: () => setSetting('autoQualityLow', true),
  });
  const { start, setPaused, snapshotNow, game } = engine;

  const readNext = useCallback(() => {
    const n = runOnUISync(() => {
      'worklet';
      return game.value?.next ?? 0;
    });
    setNextTier(n);
  }, [game]);
  useEffect(() => {
    readNextRef.current = readNext;
  }, [readNext]);

  const save = useCallback(() => {
    const saved = snapshotNow();
    if (saved) useGameStore.getState().setSaved(saved);
  }, [snapshotNow]);

  const startFresh = useCallback(() => {
    if (overTimer.current) clearTimeout(overTimer.current);
    useGameStore.getState().setSaved(null);
    setOver(null);
    setScore(0);
    setCombo(0);
    setPausedState(false);
    start(null, newSeed(), localDateKey());
    setTimeout(readNext, 50);
  }, [readNext, start]);

  // Resume the saved Classic game if there is one, else start fresh.
  useEffect(() => {
    if (initialSave) start(initialSave, initialSave.seed, initialSave.dateKey);
    else start(null, newSeed(), localDateKey());
    const nextTimer = setTimeout(readNext, 50);
    return () => {
      clearTimeout(nextTimer);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (overTimer.current) clearTimeout(overTimer.current);
    };
    // Mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pause = useCallback(() => {
    setPaused(true);
    setPausedState(true);
  }, [setPaused]);

  const resume = useCallback(() => {
    setPaused(false);
    setPausedState(false);
  }, [setPaused]);

  const goHome = useCallback(() => {
    save();
    router.replace('/');
  }, [router, save]);

  // Back during play opens Pause; overlays register their own handlers on top.
  useBackHandler(!paused && over === null, pause);

  // Background: pause, save, suspend audio. Coming back shows the Pause card.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        if (over === null) {
          pause();
          save();
        }
        holdAudio('background');
      } else if (state === 'active') {
        releaseAudio('background');
      }
    });
    return () => sub.remove();
  }, [over, pause, save]);

  return (
    <View style={styles.root}>
      <Board
        layout={layout}
        theme={theme}
        engine={engine}
        colorBlind={colorBlind}
        lowQuality={lowQuality}
        reducedMotion={reducedMotion}
        accessibilityLabel={t('game.boardLabel')}
      />
      <Hud
        layout={layout}
        score={score}
        best={Math.max(bestScore, score)}
        combo={combo}
        nextTier={nextTier}
        reducedMotion={reducedMotion}
        onPause={pause}
      />
      <Tutorial step={tutorial} layout={layout} reducedMotion={reducedMotion} />
      {paused && over === null ? (
        <PauseOverlay onResume={resume} onRestart={startFresh} onHome={goHome} />
      ) : null}
      {over !== null ? (
        <GameOverOverlay {...over} onRetry={startFresh} onHome={() => router.replace('/')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
