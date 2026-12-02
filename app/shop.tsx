import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ECONOMY, type Reward } from '@/config/economy';
import { ShopPurchases } from '@/game/ShopPurchases';
import { track } from '@/services/analytics';
import { play } from '@/services/audio';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Coin } from '@/ui/Coin';
import { SectionTitle } from '@/ui/List';
import { NotEnoughCoins } from '@/ui/NotEnoughCoins';
import { Overlay } from '@/ui/Overlay';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';
import { radius, space, withAlpha } from '@/ui/tokens';

const BUNDLES: {
  id: 'hammers3' | 'shakes3' | 'rerolls3';
  icon: 'hammer' | 'pulse' | 'shuffle';
  hue: string;
  reward: Reward;
}[] = [
  { id: 'hammers3', icon: 'hammer', hue: '#E03131', reward: { hammers: 3 } },
  { id: 'shakes3', icon: 'pulse', hue: '#7048E8', reward: { shakes: 3 } },
  { id: 'rerolls3', icon: 'shuffle', hue: '#1C7ED6', reward: { rerolls: 3 } },
];

export default function ShopScreen() {
  const { t } = useTranslation();
  const ui = useUi();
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
    <Screen
      title={t('shop.title')}
      overlay={
        <>
          {confirm ? (
            <Overlay
              title={t('shop.confirmTitle', { item: t(`shop.${confirm.id}`) })}
              message={t('shop.confirmBody', { price: ECONOMY.bundles[confirm.id] })}
              icon={confirm.icon}
              onBack={() => setConfirm(null)}
            >
              <Button
                label={t('shop.confirmAction')}
                leading={<Coin size={20} />}
                onPress={() => buy(confirm)}
              />
              <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirm(null)} />
            </Overlay>
          ) : null}
          {/* Inside the Shop the dialog shows Close only: no "Shop" button. */}
          {missing > 0 ? <NotEnoughCoins missing={missing} onClose={() => setMissing(0)} /> : null}
        </>
      }
    >
      <ShopPurchases
        afterPacks={
          <View style={styles.section}>
            <SectionTitle ui={ui} title={t('shop.bundles')} />
            <View style={styles.bundles}>
              {BUNDLES.map((b) => (
                <Card key={b.id} style={styles.bundle}>
                  <View style={[styles.bundleArt, { backgroundColor: withAlpha(b.hue, 0.14) }]}>
                    <Ionicons name={b.icon} size={28} color={b.hue} />
                    <View
                      style={[styles.times, { backgroundColor: b.hue, borderColor: ui.surface }]}
                    >
                      <Text style={styles.timesText}>×3</Text>
                    </View>
                  </View>
                  <Text
                    font="display"
                    numberOfLines={2}
                    style={[styles.bundleName, { color: ui.text }]}
                  >
                    {t(`shop.${b.id}`)}
                  </Text>
                  <Button
                    label={t('shop.buyFor', { price: ECONOMY.bundles[b.id] })}
                    variant="secondary"
                    size="sm"
                    style={styles.fullWidth}
                    onPress={() => setConfirm(b)}
                  />
                </Card>
              ))}
            </View>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s, marginTop: space.s },
  bundles: { flexDirection: 'row', gap: space.s + 2 },
  bundle: {
    flex: 1,
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.s,
    paddingVertical: space.m,
  },
  bundleArt: {
    width: 56,
    height: 56,
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  times: {
    position: 'absolute',
    bottom: -6,
    right: -8,
    borderRadius: radius.pill,
    borderWidth: 2,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  timesText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  bundleName: { fontSize: 15, fontWeight: '700', textAlign: 'center', minHeight: 20 },
  fullWidth: { alignSelf: 'stretch' },
});
