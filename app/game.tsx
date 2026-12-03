import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusBar } from 'expo-status-bar';
import { AppState, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runOnUISync } from 'react-native-worklets';

import { MAX_TIER, MODE_CLASSIC, MODE_DAILY, OVER_NONE, dailySeed } from '@shared/sim';

import { ECONOMY } from '@/config/economy';
import { BoosterBar } from '@/game/BoosterBar';
import type { Booster } from '@/game/boosters';
import { isResumable } from '@/game/controller';
import { GameOverOverlay } from '@/game/GameOverOverlay';
import { Hud } from '@/game/Hud';
import { PauseOverlay } from '@/game/PauseOverlay';
import { Tutorial, type TutorialStep } from '@/game/Tutorial';
import { useGameEngine, type GameBatch, type GameInfo } from '@/game/useGameEngine';
import { Board } from '@/render/Board';
import { BIG_MERGE_TIER } from '@/render/effects';
import { computeLayout } from '@/render/layout';
import { getTheme } from '@/render/themes';
import { track } from '@/services/analytics';
import { mergeSoundFor, play } from '@/services/audio';
import { setInGame } from '@/services/notifications';
import { hapticDrop, hapticGameOver, hapticMerge, hapticWarning } from '@/services/haptics';
import { useGameStore } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { isLowQuality, useSettings } from '@/state/settingsStore';
import { NotEnoughCoins } from '@/ui/NotEnoughCoins';
import { rewardText } from '@/ui/rewardText';
import { Text } from '@/ui/Text';
import { showToast } from '@/ui/toastStore';
import { colors, radius, space, type } from '@/ui/tokens';
import { useBackHandler } from '@/ui/useBackHandler';
import { localDateKey, utcDateKey } from '@/utils/date';
import { useReducedMotionSetting } from '@/utils/motion';

import { gameHooks } from '@/game/gameHooks';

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
  coins: number;
  dailyLines?: string[];
}

const NO_USES: Record<Booster, number> = { hammer: 0, shake: 0, reroll: 0 };

