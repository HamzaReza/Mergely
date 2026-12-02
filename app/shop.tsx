import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ECONOMY, type Reward } from '@/config/economy';
import { ShopPurchases } from '@/game/ShopPurchases';
import { track } from '@/services/analytics';
import { play } from '@/services/audio';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NotEnoughCoins } from '@/ui/NotEnoughCoins';
import { Overlay } from '@/ui/Overlay';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { showToast } from '@/ui/toast';
import { colors, space, type } from '@/ui/tokens';

const BUNDLES: {
  id: 'hammers3' | 'shakes3' | 'rerolls3';
  icon: 'hammer' | 'pulse' | 'shuffle';
  reward: Reward;
}[] = [
  { id: 'hammers3', icon: 'hammer', reward: { hammers: 3 } },
  { id: 'shakes3', icon: 'pulse', reward: { shakes: 3 } },
  { id: 'rerolls3', icon: 'shuffle', reward: { rerolls: 3 } },
];

export default function ShopScreen() {
  const { t } = useTranslation();
  const [confirm, setConfirm] = useState<(typeof BUNDLES)[number] | null>(null);
  const [missing, setMissing] = useState(0);
  useEffect(() => track('shop_opened', {}), []);

  const buy = (b: (typeof BUNDLES)[number]) => {
    const price = ECONOMY.bundles[b.id];
    setConfirm(null);
    // Spend and grant in one atomic store update.
    if (useProgress.getState().buyWithCoins(price, b.reward)) {
      play('coin');
      showToast(t('shop.purchaseDone'));
    } else {
      setMissing(price - useProgress.getState().coins);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('shop.title')} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <ShopPurchases />
        <Text style={styles.section}>{t('shop.bundles')}</Text>
        {BUNDLES.map((b) => (
          <Card key={b.id} style={styles.row}>
            <Ionicons name={b.icon} size={30} color={colors.primary} />
            <Text style={styles.name}>{t(`shop.${b.id}`)}</Text>
            <Button
              label={t('shop.buyFor', { price: ECONOMY.bundles[b.id] })}
              variant="secondary"
              onPress={() => setConfirm(b)}
            />
          </Card>
        ))}
      </ScrollView>
      {confirm ? (
        <Overlay
          title={t('shop.confirmTitle', { item: t(`shop.${confirm.id}`) })}
          onBack={() => setConfirm(null)}
        >
          <Text style={styles.body}>
            {t('shop.confirmBody', { price: ECONOMY.bundles[confirm.id] })}
          </Text>
          <Button label={t('shop.confirmAction')} onPress={() => buy(confirm)} />
          <Button label={t('common.cancel')} variant="secondary" onPress={() => setConfirm(null)} />
        </Overlay>
      ) : null}
      {/* Inside the Shop the dialog shows Close only: no "Shop" button. */}
      {missing > 0 ? <NotEnoughCoins missing={missing} onClose={() => setMissing(0)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  scroll: { padding: space.l, gap: space.m, paddingBottom: space.xxl },
  section: { ...type.heading, color: colors.ink, marginTop: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  name: { ...type.heading, color: colors.ink, flex: 1 },
  body: { ...type.body, color: colors.inkSoft, textAlign: 'center' },
});
