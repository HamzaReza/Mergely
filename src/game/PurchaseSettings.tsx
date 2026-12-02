import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { showPrivacyOptions, useAds } from '@/services/ads';
import { manageSubscriptions, restorePurchases, useIap } from '@/services/iap';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { showToast } from '@/ui/toast';
import { space } from '@/ui/tokens';

/** Restore, manage subscription, and ad privacy options (only when UMP requires it). */
export function PurchaseSettings() {
  const { t } = useTranslation();
  const iapMode = useIap((s) => s.mode);
  const privacyRequired = useAds((s) => s.privacyOptionsRequired);
  return (
    <Card style={styles.group}>
      {iapMode !== 'unavailable' ? (
        <>
          <Button
            label={t('settings.restore')}
            variant="ghost"
            onPress={async () =>
              showToast(t((await restorePurchases()) ? 'shop.restoreDone' : 'shop.purchaseFailed'))
            }
          />
          <Button
            label={t('settings.manage')}
            variant="ghost"
            onPress={() => void manageSubscriptions()}
          />
        </>
      ) : null}
      {privacyRequired ? (
        <Button
          label={t('settings.adPrivacy')}
          variant="ghost"
          onPress={() => void showPrivacyOptions()}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({ group: { gap: space.xs, paddingVertical: space.s } });