function newSeed(): number {
  // Classic games need no verification, so any seed will do.
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

export default function GameScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; scored?: string }>();
  const daily = params.mode === 'daily';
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

  // Daily: the scored attempt is today's (UTC) seed; practice uses it too.
  const [dailyKey] = useState(() => utcDateKey());
  const [scored] = useState(
    () =>
      daily && params.scored === '1' && useProgress.getState().dailyAttemptDate !== localDateKey(),
  );

  // The Classic save to resume (if any) is read once, before the first render.
  const [initialSave] = useState(() => {
    if (daily) return null;
    const saved = useGameStore.getState().saved;
    return isResumable(saved) ? saved : null;
  });
  const [score, setScore] = useState(initialSave?.world.score ?? 0);
  const [combo, setCombo] = useState(0);
  const [nextTier, setNextTier] = useState(initialSave?.next ?? 0);
  const [paused, setPausedState] = useState(false);
  const [over, setOver] = useState<OverState | null>(null);
  const [tutorial, setTutorial] = useState<TutorialStep>(tutorialDone ? 'done' : 'drag');
  const [used, setUsed] = useState<Record<Booster, number>>(NO_USES);
  const [hammerActive, setHammerActive] = useState(false);
  const [missing, setMissing] = useState(0);
  const [revived, setRevived] = useState(initialSave?.revived ?? false);
  useEffect(() => {
    if (tutorial === 'done' && !useProgress.getState().tutorialDone) {
      useProgress.getState().completeTutorial();
    }
  }, [tutorial]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stats = useRef({ merges: 0, maxCombo: 0, firstDrop: false });
  // Whether the round on the board has had a fruit dropped in it. A resumed
  // round has, even before its first drop after resuming.
  const roundPlayed = useRef(initialSave !== null);

  const engineOptions = useMemo(() => ({ reducedMotion, lowQuality }), [reducedMotion, lowQuality]);
  const readNextRef = useRef<() => void>(() => undefined);
  const saveRef = useRef<() => void>(() => undefined);
  const infoRef = useRef<() => GameInfo | null>(() => null);

  const onBatch = useCallback(
    (b: GameBatch) => {
      if (b.merges.length > 0) {
        let top = 0;
        let bestCombo = 0;
        let annihilated = false;
        const progress = useProgress.getState();
        for (const m of b.merges) {
          if (m.annihilate) annihilated = true;
          else {
            top = Math.max(top, m.tier);
            const found = progress.markDiscovered(m.tier);
            if (found) {
              showToast(
                t('toast.discoveredReward', { fruit: t(`fruits.${m.tier}`), count: found.coins }),
              );
              if (found.completed) setTimeout(() => showToast(t('collection.complete')), 2400);
            }
          }
          bestCombo = Math.max(bestCombo, m.combo);
        }
        stats.current.merges += b.merges.length;
        stats.current.maxCombo = Math.max(stats.current.maxCombo, bestCombo);
        if (top >= BIG_MERGE_TIER) track('merge', { tier: top });
        if (annihilated || top >= BIG_MERGE_TIER) play('bigMerge');
        else play(mergeSoundFor(top));
        if (bestCombo >= 2) play('combo', 0.8);
        hapticMerge(annihilated ? MAX_TIER : top);
        // Pure updater: React may run it during render, so the store write
        // happens in the effect below, never here.
        setTutorial((s) => (s === 'merge' ? 'done' : s));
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
        setHammerActive(false);
        const progress = useProgress.getState();
        const prevBest = progress.bestScore;
        const today = localDateKey();
        const { newRecord, coins } = progress.recordGameOver({
          score: b.score,
          maxTier: b.maxTier,
          merges: stats.current.merges,
          maxCombo: stats.current.maxCombo,
          daily,
        });
        progress.missionEvents(today, {
          maxTier: b.maxTier,
          merges: stats.current.merges,
          gameScore: b.score,
          combo: stats.current.maxCombo,
          gamesFinished: 1,
          dailyFinished: scored ? 1 : 0,
        });
        stats.current.merges = 0;
        stats.current.maxCombo = 0;
        const dailyLines: string[] = [];
        if (scored) {
          const res = progress.finishDaily(today, b.score, b.maxTier, false);
          dailyLines.push(t('gameOver.dailyDone'));
          if (res) {
            dailyLines.push(t('gameOver.dailyReward', { count: res.reward.coins ?? 0 }));
            if (res.chest) dailyLines.push(`${t('gameOver.chest')} ${rewardText(t, res.reward)}`);
          }
          gameHooks.onDailyFinished(infoRef.current(), b.score, b.maxTier);
        }
        if (!daily) useGameStore.getState().setSaved(null);
        if (saveTimer.current) clearTimeout(saveTimer.current);
        if (newRecord) setTimeout(() => play('record'), GAME_OVER_DELAY_MS);
        gameHooks.onGameOver({ score: b.score, maxTier: b.maxTier, newRecord, daily });
        overTimer.current = setTimeout(
          () =>
            setOver({
              score: b.score,
              best: Math.max(prevBest, b.score),
              newRecord,
              maxTier: b.maxTier,
              reason: b.over,
              coins,
              dailyLines: dailyLines.length ? dailyLines : undefined,
            }),
          reducedMotion ? 0 : GAME_OVER_DELAY_MS,
        );
      }
    },
    [daily, reducedMotion, scored, t],
  );

  const engine = useGameEngine(engineOptions, {
    onBatch,
    onDrop: () => {
      play('drop');
      hapticDrop();
      readNextRef.current();
      roundPlayed.current = true;
      if (!stats.current.firstDrop) {
        stats.current.firstDrop = true;
        if (scored) useProgress.getState().startDailyAttempt(localDateKey());
      }
      setTutorial((s) => (s === 'drag' || s === 'release' ? 'merge' : s));
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => saveRef.current(), SAVE_DEBOUNCE_MS);
    },
    onHammer: () => {
      play('bigMerge', 0.6);
      hapticMerge(6);
      setHammerActive(false);
    },
    onAim: () => setTutorial((s) => (s === 'drag' ? 'release' : s)),
    onSlowDevice: () => setSetting('autoQualityLow', true),
  });
  const {
    start,
    setPaused,
    snapshotNow,
    game,
    applyBooster,
    setHammerMode,
    reviveNow,
    info: engineInfo,
  } = engine;

  const readNext = useCallback(() => {
    const n = runOnUISync(() => {
      'worklet';
      return game.value?.next ?? 0;
    });
    setNextTier(n);
  }, [game]);
  const save = useCallback(() => {
    if (daily) return;
    const saved = snapshotNow();
    if (saved) useGameStore.getState().setSaved(saved);
  }, [daily, snapshotNow]);
  useEffect(() => {
    readNextRef.current = readNext;
    saveRef.current = save;
    infoRef.current = engineInfo;
  }, [engineInfo, readNext, save]);

  const beginGame = useCallback(() => {
    stats.current = { merges: 0, maxCombo: 0, firstDrop: false };
    roundPlayed.current = false;
    if (daily) start(null, dailySeed(dailyKey), dailyKey, MODE_DAILY, scored);
    else start(null, newSeed(), localDateKey(), MODE_CLASSIC);
    gameHooks.onGameStart(daily);
  }, [daily, dailyKey, scored, start]);

  const startFresh = useCallback(() => {
    if (overTimer.current) clearTimeout(overTimer.current);
    if (!daily) useGameStore.getState().setSaved(null);
    setOver(null);
    setScore(0);
    setCombo(0);
    setUsed(NO_USES);
    setRevived(false);
    setHammerActive(false);
    setPausedState(false);
    // A finished scored daily is not replayed as scored: Retry becomes practice.
    if (daily && scored) {
      router.replace({ pathname: '/game', params: { mode: 'daily' } });
      return;
    }
    beginGame();
    setTimeout(readNext, 50);
  }, [beginGame, daily, readNext, router, scored]);

  // Resume the saved Classic game if there is one, else start fresh.
  useEffect(() => {
    if (initialSave) start(initialSave, initialSave.seed, initialSave.dateKey);
    else beginGame();
    const nextTimer = setTimeout(readNext, 50);
    return () => {
      clearTimeout(nextTimer);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (overTimer.current) clearTimeout(overTimer.current);
    };
    // Mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reminder banners stay quiet while a game is on screen.
  useEffect(() => {
    setInGame(true);
    return () => setInGame(false);
  }, []);
  useEffect(() => {
    if (!tutorialDone) track('tutorial_step', { step: tutorial });
  }, [tutorial, tutorialDone]);

  const pause = useCallback(() => {
    setPaused(true);
    setPausedState(true);
  }, [setPaused]);

  const resume = useCallback(() => {
    setPaused(false);
    setPausedState(false);
  }, [setPaused]);

  // Restart from the pause menu: the abandoned round counts as a game played
  // once a fruit has been dropped in it, and is followed by any interstitial
  // that is due, as Retry on the game-over screen is.
  const restart = useCallback(() => {
    if (roundPlayed.current) useProgress.getState().recordAbandonedGame(daily);
    gameHooks.beforeRetryOrHome(startFresh);
  }, [daily, startFresh]);

  // Home from the pause menu keeps the round to continue later; an
  // interstitial that is due shows on the way out, as from the game-over screen.
  const goHome = useCallback(() => {
    save();
    gameHooks.beforeRetryOrHome(() => router.replace('/'));
  }, [router, save]);

  const useBooster = useCallback(
    (b: Booster) => {
      if (daily) return;
      if (b === 'hammer' && hammerActive) {
        // Second tap cancels hammer mode without spending.
        setHammerActive(false);
        setHammerMode(false);
        return;
      }
      const res = useProgress.getState().payBooster(b, used[b]);
      if (!res.ok) {
        if (res.reason === 'coins')
          setMissing(ECONOMY[`${b}Cost` as const] - useProgress.getState().coins);
        else showToast(t('boosters.limit'));
        return;
      }
      setUsed((u) => ({ ...u, [b]: u[b] + 1 }));
      gameHooks.onBoosterUsed(b);
      if (b === 'hammer') {
        setHammerActive(true);
        setHammerMode(true);
      } else {
        applyBooster(b);
        play(b === 'shake' ? 'drop' : 'tap');
        if (b === 'reroll') readNext();
      }
    },
    [applyBooster, daily, hammerActive, readNext, setHammerMode, t, used],
  );

  const reviveWithCoins = useCallback(() => {
    if (!useProgress.getState().spendCoins(ECONOMY.reviveCost)) {
      setMissing(ECONOMY.reviveCost - useProgress.getState().coins);
      return;
    }
    if (reviveNow()) {
      setRevived(true);
      setOver(null);
      gameHooks.onRevive('coins');
    } else {
      useProgress.getState().addReward({ coins: ECONOMY.reviveCost });
    }
  }, [reviveNow]);

  // Back during play opens Pause (or cancels the hammer); overlays sit on top.
  useBackHandler(!paused && over === null, () => {
    if (hammerActive) {
      setHammerActive(false);
      setHammerMode(false);
    } else pause();
  });

  // Background: pause and save. Coming back shows the Pause card. Audio
  // follows AppState inside the audio service.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        if (gameHooks.adShowing()) return;
        if (over === null) {
          pause();
          save();
        }
      }
    });
    return () => sub.remove();
  }, [over, pause, save]);

  const reviveAd = gameHooks.rewardedAvailable('REVIVE') && !daily && !revived;
  const doubleCoins =
    gameHooks.rewardedAvailable('DOUBLE_COINS') && over !== null && over.coins > 0;

  return (
    <View style={styles.root}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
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
        dark={theme.dark}
        onPause={pause}
      />
      {daily ? (
        <View style={[styles.modeTag, { top: layout.barTop + 24 }]} pointerEvents="none">
          <Text font="display" style={styles.modeText}>
            {t(scored ? 'game.dailyScored' : 'game.dailyPractice')}
          </Text>
        </View>
      ) : (
        <BoosterBar
          layout={layout}
          used={used}
          hammerActive={hammerActive}
          disabled={over !== null || paused}
          dark={theme.dark}
          onUse={useBooster}
        />
      )}
      {hammerActive ? (
        <View style={[styles.hint, { top: layout.boardY + 8 }]} pointerEvents="none">
          <Text style={styles.hintText}>{t('game.hammerHint')}</Text>
        </View>
      ) : null}
      <Tutorial step={tutorial} layout={layout} reducedMotion={reducedMotion} />
      {paused && over === null ? (
        <PauseOverlay onResume={resume} onRestart={restart} onHome={goHome} />
      ) : null}
      {over !== null ? (
        <GameOverOverlay
          {...over}
          reviveCoinsPrice={ECONOMY.reviveCost}
          onReviveCoins={!daily && !revived ? reviveWithCoins : undefined}
          onReviveAd={
            reviveAd
              ? () =>
                  gameHooks.showRewarded('REVIVE', () => {
                    if (reviveNow()) {
                      setRevived(true);
                      setOver(null);
                      gameHooks.onRevive('ad');
                    }
                  })
              : undefined
          }
          onDoubleCoins={
            doubleCoins
              ? () =>
                  gameHooks.showRewarded('DOUBLE_COINS', () => {
                    useProgress.getState().addReward({ coins: over.coins });
                    showToast(t('gameOver.doubled'));
                    setOver((o) => (o ? { ...o, coins: o.coins * 2 } : o));
                  })
              : undefined
          }
          onRetry={() => gameHooks.beforeRetryOrHome(startFresh)}
          onHome={() => gameHooks.beforeRetryOrHome(() => router.replace('/'))}
        />
      ) : null}
      {missing > 0 ? (
        <NotEnoughCoins
          missing={missing}
          onClose={() => setMissing(0)}
          onShop={() => {
            setMissing(0);
            pause();
            router.push('/shop');
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  modeTag: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  modeText: {
    ...type.label,
    fontWeight: '700',
    borderBottomWidth: 3,
    borderBottomColor: colors.primaryLip,
    color: colors.primaryInk,
    backgroundColor: colors.primary,
    paddingHorizontal: space.l,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  hint: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  hintText: {
    ...type.label,
    fontWeight: '700',
    borderBottomWidth: 3,
    borderBottomColor: colors.dangerLip,
    color: '#FFFFFF',
    backgroundColor: colors.danger,
    paddingHorizontal: space.l,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
