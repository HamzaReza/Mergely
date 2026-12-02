import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { REFRESH_THROTTLE_MS, fetchBoard, flagEmoji, type Board } from '@/services/leaderboard';
import { hapticTap } from '@/services/haptics';
import { useAuth } from '@/state/authStore';
import { Card } from '@/ui/Card';
import { SignInButton } from '@/ui/SignInButton';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/theme';
import { TOUCH, colors, radius, space, type, withAlpha } from '@/ui/tokens';
import { utcDateKey } from '@/utils/date';

const MEDALS = [colors.gold, '#ADB5BD', '#D9480F'];

/** Today's verified top 50, your rank, and a sign-in prompt for guests. */
export function DailyLeaderboard() {
  const { t, i18n } = useTranslation();
  const ui = useUi();
  const status = useAuth((s) => s.status);
  const uid = useAuth((s) => s.user?.uid);
  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(false);
  const last = useRef(0);
  const fmt = new Intl.NumberFormat(i18n.language);

  const refresh = useCallback(async (force: boolean) => {
    const now = Date.now();
    if (!force && now - last.current < REFRESH_THROTTLE_MS) return;
    last.current = now;
    setLoading(true);
    setBoard(await fetchBoard(utcDateKey()));
    setLoading(false);
  }, []);

  useEffect(() => {
    if (status === 'disabled' || status === 'loading') return undefined;
    const id = setTimeout(() => void refresh(true), 0);
    return () => clearTimeout(id);
  }, [refresh, status, uid]);

  if (status === 'disabled') return null;
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="podium" size={20} color={ui.accentText} />
        <Text font="display" style={[styles.title, { color: ui.text }]}>
          {t('daily.leaderboard')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={loading ? t('common.loading') : t('daily.refresh')}
          accessibilityState={{ disabled: loading, busy: loading }}
          disabled={loading}
          hitSlop={4}
          onPress={() => {
            hapticTap();
            void refresh(false);
          }}
          style={({ pressed }) => [
            styles.refresh,
            { backgroundColor: withAlpha(ui.accent, pressed ? 0.2 : 0.1) },
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={ui.accent} />
          ) : (
            <Ionicons name="refresh" size={20} color={ui.accentText} />
          )}
        </Pressable>
      </View>

      {status === 'guest' ? (
        <View style={[styles.signIn, { backgroundColor: ui.accentSoft }]}>
          <Text style={[styles.signInText, { color: ui.text }]}>{t('daily.signInToSubmit')}</Text>
          <SignInButton size="sm" />
        </View>
      ) : null}
      {board?.offline ? (
        <View style={styles.note}>
          <Ionicons name="cloud-offline" size={14} color={ui.textMuted} />
          <Text style={[styles.sub, { color: ui.textMuted }]}>{t('daily.offline')}</Text>
        </View>
      ) : null}
      {board?.mine ? (
        <View style={[styles.mine, { backgroundColor: ui.accent }]}>
          <Text font="display" style={[styles.mineText, { color: ui.onAccent }]}>
            {t('daily.yourRank', { rank: board.mine.rank, score: fmt.format(board.mine.score) })}
          </Text>
        </View>
      ) : null}
      {board && board.entries.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="trophy-outline" size={30} color={withAlpha(ui.textMuted, 0.8)} />
          <Text style={[styles.sub, styles.center, { color: ui.textMuted }]}>
            {t('daily.emptyBoard')}
          </Text>
        </View>
      ) : null}
      {board?.entries.map((e, i) => (
        <View
          key={e.uid}
          style={[styles.row, e.uid === uid && { backgroundColor: ui.accentSoft }]}
          accessible
          accessibilityLabel={`${i + 1}. ${e.displayName}, ${fmt.format(e.score)}`}
        >
          <View
            style={[
              styles.rank,
              { backgroundColor: i < 3 ? MEDALS[i] : withAlpha(ui.textMuted, 0.14) },
            ]}
          >
            <Text style={[styles.rankText, { color: i < 3 ? '#FFFFFF' : ui.textMuted }]}>
              {i + 1}
            </Text>
          </View>
          <Text style={[styles.name, { color: ui.text }]} numberOfLines={1}>
            {flagEmoji(e.region)} {e.displayName}
          </Text>
          <Text font="display" style={[styles.score, { color: ui.text }]}>
            {fmt.format(e.score)}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.m },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  title: { fontSize: 18, fontWeight: '700', flex: 1 },
  refresh: {
    width: TOUCH - 4,
    height: TOUCH - 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signIn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    padding: space.m,
    borderRadius: radius.m,
  },
  signInText: { ...type.small, flex: 1 },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  sub: { ...type.small },
  center: { textAlign: 'center' },
  mine: {
    alignSelf: 'flex-start',
    paddingHorizontal: space.m,
    paddingVertical: space.xs + 1,
    borderRadius: radius.pill,
  },
  mineText: { fontSize: 15, fontWeight: '700' },
  empty: { alignItems: 'center', gap: space.s, paddingVertical: space.m },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.xs + 2,
    paddingHorizontal: space.xs,
    minHeight: 40,
    borderRadius: radius.s,
  },
  rank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { fontSize: 13, fontWeight: '800' },
  name: { ...type.body, flex: 1 },
  score: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
