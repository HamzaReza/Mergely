import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { REFRESH_THROTTLE_MS, fetchBoard, flagEmoji, type Board } from '@/services/leaderboard';
import { useAuth } from '@/state/authStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { SignInButton } from '@/ui/SignInButton';
import { colors, space, type } from '@/ui/tokens';
import { utcDateKey } from '@/utils/date';

/** Today's verified top 50, your rank, and a sign-in prompt for guests. */
export function DailyLeaderboard() {
  const { t, i18n } = useTranslation();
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
      <Text style={styles.title}>{t('daily.leaderboard')}</Text>
      {status === 'guest' ? (
        <>
          <Text style={styles.sub}>{t('daily.signInToSubmit')}</Text>
          <SignInButton variant="secondary" />
        </>
      ) : null}
      {board?.offline ? <Text style={styles.sub}>{t('daily.offline')}</Text> : null}
      {board?.mine ? (
        <Text style={styles.mine}>
          {t('daily.yourRank', { rank: board.mine.rank, score: fmt.format(board.mine.score) })}
        </Text>
      ) : null}
      {board && board.entries.length === 0 ? (
        <Text style={styles.sub}>{t('daily.emptyBoard')}</Text>
      ) : null}
      {board?.entries.map((e, i) => (
        <View
          key={e.uid}
          style={[styles.row, e.uid === uid && styles.me]}
          accessible
          accessibilityLabel={`${i + 1}. ${e.displayName}, ${fmt.format(e.score)}`}
        >
          <Text style={styles.rank}>{i + 1}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {flagEmoji(e.region)} {e.displayName}
          </Text>
          <Text style={styles.score}>{fmt.format(e.score)}</Text>
        </View>
      ))}
      <Button
        label={loading ? t('common.loading') : t('daily.refresh')}
        variant="ghost"
        disabled={loading}
        onPress={() => void refresh(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.s },
  title: { ...type.heading, color: colors.ink },
  sub: { ...type.small, color: colors.inkSoft },
  mine: { ...type.label, color: colors.primary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.xs,
    minHeight: 36,
  },
  me: { backgroundColor: '#FFF1E6', borderRadius: 8 },
  rank: { ...type.label, color: colors.inkSoft, width: 28, textAlign: 'right' },
  name: { ...type.body, color: colors.ink, flex: 1 },
  score: { ...type.label, color: colors.ink, fontVariant: ['tabular-nums'] },
});
