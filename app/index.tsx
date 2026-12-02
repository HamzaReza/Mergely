import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HomeExtras } from '@/game/HomeExtras';
import { isResumable } from '@/game/controller';
import { currentStreak, giftAvailable } from '@/game/economy';
import { claimableCount, missionsFor } from '@/game/missions';
import { GiftSheet } from '@/game/GiftSheet';
import { NotificationPrompt } from '@/game/NotificationPrompt';
import { useGameStore } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CoinBadge } from '@/ui/CoinBadge';
import { FruitIcon } from '@/ui/FruitIcon';
import { IconButton } from '@/ui/IconButton';
import { rewardText } from '@/ui/rewardText';
import { showToast } from '@/ui/toast';
import { colors, radius, space, type } from '@/ui/tokens';
import { localDateKey } from '@/utils/date';

export default function Home() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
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
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.topRow}>
        <CoinBadge onPress={() => router.push('/shop')} />
        <IconButton
          icon="settings-sharp"
          label={t('home.settings')}
          onPress={() => router.push('/settings')}
        />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={styles.fruitRow} importantForAccessibility="no-hide-descendants">
            {[0, 3, 6, 10].map((tier) => (
              <FruitIcon key={tier} tier={tier} size={44 + tier * 2} />
            ))}
          </View>
          <Text style={styles.logo} accessibilityRole="header">
            Mergely
          </Text>
          <Text style={styles.tagline}>{t('home.tagline')}</Text>
          {p.bestScore > 0 ? (
            <Text style={styles.best}>{t('home.best', { score: fmt.format(p.bestScore) })}</Text>
          ) : null}
        </View>

        {canResume ? (
          <Card
            onPress={() => router.push('/game')}
            accessibilityLabel={t('home.resumeBanner')}
            style={styles.resume}
          >
            <Ionicons name="play-circle" size={28} color={colors.primary} />
            <Text style={styles.cardTitle}>{t('home.resumeBanner')}</Text>
          </Card>
        ) : null}

        <View style={styles.actions}>
          <Button
            label={canResume ? t('home.continue') : t('home.play')}
            onPress={() => router.push('/game')}
          />
          {canResume ? (
            <Button
              label={t('home.newGame')}
              variant="secondary"
              onPress={() => {
                useGameStore.getState().setSaved(null);
                router.push('/game');
              }}
            />
          ) : null}
        </View>

        <Card
          onPress={() => router.push('/daily')}
          accessibilityLabel={`${t('home.daily')}. ${dailyDone ? t('home.dailyDone') : t('home.dailyPlay')}. ${t('home.streak', { count: streak })}`}
          style={styles.daily}
        >
          <Ionicons name="flame" size={34} color={streak > 0 ? colors.primary : colors.inkSoft} />
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>{t('home.daily')}</Text>
            <Text style={styles.cardSub}>{t('home.streak', { count: streak })}</Text>
          </View>
          <View style={[styles.pill, dailyDone && styles.pillDone]}>
            <Text style={styles.pillText}>
              {dailyDone ? t('home.dailyDone') : t('home.dailyPlay')}
            </Text>
          </View>
        </Card>

        <HomeExtras />

        <View style={styles.grid}>
          <Tile
            icon="checkbox"
            label={t('home.missions')}
            badge={claimable}
            onPress={() => router.push('/missions')}
          />
          <Tile
            icon="albums"
            label={t('home.collection')}
            sub={`${discovered}/11`}
            onPress={() => router.push('/collection')}
          />
          <Tile
            icon="gift"
            label={t('home.gift')}
            badge={gift ? 1 : 0}
            highlight={gift}
            onPress={() => setGiftOpen(true)}
          />
          <Tile
            icon="color-palette"
            label={t('home.themes')}
            onPress={() => router.push('/themes')}
          />
          <Tile icon="cart" label={t('home.shop')} onPress={() => router.push('/shop')} />
        </View>
      </ScrollView>
      {giftOpen ? (
        <GiftSheet today={today} onClose={() => setGiftOpen(false)} />
      ) : (
        <NotificationPrompt />
      )}
    </SafeAreaView>
  );
}

function Tile({
  icon,
  label,
  sub,
  badge = 0,
  highlight,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  sub?: string;
  badge?: number;
  highlight?: boolean;
  onPress: () => void;
}) {
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={[styles.tile, highlight && styles.tileHot]}
    >
      <Ionicons name={icon} size={28} color={colors.primary} />
      <Text style={styles.tileLabel} numberOfLines={1}>
        {label}
      </Text>
      {sub ? <Text style={styles.cardSub}>{sub}</Text> : null}
      {badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.l,
    paddingTop: space.s,
  },
  scroll: { padding: space.l, gap: space.l, paddingBottom: space.xxl },
  hero: { alignItems: 'center' },
  fruitRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  logo: { fontSize: 52, fontWeight: '900', color: colors.primary, letterSpacing: -1 },
  tagline: { ...type.body, color: colors.inkSoft, textAlign: 'center' },
  best: { ...type.heading, color: colors.ink, marginTop: space.s },
  actions: { gap: space.m },
  resume: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  daily: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  flex: { flex: 1 },
  cardTitle: { ...type.heading, color: colors.ink },
  cardSub: { ...type.small, color: colors.inkSoft },
  pill: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
  },
  pillDone: { backgroundColor: colors.success },
  pillText: { ...type.label, color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  tile: {
    width: '47%',
    flexGrow: 1,
    alignItems: 'center',
    gap: space.xs,
    minHeight: 96,
    justifyContent: 'center',
  },
  tileHot: { borderColor: colors.primary, borderWidth: 2 },
  tileLabel: { ...type.label, color: colors.ink },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: { ...type.small, color: '#FFFFFF', fontWeight: '800' },
});
