import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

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
import { CoinStack } from '@/ui/Coin';
import { SectionTitle } from '@/ui/List';
import { SignInButton } from '@/ui/SignInButton';
import { Text } from '@/ui/Text';
import { shadow, useUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';
import { colors, radius, space, type, withAlpha } from '@/ui/tokens';
import { localDateKey } from '@/utils/date';

function formatWait(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const PACKS = [
  { id: 'coins_500', coins: 1 },
  { id: 'coins_1500', coins: 3 },
  { id: 'coins_4000', coins: 5 },
] as const;
/** The pack with the most coins per price gets the "best value" ribbon. */
const BEST_VALUE = 'coins_4000';

/** VIP card colours: the same rich cocoa and gold in light and dark. */
const VIP = { face: '#3B2A1A', lip: '#22170D', text: '#FFF1E2', muted: '#D9C3A8' };

/**
 * Real-money sections of the Shop. Prices come only from the store's
 * priceString. `afterPacks` (the coin-priced power-ups) goes right after the
 * coin packs.
 */
export function ShopPurchases({ afterPacks }: { afterPacks?: ReactNode }) {
  const { t, i18n } = useTranslation();
  const ui = useUi();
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
      <View style={styles.wrap}>
        <Card tone="sunken" style={styles.unavailable}>
          <Ionicons name="cloud-offline" size={22} color={ui.textMuted} />
          <Text style={[styles.body, styles.flex, { color: ui.textMuted }]}>
            {t('shop.unavailable')}
          </Text>
        </Card>
        {afterPacks}
      </View>
    );
  }

  const buy = async (id: string) => {
    const res = await purchase(id);
    if (res === 'ok') {
      play('coin');
      showToast(t('shop.purchaseDone'));
      const consumable = id.startsWith('coins_');
      if (consumable && authStatus === 'guest') setGuestBought(true);
    } else if (res === 'pending') {
      showToast(t('shop.purchasePending'));
    } else if (res !== 'cancelled') {
      showToast(t(res === 'unavailable' ? 'shop.unavailable' : 'shop.purchaseFailed'));
    }
  };
  const price = (id: string) => products[id]?.priceString ?? '…';
  const test = mode === 'mock' ? ` · ${t('shop.testPurchase')}` : '';
  const free = checkFreeCoins(p.ads, now, localDateKey());
  const fmt = new Intl.NumberFormat(i18n.language);
  const adReady = rewardedAvailable('FREE_COINS');

  return (
    <View style={styles.wrap}>
      {mode === 'mock' ? (
        <View
          style={[
            styles.test,
            {
              borderColor: ui.danger,
              backgroundColor: withAlpha(ui.danger, ui.dark ? 0.14 : 0.07),
            },
          ]}
        >
          <Ionicons name="flask" size={16} color={ui.danger} />
          <Text style={[styles.testText, { color: ui.danger }]}>{t('shop.testPurchase')}</Text>
        </View>
      ) : null}
      {guestBought && authStatus === 'guest' ? (
        <Card style={[styles.warn, { borderColor: ui.danger }]}>
          <View style={styles.row}>
            <Ionicons name="warning" size={22} color={ui.danger} />
            <Text style={[styles.body, styles.flex, { color: ui.text }]}>
              {t('shop.guestWarning')}
            </Text>
          </View>
          <SignInButton size="md" />
        </Card>
      ) : null}

      <Card style={styles.row}>
        <View style={[styles.iconTile, { backgroundColor: withAlpha(ui.accent, 0.14) }]}>
          <Ionicons name="play-circle" size={28} color={ui.accentText} />
        </View>
        <View style={styles.flex}>
          <Text font="display" style={[styles.name, { color: ui.text }]}>
            {t('shop.freeCoins')}
          </Text>
          <Text style={[styles.sub, { color: ui.textMuted }]}>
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
          size="sm"
          icon={adReady ? 'play' : 'time-outline'}
          disabled={!adReady}
          onPress={() =>
            void showRewardedFor('FREE_COINS', () => {
              play('coin');
              showToast(`+${t('rewards.coins', { count: ECONOMY.freeCoinsAdReward })}`);
            })
          }
        />
      </Card>

      <View style={styles.section}>
        <SectionTitle ui={ui} title={t('shop.coinPacks')} />
        <View style={styles.packs}>
          {PACKS.map(({ id, coins }) => {
            const best = id === BEST_VALUE;
            const amount = Number(id.split('_')[1]);
            return (
              <Card
                key={id}
                tone={best ? 'accent' : 'plain'}
                elevation={best ? 2 : 1}
                style={styles.pack}
              >
                {best ? (
                  <View style={[styles.ribbon, { backgroundColor: ui.accent }, shadow(ui, 1)]}>
                    <Text style={[styles.ribbonText, { color: ui.onAccent }]} numberOfLines={1}>
                      {t('shop.bestValue')}
                    </Text>
                  </View>
                ) : null}
                <CoinStack count={coins} size={best ? 28 : 26} />
                <View
                  accessible
                  accessibilityLabel={t('rewards.coins', { count: amount })}
                  style={styles.packAmount}
                >
                  <Text font="display" style={[styles.packCoins, { color: ui.text }]}>
                    {fmt.format(amount)}
                  </Text>
                </View>
                <Button
                  label={price(id)}
                  accessibilityLabel={price(id) + test}
                  size="sm"
                  variant={best ? 'primary' : 'secondary'}
                  disabled={busy}
                  style={styles.stretch}
                  onPress={() => void buy(id)}
                />
              </Card>
            );
          })}
        </View>
      </View>

      {afterPacks}

      {!p.starterPackPurchased ? (
        <Card tone="gold" elevation={2} style={styles.feature}>
          <View style={styles.row}>
            <View style={[styles.featureArt, { backgroundColor: colors.gold }]}>
              <Ionicons name="gift" size={30} color={colors.ink} />
            </View>
            <View style={styles.flex}>
              <Text font="display" style={[styles.name, { color: ui.text }]}>
                {t('shop.starter')}
              </Text>
              <Text style={[styles.sub, { color: ui.textMuted }]}>{t('home.starterBody')}</Text>
            </View>
          </View>
          <Button
            label={price('starter_pack')}
            accessibilityLabel={price('starter_pack') + test}
            size="md"
            variant="gold"
            disabled={busy}
            onPress={() => void buy('starter_pack')}
          />
        </Card>
      ) : null}

      <Card style={styles.feature}>
        <View style={styles.row}>
          <View style={[styles.iconTile, { backgroundColor: withAlpha('#1C7ED6', 0.14) }]}>
            <MaterialCommunityIcons name="advertisements-off" size={26} color="#1C7ED6" />
          </View>
          <View style={styles.flex}>
            <Text font="display" style={[styles.name, { color: ui.text }]}>
              {t('shop.removeAds')}
            </Text>
            <Text style={[styles.sub, { color: ui.textMuted }]}>{t('shop.removeAdsBody')}</Text>
          </View>
        </View>
        {p.entitlements.noAds ? (
          <OwnedChip label={t('shop.owned')} color={ui.success} />
        ) : (
          <Button
            label={price('remove_ads')}
            accessibilityLabel={price('remove_ads') + test}
            size="md"
            variant="secondary"
            disabled={busy}
            onPress={() => void buy('remove_ads')}
          />
        )}
      </Card>

      <View
        style={[
          styles.vip,
          { backgroundColor: VIP.face, borderBottomColor: VIP.lip },
          shadow(ui, 2),
        ]}
      >
        <View style={styles.vipGlow} />
        <View style={styles.row}>
          <View style={styles.crown}>
            <MaterialCommunityIcons name="crown" size={30} color={colors.ink} />
          </View>
          <View style={styles.flex}>
            <Text font="display" style={[styles.vipTitle, { color: colors.gold }]}>
              {t('shop.vip')}
            </Text>
            <Text style={[styles.sub, { color: VIP.text }]}>{t('shop.vipBody')}</Text>
          </View>
        </View>
        {p.entitlements.vip ? (
          <>
            <OwnedChip label={t('shop.owned')} color={colors.gold} ink={colors.ink} />
            <Button
              label={t('shop.manage')}
              variant="secondary"
              size="md"
              onPress={() => void manageSubscriptions()}
            />
          </>
        ) : (
          <View style={styles.plans}>
            <Button
              label={`${t('shop.vipWeekly')} · ${price('vip_weekly')}`}
              accessibilityLabel={`${t('shop.vipWeekly')} · ${price('vip_weekly')}${test}`}
              variant="gold"
              size="md"
              disabled={busy}
              onPress={() => void buy('vip_weekly')}
            />
            <Button
              label={`${t('shop.vipMonthly')} · ${price('vip_monthly')}`}
              accessibilityLabel={`${t('shop.vipMonthly')} · ${price('vip_monthly')}${test}`}
              variant="secondary"
              size="md"
              disabled={busy}
              onPress={() => void buy('vip_monthly')}
            />
          </View>
        )}
        <Text style={[styles.fine, { color: VIP.muted }]}>{t('shop.subscriptionNote')}</Text>
        {TERMS_URL || PRIVACY_URL ? (
          <View style={styles.links}>
            {TERMS_URL ? (
              <Text
                accessibilityRole="link"
                onPress={() => Linking.openURL(TERMS_URL)}
                style={[styles.link, { color: colors.gold }]}
                suppressHighlighting
              >
                {t('shop.terms')}
              </Text>
            ) : null}
            {PRIVACY_URL ? (
              <Text
                accessibilityRole="link"
                onPress={() => Linking.openURL(PRIVACY_URL)}
                style={[styles.link, { color: colors.gold }]}
                suppressHighlighting
              >
                {t('shop.privacy')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.restore}>
        <Button
          label={t('shop.restore')}
          variant="ghost"
          size="md"
          icon="refresh"
          onPress={async () =>
            showToast(t((await restorePurchases()) ? 'shop.restoreDone' : 'shop.purchaseFailed'))
          }
        />
        <Text style={[styles.fine, styles.center, { color: ui.textMuted }]}>
          {t('shop.restoreNote')}
        </Text>
      </View>
    </View>
  );
}

function OwnedChip({
  label,
  color,
  ink = '#FFFFFF',
}: {
  label: string;
  color: string;
  ink?: string;
}) {
  return (
    <View style={[styles.owned, { backgroundColor: color }]}>
      <Ionicons name="checkmark-circle" size={18} color={ink} />
      <Text font="display" style={[styles.ownedText, { color: ink }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.m },
  section: { gap: space.s, marginTop: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  flex: { flex: 1, gap: 2 },
  center: { textAlign: 'center' },
  stretch: { alignSelf: 'stretch' },
  unavailable: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 18, fontWeight: '700' },
  body: { ...type.body },
  sub: { ...type.small, lineHeight: 18 },
  fine: { fontSize: 12, lineHeight: 16 },
  test: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    alignSelf: 'center',
    paddingHorizontal: space.m,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  testText: { ...type.tag, fontSize: 12 },
  warn: { gap: space.m, borderWidth: 2 },
  packs: { flexDirection: 'row', gap: space.s + 2, paddingTop: space.s },
  pack: {
    flex: 1,
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.s,
    paddingTop: space.l,
    paddingBottom: space.m,
  },
  ribbon: {
    position: 'absolute',
    top: -11,
    alignSelf: 'center',
    paddingHorizontal: space.s,
    paddingVertical: 3,
    borderRadius: radius.pill,
    maxWidth: '110%',
  },
  ribbonText: { ...type.tag },
  packAmount: { alignItems: 'center' },
  packCoins: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  feature: { gap: space.m },
  featureArt: {
    width: 52,
    height: 52,
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  owned: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs + 2,
    minHeight: 40,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
    paddingHorizontal: space.l,
  },
  ownedText: { fontSize: 15, fontWeight: '700' },
  vip: {
    borderRadius: radius.l,
    padding: space.l,
    gap: space.m,
    overflow: 'hidden',
    borderBottomWidth: 4,
  },
  vipGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -120,
    right: -60,
    backgroundColor: 'rgba(242, 183, 5, 0.18)',
  },
  crown: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vipTitle: { fontSize: 24, fontWeight: '800' },
  plans: { gap: space.s },
  links: { flexDirection: 'row', justifyContent: 'center', gap: space.xl },
  link: {
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
    paddingVertical: space.s,
  },
  restore: { gap: space.xs, marginTop: space.s },
});
