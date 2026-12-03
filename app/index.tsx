import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { TIER_COUNT } from '@shared/sim';

import { gameHooks } from '@/game/gameHooks';
import { HomeExtras } from '@/game/HomeExtras';
import { isResumable } from '@/game/controller';
import { currentStreak, giftAvailable } from '@/game/economy';
import { claimableCount, missionsFor } from '@/game/missions';
import { GiftSheet } from '@/game/GiftSheet';
import { NotificationPrompt } from '@/game/NotificationPrompt';
import { useGameStore } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { useBrandTitleFont } from '@/ui/brandFont';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CoinBadge } from '@/ui/CoinBadge';
import { CountBadge } from '@/ui/CountBadge';
import { FruitHero } from '@/ui/FruitHero';
import { IconButton } from '@/ui/IconButton';
import { ProgressBar } from '@/ui/ProgressBar';
import { rewardText } from '@/ui/rewardText';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi, type ThemeUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';
import { colors, radius, space, type, withAlpha } from '@/ui/tokens';
import { localDateKey } from '@/utils/date';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Icon colours of the Home tiles: one fruit-bright hue per feature. */
const TILE_HUES = {
  missions: '#2F9E44',
  collection: '#D6336C',
  themes: '#1C7ED6',
  shop: '#E8590C',
} as const;

