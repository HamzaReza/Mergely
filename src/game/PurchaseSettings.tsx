import { useTranslation } from 'react-i18next';

import { showPrivacyOptions, useAds } from '@/services/ads';
import { manageSubscriptions, restorePurchases, useIap } from '@/services/iap';
import { LinkRow, ListSection } from '@/ui/List';
import { useUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';

/** Restore, manage subscription, and ad privacy options (only when UMP requires it). */
export function PurchaseSettings() {
  const { t } = useTranslation();
  const ui = useUi();
  const iapMode = useIap((s) => s.mode);
  const privacyRequired = useAds((s) => s.privacyOptionsRequired);
  const iap = iapMode !== 'unavailable';
  return (
    <ListSection ui={ui} title={t('settings.sectionPurchases')}>
      {iap ? (
        <LinkRow
          ui={ui}
          icon="refresh"
          label={t('settings.restore')}
          onPress={async () =>
            showToast(t((await restorePurchases()) ? 'shop.restoreDone' : 'shop.purchaseFailed'))
          }
        />
      ) : null}
      {iap ? (
        <LinkRow
          ui={ui}
          icon="card"
          label={t('settings.manage')}
          external
          onPress={() => void manageSubscriptions()}
        />
      ) : null}
      {privacyRequired ? (
        <LinkRow
          ui={ui}
          icon="shield-half"
          label={t('settings.adPrivacy')}
          onPress={() => void showPrivacyOptions()}
        />
      ) : null}
    </ListSection>
  );
}
