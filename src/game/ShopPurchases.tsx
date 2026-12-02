import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { ECONOMY } from '@/config/economy';
import { PRIVACY_URL, TERMS_URL } from '@/config/constants';
import { checkFreeCoins } from '@/game/adScheduler';
import { rewardedAvailable, showRewardedFor, useAds } from '@/services/ads';
import { play } from '@/services/audio';
import { manageSubscriptions, purchase, restorePurchases, useIap } from '@/services/iap';
import { useAuth } from '@/state/authStore';
import { useProgress } from '@/state/progressStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { SignInButton } from '@/ui/SignInButton';
import { showToast } from '@/ui/toast';
import { colors, space, type } from '@/ui/tokens';
import { localDateKey } from '@/utils/date';

function formatWait(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Real-money sections of the Shop. Prices come only from the store's priceString. */
export function ShopPurchases() {
  const { t } = useTranslation();
  const { mode, products, busy } = useIap();
  const p = useProgress();
  const authStatus = useAuth((s) => s.status);
  useAds((s) => s.rewardedReady);
  const [now, setNow] = useState(() => Date.now());
  const [guestBought, setGuestBought] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (mode === 'unavailable') {
    return (
      <Card>
        <Text style={styles.body}>{t('shop.unavailable')}</Text>
      </Card>
    );
  }

  const buy = async (id: string) => {
    const res = await purchase(id);
    if (res === 'ok') {
      play('coin');
      showToast(t('shop.purchaseDone'));
      const consumable = id.startsWith('coins_');
      if (consumable && authStatus === 'guest') setGuestBought(true);
    } else if (res !== 'cancelled') {
      showToast(t(res === 'unavailable' ? 'shop.unavailable' : 'shop.purchaseFailed'));
    }
  };
  const price = (id: string) => products[id]?.priceString ?? '…';
  const test = mode === 'mock' ? ` · ${t('shop.testPurchase')}` : '';
  const free = checkFreeCoins(p.ads, now, localDateKey());

  return (
    <View style={styles.wrap}>
      {mode === 'mock' ? <Text style={styles.test}>{t('shop.testPurchase')}</Text> : null}
      {guestBought && authStatus === 'guest' ? (
        <Card style={styles.warn}>
          <Text style={styles.body}>{t('shop.guestWarning')}</Text>
          <SignInButton />
        </Card>
      ) : null}

      <Card style={styles.row}>
        <Ionicons name="play-circle" size={30} color={colors.primary} />
        <View style={styles.flex}>
          <Text style={styles.name}>{t('shop.freeCoins')}</Text>
          <Text style={styles.sub}>
            {free.ok
              ? t('shop.freeCoinsBody', { count: ECONOMY.freeCoinsAdReward })
              : free.reason === 'cooldown'
                ? t('shop.freeCoinsWait', { time: formatWait(free.waitMs) })
                : t('shop.freeCoinsDone')}
          </Text>
        </View>
        <Button
          label={t('common.watchAd')}
          variant="secondary"
          disabled={!rewardedAvailable('FREE_COINS')}
          onPress={() =>
            void showRewardedFor('FREE_COINS', () => {
              play('coin');
              showToast(`+${t('rewards.coins', { count: ECONOMY.freeCoinsAdReward })}`);
            })
          }
        />
      </Card>

      <Text style={styles.section}>{t('shop.coinPacks')}</Text>
      {(['coins_500', 'coins_1500', 'coins_4000'] as const).map((id) => (
        <Card key={id} style={styles.row}>
          <Ionicons name="ellipse" size={30} color={colors.gold} />
          <Text style={[styles.name, styles.flex]}>
            {t('rewards.coins', { count: Number(id.split('_')[1]) })}
          </Text>
          <Button label={price(id) + test} disabled={busy} onPress={() => void buy(id)} />
        </Card>
      ))}

      {!p.starterPackPurchased ? (
        <Card style={styles.col}>
          <Text style={styles.name}>{t('shop.starter')}</Text>
          <Text style={styles.body}>{t('home.starterBody')}</Text>
          <Button
            label={price('starter_pack') + test}
            disabled={busy}
            onPress={() => void buy('starter_pack')}
          />
        </Card>
      ) : null}

      <Card style={styles.col}>
        <Text style={styles.name}>{t('shop.removeAds')}</Text>
        <Text style={styles.body}>{t('shop.removeAdsBody')}</Text>
        {p.entitlements.noAds ? (
          <Text style={styles.owned}>{t('shop.owned')}</Text>
        ) : (
          <Button
            label={price('remove_ads') + test}
            disabled={busy}
            onPress={() => void buy('remove_ads')}
          />
        )}
      </Card>

      <Card style={styles.col}>
        <Text style={styles.name}>{t('shop.vip')}</Text>
        <Text style={styles.body}>{t('shop.vipBody')}</Text>
        {p.entitlements.vip ? (
          <>
            <Text style={styles.owned}>{t('shop.owned')}</Text>
            <Button
              label={t('shop.manage')}
              variant="secondary"
              onPress={() => void manageSubscriptions()}
            />
          </>
        ) : (
          <>
            <Button
              label={`${t('shop.vipWeekly')} · ${price('vip_weekly')}${test}`}
              disabled={busy}
              onPress={() => void buy('vip_weekly')}
            />
            <Button
              label={`${t('shop.vipMonthly')} · ${price('vip_monthly')}${test}`}
              variant="secondary"
              disabled={busy}
              onPress={() => void buy('vip_monthly')}
            />
          </>
        )}
        <Text style={styles.sub}>{t('shop.subscriptionNote')}</Text>
        <View style={styles.links}>
          {TERMS_URL ? (
            <Button
              label={t('shop.terms')}
              variant="ghost"
              onPress={() => Linking.openURL(TERMS_URL)}
            />
          ) : null}
          {PRIVACY_URL ? (
            <Button
              label={t('shop.privacy')}
              variant="ghost"
              onPress={() => Linking.openURL(PRIVACY_URL)}
            />
          ) : null}
        </View>
      </Card>

      <Button
        label={t('shop.restore')}
        variant="secondary"
        onPress={async () =>
          showToast(t((await restorePurchases()) ? 'shop.restoreDone' : 'shop.purchaseFailed'))
        }
      />
      <Text style={styles.sub}>{t('shop.restoreNote')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.m },
  section: { ...type.heading, color: colors.ink, marginTop: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  col: { gap: space.s },
  flex: { flex: 1 },
  name: { ...type.heading, color: colors.ink },
  body: { ...type.body, color: colors.inkSoft },
  sub: { ...type.small, color: colors.inkSoft },
  owned: { ...type.label, color: colors.success },
  test: { ...type.label, color: colors.danger, textAlign: 'center' },
  warn: { gap: space.s, borderColor: colors.danger, borderWidth: 2 },
  links: { flexDirection: 'row', justifyContent: 'center' },
});