export default function Home() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const ui = useUi();
  const brandFont = useBrandTitleFont();
  const p = useProgress();
  const saved = useGameStore((s) => s.saved);
  const [today, setToday] = useState(localDateKey);
  const [giftOpen, setGiftOpen] = useState(false);

  // The local date can change while Home is open (midnight).
  useEffect(() => {
    const id = setInterval(() => setToday(localDateKey()), 60_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    p.refreshMissions(today);
    // VIP daily bonus is granted on the first open of the day.
    const vip = p.claimVip(today);
    if (vip) showToast(rewardText(t, vip));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  // First launch goes straight into a game with the tutorial.
  if (!p.tutorialDone) return <Redirect href="/game" />;

  const fmt = new Intl.NumberFormat(i18n.language);
  const canResume = isResumable(saved);
  const streak = currentStreak(p, today);
  const dailyDone = p.dailyAttemptDate === today;
  const missions = missionsFor(p.missions, today);
  const claimable = claimableCount(missions);
  const discovered = p.discoveredTiers.filter(Boolean).length;
  const gift = giftAvailable(p, today);

  return (
    <Screen
      contentStyle={styles.content}
      overlay={
        giftOpen ? (
          <GiftSheet today={today} onClose={() => setGiftOpen(false)} />
        ) : (
          <NotificationPrompt />
        )
      }
    >
      <View style={styles.topRow}>
        <CoinBadge onPress={() => router.push('/shop')} />
        <IconButton
          icon="settings-sharp"
          label={t('home.settings')}
          onPress={() => router.push('/settings')}
        />
      </View>

      <View style={styles.hero}>
        <FruitHero />
        <Text
          accessibilityRole="header"
          style={[styles.logo, brandFont, { color: ui.accent, textShadowColor: ui.accentLip }]}
        >
          Mergely
        </Text>
        <Text style={[styles.tagline, { color: ui.textMuted }]}>{t('home.tagline')}</Text>
        {p.bestScore > 0 ? (
          <View
            style={[styles.best, { backgroundColor: withAlpha(colors.gold, ui.dark ? 0.16 : 0.2) }]}
          >
            <Ionicons name="trophy" size={16} color={ui.goldText} />
            <Text font="display" style={[styles.bestText, { color: ui.text }]}>
              {t('home.best', { score: fmt.format(p.bestScore) })}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          label={canResume ? t('home.continue') : t('home.play')}
          icon="play"
          onPress={() => router.push('/game')}
        />
        {canResume ? (
          <Button
            label={t('home.newGame')}
            variant="secondary"
            size="md"
            icon="refresh"
            onPress={() => {
              // The saved round is abandoned: it still counts as a game played,
              // and any interstitial that is due shows before the new round.
              useProgress.getState().recordAbandonedGame(false);
              useGameStore.getState().setSaved(null);
              gameHooks.beforeRetryOrHome(() => router.push('/game'));
            }}
          />
        ) : null}
      </View>

      <Card
        onPress={() => router.push('/daily')}
        accessibilityLabel={`${t('home.daily')}. ${dailyDone ? t('home.dailyDone') : t('home.dailyPlay')}. ${t('home.streak', { count: streak })}`}
        elevation={2}
        style={styles.daily}
      >
        <View
          style={[
            styles.dailyIcon,
            { backgroundColor: streak > 0 ? ui.accent : withAlpha(ui.accent, 0.14) },
          ]}
        >
          <Ionicons name="flame" size={30} color={streak > 0 ? ui.onAccent : ui.accentText} />
        </View>
        <View style={styles.flex}>
          <Text font="display" style={[styles.cardTitle, { color: ui.text }]}>
            {t('home.daily')}
          </Text>
          <Text style={[styles.cardSub, { color: ui.textMuted }]} numberOfLines={2}>
            {streak > 0 ? t('home.streak', { count: streak }) : t('daily.streakStart')}
          </Text>
        </View>
        <View
          style={[
            styles.pill,
            { backgroundColor: dailyDone ? withAlpha(ui.success, 0.16) : ui.accent },
          ]}
        >
          <Text
            font="display"
            style={[styles.pillText, { color: dailyDone ? ui.success : ui.onAccent }]}
          >
            {dailyDone ? t('home.dailyDone') : t('home.dailyPlay')}
          </Text>
        </View>
      </Card>

      <Card
        onPress={() => setGiftOpen(true)}
        accessibilityLabel={t('home.gift')}
        tone={gift ? 'gold' : 'plain'}
        style={styles.gift}
      >
        <View
          style={[
            styles.giftIcon,
            { backgroundColor: gift ? colors.gold : withAlpha(colors.gold, ui.dark ? 0.16 : 0.2) },
          ]}
        >
          <Ionicons name="gift" size={22} color={gift ? colors.ink : ui.goldText} />
        </View>
        <View style={styles.flex}>
          <Text font="display" style={[styles.giftTitle, { color: ui.text }]}>
            {t('home.gift')}
          </Text>
          <Text style={[styles.cardSub, { color: ui.textMuted }]} numberOfLines={1}>
            {gift ? t('home.giftReady') : t('gift.tomorrow')}
          </Text>
        </View>
        {gift ? (
          <View style={[styles.claimChip, { backgroundColor: colors.gold }]}>
            <Text font="display" style={[styles.pillText, { color: colors.ink }]}>
              {t('gift.claim')}
            </Text>
          </View>
        ) : (
          <Ionicons
            name={i18n.dir() === 'rtl' ? 'chevron-back' : 'chevron-forward'}
            size={20}
            color={ui.textMuted}
          />
        )}
      </Card>

      <HomeExtras />

      <View style={styles.grid}>
        <View style={styles.gridRow}>
          <Tile
            ui={ui}
            icon="checkbox"
            hue={TILE_HUES.missions}
            label={t('home.missions')}
            badge={claimable}
            onPress={() => router.push('/missions')}
          />
          <Tile
            ui={ui}
            icon="albums"
            hue={TILE_HUES.collection}
            label={t('home.collection')}
            sub={`${discovered}/${TIER_COUNT}`}
            progress={discovered / TIER_COUNT}
            onPress={() => router.push('/collection')}
          />
        </View>
        <View style={styles.gridRow}>
          <Tile
            ui={ui}
            icon="color-palette"
            hue={TILE_HUES.themes}
            label={t('home.themes')}
            onPress={() => router.push('/themes')}
          />
          <Tile
            ui={ui}
            icon="cart"
            hue={TILE_HUES.shop}
            label={t('home.shop')}
            onPress={() => router.push('/shop')}
          />
        </View>
      </View>
    </Screen>
  );
}

function Tile({
  ui,
  icon,
  hue,
  label,
  sub,
  progress,
  badge = 0,
  onPress,
}: {
  ui: ThemeUi;
  icon: IconName;
  hue: string;
  label: string;
  sub?: string;
  progress?: number;
  badge?: number;
  onPress: () => void;
}) {
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      containerStyle={styles.tileBox}
      style={styles.tile}
    >
      <View style={[styles.tileIcon, { backgroundColor: withAlpha(hue, ui.dark ? 0.24 : 0.14) }]}>
        <Ionicons name={icon} size={24} color={hue} />
      </View>
      <View style={styles.tileTexts}>
        <Text font="display" style={[styles.tileLabel, { color: ui.text }]} numberOfLines={1}>
          {label}
        </Text>
        {sub ? <Text style={[styles.tileSub, { color: ui.textMuted }]}>{sub}</Text> : null}
        {progress !== undefined ? <ProgressBar value={progress} color={hue} height={6} /> : null}
      </View>
      {badge > 0 ? <CountBadge count={badge} style={styles.badge} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.l, paddingTop: 0 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 250 },
  logo: {
    fontSize: 60,
    lineHeight: 72,
    marginTop: -space.s,
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 1,
  },
  tagline: { ...type.body, textAlign: 'center' },
  best: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    marginTop: space.m,
    paddingHorizontal: space.m + 2,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
  },
  bestText: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  actions: { gap: space.m },
  daily: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.l },
  dailyIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 20, fontWeight: '700' },
  cardSub: { ...type.small },
  pill: {
    borderRadius: radius.pill,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
  },
  pillText: { fontSize: 15, fontWeight: '700' },
  gift: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.m,
  },
  giftIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  giftTitle: { fontSize: 17, fontWeight: '700' },
  claimChip: {
    borderRadius: radius.pill,
    paddingHorizontal: space.m + 2,
    paddingVertical: space.xs + 2,
  },
  grid: { gap: space.m },
  gridRow: { flexDirection: 'row', gap: space.m },
  tileBox: { flex: 1 },
  tile: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.m + 2,
    paddingHorizontal: space.m,
    minHeight: 72,
  },
  tileIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.s + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTexts: { flex: 1, gap: 3 },
  tileLabel: { fontSize: 16, fontWeight: '700' },
  tileSub: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  badge: { position: 'absolute', top: -8, right: -6 },
});
