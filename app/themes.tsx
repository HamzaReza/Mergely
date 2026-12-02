import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { THEME_LIST, canUseTheme, themePrice } from '@/render/themes';
import { play } from '@/services/audio';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Coin } from '@/ui/Coin';
import { NotEnoughCoins } from '@/ui/NotEnoughCoins';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { ThemePreview } from '@/ui/ThemePreview';
import { useUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';
import { radius, space, type, withAlpha } from '@/ui/tokens';

export default function ThemesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const ui = useUi();
  const p = useProgress();
  const [missing, setMissing] = useState(0);

  return (
    <Screen
      title={t('themes.title')}
      overlay={
        missing > 0 ? (
          <NotEnoughCoins
            missing={missing}
            onClose={() => setMissing(0)}
            onShop={() => {
              setMissing(0);
              router.push('/shop');
            }}
          />
        ) : null
      }
    >
      {THEME_LIST.map((theme) => {
        const owned = canUseTheme(p, theme.id);
        const active = p.activeTheme === theme.id;
        const price = themePrice(theme.id);
        let action: React.ReactNode;
        if (active)
          action = (
            <View style={[styles.inUse, { backgroundColor: ui.success }]}>
              <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
              <Text font="display" style={styles.inUseText}>
                {t('themes.active')}
              </Text>
            </View>
          );
        else if (owned)
          action = (
            <Button
              label={t('themes.select')}
              variant="secondary"
              size="md"
              onPress={() => useProgress.getState().setActiveTheme(theme.id)}
            />
          );
        else if (theme.source === 'coins' && price !== null) {
          const affordable = p.coins >= price;
          action = (
            <Button
              label={t('themes.unlockFor', { price })}
              size="md"
              variant={affordable ? 'primary' : 'secondary'}
              icon={affordable ? undefined : 'lock-closed'}
              leading={affordable ? <Coin size={18} /> : undefined}
              accessibilityHint={affordable ? undefined : t('shop.notEnoughTitle')}
              style={!affordable && styles.unaffordable}
              onPress={() => {
                const res = useProgress.getState().unlockTheme(theme.id);
                if (res === 'ok') {
                  play('coin');
                  showToast(t('toast.themeUnlocked'));
                } else if (res === 'not-enough-coins')
                  setMissing(price - useProgress.getState().coins);
              }}
            />
          );
        } else
          action = (
            <Button
              label={t(theme.source === 'vip' ? 'themes.vipOnly' : 'themes.starterOnly')}
              variant={theme.source === 'vip' ? 'gold' : 'secondary'}
              size="md"
              icon={theme.source === 'vip' ? 'diamond' : 'gift'}
              onPress={() => router.push('/shop')}
            />
          );
        return (
          <Card
            key={theme.id}
            tone={active ? 'selected' : 'plain'}
            elevation={active ? 2 : 1}
            style={styles.card}
          >
            <ThemePreview theme={theme} />
            <View style={styles.row}>
              <View style={[styles.swatch, { backgroundColor: theme.accent }]} />
              <View style={styles.flex}>
                <Text font="display" style={[styles.name, { color: ui.text }]}>
                  {t(`themes.${theme.id}`)}
                </Text>
                {theme.id === 'mint' && !owned ? (
                  <Text style={[styles.sub, { color: ui.textMuted }]}>
                    {t('themes.collectionHint')}
                  </Text>
                ) : null}
              </View>
              {action}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.m, padding: space.m },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.xs },
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: withAlpha('#FFFFFF', 0.8),
  },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 19, fontWeight: '700' },
  sub: { ...type.small },
  inUse: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    paddingHorizontal: space.m + 2,
    minHeight: 40,
    borderRadius: radius.pill,
  },
  inUseText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  unaffordable: { opacity: 0.8 },
});
