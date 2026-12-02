import { LinearGradient, Canvas, Rect, vec } from '@shopify/react-native-skia';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { THEME_LIST, canUseTheme, themePrice } from '@/render/themes';
import { play } from '@/services/audio';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NotEnoughCoins } from '@/ui/NotEnoughCoins';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { showToast } from '@/ui/toast';
import { colors, radius, space, type } from '@/ui/tokens';

export default function ThemesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const p = useProgress();
  const [missing, setMissing] = useState(0);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('themes.title')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {THEME_LIST.map((theme) => {
          const owned = canUseTheme(p, theme.id);
          const active = p.activeTheme === theme.id;
          const price = themePrice(theme.id);
          let action: React.ReactNode;
          if (active) action = <Text style={styles.active}>{t('themes.active')}</Text>;
          else if (owned)
            action = (
              <Button
                label={t('themes.select')}
                variant="secondary"
                onPress={() => useProgress.getState().setActiveTheme(theme.id)}
              />
            );
          else if (theme.source === 'coins' && price !== null)
            action = (
              <Button
                label={t('themes.unlockFor', { price })}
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
          else
            action = (
              <Button
                label={t(theme.source === 'vip' ? 'themes.vipOnly' : 'themes.starterOnly')}
                variant="secondary"
                onPress={() => router.push('/shop')}
              />
            );
          return (
            <Card key={theme.id} style={styles.card}>
              <View style={styles.preview} importantForAccessibility="no-hide-descendants">
                <Canvas style={StyleSheet.absoluteFill}>
                  <Rect x={0} y={0} width={400} height={80}>
                    <LinearGradient start={vec(0, 0)} end={vec(0, 80)} colors={theme.background} />
                  </Rect>
                </Canvas>
                <View style={[styles.jar, { borderColor: theme.jarRim }]} />
              </View>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.name}>{t(`themes.${theme.id}`)}</Text>
                  {theme.id === 'mint' && !owned ? (
                    <Text style={styles.sub}>{t('themes.collectionHint')}</Text>
                  ) : null}
                </View>
                {action}
              </View>
            </Card>
          );
        })}
      </ScrollView>
      {missing > 0 ? (
        <NotEnoughCoins
          missing={missing}
          onClose={() => setMissing(0)}
          onShop={() => {
            setMissing(0);
            router.push('/shop');
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  scroll: { padding: space.l, gap: space.m, paddingBottom: space.xxl },
  card: { gap: space.m, padding: space.m },
  preview: {
    height: 80,
    borderRadius: radius.m,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  jar: {
    width: 60,
    height: 56,
    borderWidth: 4,
    borderTopWidth: 0,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  flex: { flex: 1 },
  name: { ...type.heading, color: colors.ink },
  sub: { ...type.small, color: colors.inkSoft },
  active: { ...type.label, color: colors.success },
});
